# Habitica offline - local save service.
# Windows PowerShell 5.1 (built into Windows 7 and later). Nothing to install.
# - Serves the game (index.html and assets\) on http://127.0.0.1:<port>/
# - Stores the save as XML in <game>\data\habitica-save.xml
# - Keeps backups in data\backups and receives game logs into data\logs
# Start it with start-game.bat, or run:
#   powershell -NoProfile -ExecutionPolicy Bypass -File tools\habitica-save-server.ps1
param(
    [int]$Port = 8765,
    [string]$DataDir = ''
)

$ErrorActionPreference = 'Stop'
$GameRoot = [System.IO.Path]::GetFullPath((Split-Path -Parent $PSScriptRoot))
if ([string]::IsNullOrEmpty($DataDir)) { $DataDir = Join-Path $GameRoot 'data' }
$DataDir = [System.IO.Path]::GetFullPath($DataDir)
$SaveFile = Join-Path $DataDir 'habitica-save.xml'
$ProgressFile = Join-Path $DataDir 'teaching-progress.xml'
$GMConfigFile = Join-Path $DataDir 'gm-config.json'
$BackupDir = Join-Path $DataDir 'backups'
$LogDir = Join-Path $DataDir 'logs'
$ListenPort = $Port
$AutoBackupMs = 30 * 60 * 1000
$MaxBackups = 60
$MaxBody = 8 * 1024 * 1024
$MaxLogBody = 2 * 1024 * 1024
$Utf8 = New-Object System.Text.UTF8Encoding($false)
$EpochTicks = (New-Object System.DateTime -ArgumentList @(1970, 1, 1, 0, 0, 0, [System.DateTimeKind]::Utc)).Ticks
$Kinds = @('auto', 'manual', 'import', 'restore', 'reset', 'corrupt')
$MimeTypes = @{
    '.html' = 'text/html; charset=utf-8'
    '.htm'  = 'text/html; charset=utf-8'
    '.css'  = 'text/css; charset=utf-8'
    '.js'   = 'application/javascript; charset=utf-8'
    '.json' = 'application/json; charset=utf-8'
    '.xml'  = 'application/xml; charset=utf-8'
    '.png'  = 'image/png'
    '.gif'  = 'image/gif'
    '.jpg'  = 'image/jpeg'
    '.svg'  = 'image/svg+xml'
    '.ico'  = 'image/x-icon'
    '.mp3'  = 'audio/mpeg'
    '.ogg'  = 'audio/ogg'
    '.wav'  = 'audio/wav'
}
$Reasons = @{
    200 = 'OK'; 204 = 'No Content'; 400 = 'Bad Request'; 401 = 'Unauthorized'; 403 = 'Forbidden'; 404 = 'Not Found'
    405 = 'Method Not Allowed'; 409 = 'Conflict'; 413 = 'Payload Too Large'; 500 = 'Internal Server Error'
}

foreach ($dir in @($DataDir, $BackupDir, $LogDir)) {
    if (-not (Test-Path -LiteralPath $dir)) { New-Item -ItemType Directory -Path $dir | Out-Null }
}

function Write-Line([string]$message) {
    Write-Host ('[' + (Get-Date).ToString('HH:mm:ss') + '] ' + $message)
}

function ConvertTo-Ms([DateTime]$stamp) {
    return [long][decimal]::Truncate([decimal]($stamp.ToUniversalTime().Ticks - $EpochTicks) / 10000)
}

function Get-SaveInfo {
    $info = @{ exists = $false; corrupt = $false; rev = [long]0; mtime = [long]0; size = [long]0 }
    if (-not (Test-Path -LiteralPath $SaveFile -PathType Leaf)) { return $info }
    $file = New-Object System.IO.FileInfo -ArgumentList $SaveFile
    $info.exists = $true
    $info.mtime = ConvertTo-Ms $file.LastWriteTimeUtc
    $info.size = [long]$file.Length
    $head = New-Object byte[] 4096
    $read = 0
    $stream = [System.IO.File]::OpenRead($SaveFile)
    try { $read = $stream.Read($head, 0, $head.Length) } finally { $stream.Close() }
    $text = $Utf8.GetString($head, 0, $read)
    $match = [regex]::Match($text, '<habitica-save\b[^>]*?\brev="(\d+)"')
    if ($match.Success) {
        $info.rev = [long]$match.Groups[1].Value
    } else {
        $info.corrupt = $true
        $info.rev = [long]-1
    }
    return $info
}

function New-BackupName([string]$kind) {
    return (Get-Date).ToString('yyyyMMdd-HHmmss-fff') + '_' + $kind + '.xml'
}

function Remove-OldBackups {
    $all = @(Get-ChildItem -LiteralPath $BackupDir -Filter '*.xml' | Sort-Object -Property Name -Descending)
    for ($i = $MaxBackups; $i -lt $all.Count; $i++) { Remove-Item -LiteralPath $all[$i].FullName -Force }
}

function Copy-SaveToBackup([string]$kind) {
    $name = New-BackupName $kind
    Copy-Item -LiteralPath $SaveFile -Destination (Join-Path $BackupDir $name) -Force
    Remove-OldBackups
    return $name
}

function Invoke-AutoBackupIfDue {
    $newest = @(Get-ChildItem -LiteralPath $BackupDir -Filter '*.xml' | Sort-Object -Property Name -Descending | Select-Object -First 1)
    $due = $true
    if ($newest.Count -gt 0) {
        $age = (Get-Date).ToUniversalTime() - $newest[0].LastWriteTimeUtc
        if ($age.TotalMilliseconds -lt $AutoBackupMs) { $due = $false }
    }
    if ($due) {
        $name = Copy-SaveToBackup 'auto'
        Write-Line ('automatic backup ' + $name)
    }
}

function Test-SaveText([string]$text, [long]$expectRev) {
    $doc = New-Object System.Xml.XmlDocument
    try { $doc.LoadXml($text) } catch { return 'the document is not well-formed XML' }
    $root = $doc.DocumentElement
    if ($null -eq $root -or $root.Name -ne 'habitica-save') { return 'the root element must be habitica-save' }
    if ($root.GetAttribute('rev') -ne [string]$expectRev) { return 'the root rev attribute must be ' + $expectRev }
    if ($null -eq $root.SelectSingleNode('v')) { return 'the state element v is missing' }
    return $null
}

function New-Response([int]$code, [string]$contentType, [byte[]]$body, $headers) {
    if ($null -eq $body) { $body = New-Object byte[] 0 }
    if ($null -eq $headers) { $headers = @{} }
    return @{ code = $code; ctype = $contentType; body = $body; headers = $headers }
}

function Get-JsonResponse([int]$code, $obj) {
    $json = ConvertTo-Json -InputObject $obj -Depth 6 -Compress
    return New-Response $code 'application/json; charset=utf-8' ($Utf8.GetBytes($json)) $null
}

function Get-TextResponse([int]$code, [string]$contentType, [string]$text, $headers) {
    return New-Response $code $contentType ($Utf8.GetBytes($text)) $headers
}

function Invoke-Meta {
    $info = Get-SaveInfo
    return Get-JsonResponse 200 @{
        ok = $true; app = 'habitica-offline'; file = 'habitica-save.xml'; dataDir = $DataDir
        exists = $info.exists; corrupt = $info.corrupt; rev = $info.rev; mtime = $info.mtime; port = $ListenPort
    }
}

function Invoke-GetState {
    $info = Get-SaveInfo
    if (-not $info.exists) { return Get-JsonResponse 404 @{ ok = $false; exists = $false; error = 'there is no save file yet' } }
    $text = [System.IO.File]::ReadAllText($SaveFile, $Utf8)
    return Get-TextResponse 200 'application/xml; charset=utf-8' $text @{ 'X-Rev' = [string]$info.rev; 'X-Mtime' = [string]$info.mtime }
}

function Invoke-PutState($query, [byte[]]$bodyBytes) {
    $baseText = [string]$query['base']
    if ($baseText -notmatch '^\d{1,15}$') { return Get-JsonResponse 400 @{ ok = $false; error = 'the base parameter must be a number' } }
    $base = [long]$baseText
    $mtimeText = [string]$query['mtime']
    if ($mtimeText -ne '' -and $mtimeText -notmatch '^\d{1,20}$') { return Get-JsonResponse 400 @{ ok = $false; error = 'the mtime parameter must be a number' } }
    $text = $Utf8.GetString($bodyBytes)
    if ($text.Length -gt 0 -and [int]$text[0] -eq 65279) { $text = $text.Substring(1) }
    $problem = Test-SaveText $text ($base + 1)
    if ($null -ne $problem) { return Get-JsonResponse 400 @{ ok = $false; error = $problem } }
    $info = Get-SaveInfo
    if (-not $info.exists) {
        if ($base -ne 0) { return Get-JsonResponse 409 @{ ok = $false; reason = 'missing'; rev = 0; mtime = 0 } }
    } else {
        if ($info.corrupt) { return Get-JsonResponse 409 @{ ok = $false; reason = 'corrupt'; rev = -1; mtime = $info.mtime } }
        if ($info.rev -ne $base) { return Get-JsonResponse 409 @{ ok = $false; reason = 'conflict'; rev = $info.rev; mtime = $info.mtime } }
        if ($mtimeText -ne '' -and [long]$mtimeText -ne $info.mtime) { return Get-JsonResponse 409 @{ ok = $false; reason = 'changed'; rev = $info.rev; mtime = $info.mtime } }
        Invoke-AutoBackupIfDue
    }
    $temp = $SaveFile + '.tmp'
    try {
        [System.IO.File]::WriteAllText($temp, $text, $Utf8)
        Move-Item -LiteralPath $temp -Destination $SaveFile -Force
    } catch {
        return Get-JsonResponse 500 @{ ok = $false; error = ('cannot write the save file: ' + $_.Exception.Message) }
    }
    $after = Get-SaveInfo
    Write-Line ('saved rev ' + $after.rev + ' (' + $after.size + ' bytes)')
    return Get-JsonResponse 200 @{ ok = $true; rev = $after.rev; mtime = $after.mtime }
}

function Invoke-ListBackups {
    $items = New-Object System.Collections.ArrayList
    foreach ($file in @(Get-ChildItem -LiteralPath $BackupDir -Filter '*.xml' | Sort-Object -Property Name -Descending | Select-Object -First $MaxBackups)) {
        $kind = 'other'
        if ($file.BaseName -match '_([a-z]+)$') { $kind = $Matches[1] }
        [void]$items.Add(@{ name = $file.Name; kind = $kind; size = [long]$file.Length; mtime = (ConvertTo-Ms $file.LastWriteTimeUtc) })
    }
    return Get-JsonResponse 200 @{ ok = $true; items = @($items.ToArray()) }
}

function Invoke-GetBackup($query) {
    $name = [string]$query['name']
    if ($name -notmatch '^\d{8}-\d{6}-\d{3}_[a-z]+\.xml$') { return Get-JsonResponse 400 @{ ok = $false; error = 'the backup name is not valid' } }
    $full = Join-Path $BackupDir $name
    if (-not (Test-Path -LiteralPath $full -PathType Leaf)) { return Get-JsonResponse 404 @{ ok = $false; error = 'the backup does not exist' } }
    return Get-TextResponse 200 'application/xml; charset=utf-8' ([System.IO.File]::ReadAllText($full, $Utf8)) $null
}

function Invoke-PostBackup($query) {
    $kind = [string]$query['kind']
    if (-not ($Kinds -contains $kind)) { return Get-JsonResponse 400 @{ ok = $false; error = 'the backup kind is not known' } }
    if (-not (Test-Path -LiteralPath $SaveFile -PathType Leaf)) { return Get-JsonResponse 404 @{ ok = $false; error = 'there is no save file to back up' } }
    $name = Copy-SaveToBackup $kind
    $move = ([string]$query['move'] -eq '1')
    if ($move) { Remove-Item -LiteralPath $SaveFile -Force }
    Write-Line ('backup ' + $name + $(if ($move) { ' (current file moved out)' } else { '' }))
    return Get-JsonResponse 200 @{ ok = $true; name = $name; moved = $move }
}

function Invoke-PostLog([byte[]]$bodyBytes) {
    if ($bodyBytes.Length -gt $MaxLogBody) { return Get-JsonResponse 413 @{ ok = $false; error = 'the log batch is too large' } }
    $file = Join-Path $LogDir ('game-' + (Get-Date).ToString('yyyy-MM-dd') + '.log')
    [System.IO.File]::AppendAllText($file, $Utf8.GetString($bodyBytes), $Utf8)
    return Get-JsonResponse 200 @{ ok = $true; bytes = $bodyBytes.Length }
}

# GM 口令只在服务端读取本地配置，不通过静态文件接口暴露。
function Invoke-VerifyGM([byte[]]$bodyBytes) {
    if ($bodyBytes.Length -gt 4096) { return Get-JsonResponse 413 @{ ok = $false; error = 'request too large' } }
    if (-not (Test-Path -LiteralPath $GMConfigFile -PathType Leaf)) {
        return Get-JsonResponse 500 @{ ok = $false; error = 'gm_config_missing' }
    }
    try {
        $request = ConvertFrom-Json -InputObject ($Utf8.GetString($bodyBytes))
        $config = ConvertFrom-Json -InputObject ([System.IO.File]::ReadAllText($GMConfigFile, $Utf8))
        $provided = [string]$request.password
        $expected = [string]$config.password
        if ([string]::IsNullOrEmpty($expected)) { return Get-JsonResponse 500 @{ ok = $false; error = 'gm_config_invalid' } }
        if ([string]::Equals($provided, $expected, [System.StringComparison]::Ordinal)) {
            return Get-JsonResponse 200 @{ ok = $true }
        }
        return Get-JsonResponse 401 @{ ok = $false; error = 'wrong_password' }
    } catch {
        return Get-JsonResponse 500 @{ ok = $false; error = 'gm_config_invalid' }
    }
}

# ---------- 教学模块进度 ----------
# 单独存 data/teaching-progress.xml，不进主存档（避免存档与备份跟着变大）。
function Get-ProgressText {
    if (-not (Test-Path -LiteralPath $ProgressFile -PathType Leaf)) { return $null }
    return [System.IO.File]::ReadAllText($ProgressFile, $Utf8)
}

function Invoke-GetProgress {
    $text = Get-ProgressText
    if ($null -eq $text) {
        # 还没有进度：返回一个空壳，前端不用区分首次进入
        $text = '<?xml version="1.0" encoding="UTF-8"?><progress format="1"><topics/></progress>'
    }
    return Get-TextResponse 200 'application/xml; charset=utf-8' $text $null
}

# ---------- 实物奖励图标 ----------
# 玩家在游戏里上传/框选的图片，保存到 assets/rewards/<名字>.png，随后直接用作图标。
# 名字只允许字母数字与下划线，防止路径穿越。
function Invoke-PostRewardImage($query, [byte[]]$bodyBytes) {
    $name = [string]$query['name']
    if ($name -notmatch '^[A-Za-z0-9_\-]{1,48}$') {
        return Get-JsonResponse 400 @{ ok = $false; error = 'the image name is not valid' }
    }
    if ($bodyBytes.Length -eq 0) { return Get-JsonResponse 400 @{ ok = $false; error = 'the image is empty' } }
    if ($bodyBytes.Length -gt $MaxBody) { return Get-JsonResponse 413 @{ ok = $false; error = 'the image is too large' } }

    $dir = Join-Path $GameRoot 'assets\rewards'
    if (-not (Test-Path -LiteralPath $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
    $file = Join-Path $dir ($name + '.png')
    $full = [System.IO.Path]::GetFullPath($file)
    if (-not $full.StartsWith([System.IO.Path]::GetFullPath($dir) + '\', [System.StringComparison]::OrdinalIgnoreCase)) {
        return Get-JsonResponse 403 @{ ok = $false; error = 'forbidden' }
    }
    try {
        [System.IO.File]::WriteAllBytes($full, $bodyBytes)
    } catch {
        return Get-JsonResponse 500 @{ ok = $false; error = ('cannot write the image: ' + $_.Exception.Message) }
    }
    Write-Line ('reward icon saved: ' + $name + '.png (' + $bodyBytes.Length + ' bytes)')
    return Get-JsonResponse 200 @{ ok = $true; path = ('assets/rewards/' + $name + '.png') }
}

function Invoke-PutProgress([byte[]]$bodyBytes) {    if ($bodyBytes.Length -gt $MaxBody) { return Get-JsonResponse 413 @{ ok = $false; error = 'the progress is too large' } }
    $text = $Utf8.GetString($bodyBytes)
    if ($text.Length -gt 0 -and [int]$text[0] -eq 65279) { $text = $text.Substring(1) }
    $doc = New-Object System.Xml.XmlDocument
    try { $doc.LoadXml($text) } catch { return Get-JsonResponse 400 @{ ok = $false; error = 'the progress is not well-formed XML' } }
    if ($null -eq $doc.DocumentElement -or $doc.DocumentElement.Name -ne 'progress') {
        return Get-JsonResponse 400 @{ ok = $false; error = 'the root element must be progress' }
    }
    if ($doc.SelectSingleNode('/progress/topics') -eq $null) {
        return Get-JsonResponse 400 @{ ok = $false; error = 'the topics element is missing' }
    }
    $temp = $ProgressFile + '.tmp'
    try {
        [System.IO.File]::WriteAllText($temp, $text, $Utf8)
        Move-Item -LiteralPath $temp -Destination $ProgressFile -Force
    } catch {
        return Get-JsonResponse 500 @{ ok = $false; error = ('cannot write the progress file: ' + $_.Exception.Message) }
    }
    Write-Line ('teaching progress saved (' + $bodyBytes.Length + ' bytes)')
    return Get-JsonResponse 200 @{ ok = $true; bytes = $bodyBytes.Length }
}

function Invoke-Static([string]$urlPath) {
    $rel = [System.Uri]::UnescapeDataString($urlPath).TrimStart('/')
    if ($rel -eq '') { $rel = 'index.html' }
    $rel = $rel.Replace('/', '\')
    # 允许 index.html、favicon.ico、assets/ 下的素材，以及 question-bank/ 下的题库（只读）
    $allowed = ($rel -eq 'index.html') -or ($rel -eq 'favicon.ico') -or $rel.StartsWith('assets\') -or $rel.StartsWith('question-bank\')
    if (-not $allowed -or $rel.Contains('..') -or $rel.Contains(':')) { return Get-JsonResponse 404 @{ ok = $false; error = 'not found' } }
    # 题库仅开放 XML 题目/图片文件与应用题侧载 JSON，不暴露目录清单等工程文件。
    if ($rel.StartsWith('question-bank\')) {
        $ext0 = [System.IO.Path]::GetExtension($rel).ToLowerInvariant()
        $isApplicationProblems = $rel -eq 'question-bank\application-problems.json'
        if (-not ($isApplicationProblems -or $ext0 -eq '.xml' -or $ext0 -eq '.svg' -or $ext0 -eq '.gif' -or $ext0 -eq '.png' -or $ext0 -eq '.jpg' -or $ext0 -eq '.jpeg')) {
            return Get-JsonResponse 404 @{ ok = $false; error = 'not found' }
        }
        if ([System.IO.Path]::GetFileName($rel).StartsWith('_')) {
            return Get-JsonResponse 404 @{ ok = $false; error = 'not found' }
        }
    }
    $full = [System.IO.Path]::GetFullPath((Join-Path $GameRoot $rel))
    if (-not $full.StartsWith($GameRoot + '\', [System.StringComparison]::OrdinalIgnoreCase)) { return Get-JsonResponse 403 @{ ok = $false; error = 'forbidden' } }
    if (-not (Test-Path -LiteralPath $full -PathType Leaf)) { return Get-JsonResponse 404 @{ ok = $false; error = 'not found' } }
    $ext = [System.IO.Path]::GetExtension($full).ToLowerInvariant()
    $type = $MimeTypes[$ext]
    if ($null -eq $type) { $type = 'application/octet-stream' }
    return New-Response 200 $type ([System.IO.File]::ReadAllBytes($full)) $null
}

function Invoke-Route([string]$method, [string]$target, $headers, [byte[]]$bodyBytes) {
    $query = @{}
    $path = $target
    $qpos = $target.IndexOf('?')
    if ($qpos -ge 0) {
        $path = $target.Substring(0, $qpos)
        foreach ($pair in $target.Substring($qpos + 1).Split('&')) {
            if ($pair -eq '') { continue }
            $eq = $pair.IndexOf('=')
            if ($eq -lt 0) {
                $key = $pair
                $value = ''
            } else {
                $key = $pair.Substring(0, $eq)
                $value = $pair.Substring($eq + 1)
            }
            $query[[System.Uri]::UnescapeDataString($key.Replace('+', ' '))] = [System.Uri]::UnescapeDataString($value.Replace('+', ' '))
        }
    }
    $hostName = [string]$headers['Host']
    if ($hostName -ne ('127.0.0.1:' + $ListenPort) -and $hostName -ne ('localhost:' + $ListenPort)) {
        return Get-JsonResponse 403 @{ ok = $false; error = 'host not allowed' }
    }
    $origin = [string]$headers['Origin']
    if ($origin -ne '' -and $origin -ne ('http://127.0.0.1:' + $ListenPort) -and $origin -ne ('http://localhost:' + $ListenPort)) {
        return Get-JsonResponse 403 @{ ok = $false; error = 'origin not allowed' }
    }
    if ($method -ne 'GET' -and [string]$headers['X-Habitica-Client'] -ne '1') {
        return Get-JsonResponse 403 @{ ok = $false; error = 'missing X-Habitica-Client header' }
    }
    if ($path.StartsWith('/api/')) {
        if ($method -eq 'GET' -and $path -eq '/api/meta') { return Invoke-Meta }
        if ($method -eq 'GET' -and $path -eq '/api/state') { return Invoke-GetState }
        if ($method -eq 'PUT' -and $path -eq '/api/state') { return Invoke-PutState $query $bodyBytes }
        if ($method -eq 'GET' -and $path -eq '/api/backups') { return Invoke-ListBackups }
        if ($method -eq 'GET' -and $path -eq '/api/backup') { return Invoke-GetBackup $query }
        if ($method -eq 'POST' -and $path -eq '/api/backup') { return Invoke-PostBackup $query }
        if ($method -eq 'POST' -and $path -eq '/api/log') { return Invoke-PostLog $bodyBytes }
        if ($method -eq 'POST' -and $path -eq '/api/gm/verify') { return Invoke-VerifyGM $bodyBytes }
        if ($method -eq 'GET' -and $path -eq '/api/progress') { return Invoke-GetProgress }
        if ($method -eq 'PUT' -and $path -eq '/api/progress') { return Invoke-PutProgress $bodyBytes }
        if ($method -eq 'POST' -and $path -eq '/api/reward-image') { return Invoke-PostRewardImage $query $bodyBytes }
        return Get-JsonResponse 404 @{ ok = $false; error = 'unknown api route' }
    }
    if ($method -eq 'GET') { return Invoke-Static $path }
    return Get-JsonResponse 405 @{ ok = $false; error = 'method not allowed' }
}

function Find-HeaderEnd([byte[]]$buffer, [int]$length) {
    for ($i = 0; $i -le $length - 4; $i++) {
        if ($buffer[$i] -eq 13 -and $buffer[$i + 1] -eq 10 -and $buffer[$i + 2] -eq 13 -and $buffer[$i + 3] -eq 10) { return $i }
    }
    return -1
}

function Read-Request($stream) {
    $ms = New-Object System.IO.MemoryStream
    $chunk = New-Object byte[] 65536
    $headEnd = -1
    $bodyLen = 0
    $method = ''
    $target = ''
    $headers = $null
    $continueSent = $false
    $stream.ReadTimeout = 500
    while ($true) {
        $read = 0
        try {
            $read = $stream.Read($chunk, 0, $chunk.Length)
        } catch [System.IO.IOException] {
            if ($ms.Length -eq 0) { return $null }
            throw 'the client stopped sending data'
        }
        if ($read -le 0) { break }
        $ms.Write($chunk, 0, $read)
        $stream.ReadTimeout = 15000
        $len = [int]$ms.Length
        if ($len -gt ($MaxBody + 65536)) { throw 'the request is too large' }
        $buffer = $ms.GetBuffer()
        if ($headEnd -lt 0) {
            $idx = Find-HeaderEnd $buffer $len
            if ($idx -ge 0) {
                $headEnd = $idx + 4
                $headText = [System.Text.Encoding]::ASCII.GetString($buffer, 0, $idx)
                $lines = $headText.Split([string[]]@("`r`n"), [System.StringSplitOptions]::None)
                $parts = $lines[0].Split(' ')
                if ($parts.Count -lt 2) { throw 'the request line is malformed' }
                $method = $parts[0]
                $target = $parts[1]
                $headers = New-Object System.Collections.Hashtable -ArgumentList @([System.StringComparer]::OrdinalIgnoreCase)
                for ($i = 1; $i -lt $lines.Count; $i++) {
                    $colon = $lines[$i].IndexOf(':')
                    if ($colon -gt 0) { $headers[$lines[$i].Substring(0, $colon).Trim()] = $lines[$i].Substring($colon + 1).Trim() }
                }
                if ($headers.ContainsKey('Content-Length')) { $bodyLen = [int]$headers['Content-Length'] }
                if ($bodyLen -lt 0 -or $bodyLen -gt $MaxBody) { throw 'the body length is not allowed' }
            }
        }
        if ($headEnd -ge 0) {
            if (-not $continueSent -and [string]$headers['Expect'] -eq '100-continue' -and $len -lt ($headEnd + $bodyLen)) {
                $cont = [System.Text.Encoding]::ASCII.GetBytes("HTTP/1.1 100 Continue`r`n`r`n")
                $stream.Write($cont, 0, $cont.Length)
                $stream.Flush()
                $continueSent = $true
            }
            if ($len -ge ($headEnd + $bodyLen)) { break }
        }
    }
    if ($headEnd -lt 0) { return $null }
    if ($ms.Length -lt ($headEnd + $bodyLen)) { throw 'the body is incomplete' }
    $body = New-Object byte[] $bodyLen
    if ($bodyLen -gt 0) { [System.Array]::Copy($ms.GetBuffer(), $headEnd, $body, 0, $bodyLen) }
    return @{ method = $method; target = $target; headers = $headers; body = $body }
}

function Write-Response($stream, $resp) {
    $code = [int]$resp.code
    $reason = [string]$Reasons[$code]
    if ($reason -eq '') { $reason = 'Status' }
    $sb = New-Object System.Text.StringBuilder
    [void]$sb.Append('HTTP/1.1 ' + $code + ' ' + $reason + "`r`n")
    [void]$sb.Append('Content-Type: ' + $resp.ctype + "`r`n")
    [void]$sb.Append('Content-Length: ' + $resp.body.Length + "`r`n")
    [void]$sb.Append("Cache-Control: no-store`r`n")
    [void]$sb.Append("X-Content-Type-Options: nosniff`r`n")
    [void]$sb.Append("Connection: close`r`n")
    foreach ($key in $resp.headers.Keys) { [void]$sb.Append([string]$key + ': ' + [string]$resp.headers[$key] + "`r`n") }
    [void]$sb.Append("`r`n")
    $head = [System.Text.Encoding]::ASCII.GetBytes($sb.ToString())
    $stream.Write($head, 0, $head.Length)
    if ($resp.body.Length -gt 0) { $stream.Write($resp.body, 0, $resp.body.Length) }
    $stream.Flush()
}

$listener = New-Object System.Net.Sockets.TcpListener -ArgumentList @([System.Net.IPAddress]::Loopback, $ListenPort)
try {
    $listener.Start()
} catch {
    Write-Line ('Cannot listen on 127.0.0.1 port ' + $ListenPort + ': ' + $_.Exception.Message)
    Write-Line 'Close the program that uses this port (or another game window), then start again.'
    exit 1
}

Write-Line 'Habitica save service is running.'
Write-Line ('Open the game at:  http://127.0.0.1:' + $ListenPort + '/')
Write-Line ('Save file:         ' + $SaveFile)
Write-Line 'Keep this window open while you play. Closing it stops saving.'

while ($true) {
    $client = $null
    $stream = $null
    try {
        $client = $listener.AcceptTcpClient()
        $client.NoDelay = $true
        $stream = $client.GetStream()
        $req = Read-Request $stream
        if ($null -ne $req) {
            $resp = Invoke-Route $req.method $req.target $req.headers $req.body
            Write-Response $stream $resp
        }
    } catch {
        Write-Line ('request failed: ' + $_.Exception.Message)
        try {
            if ($null -ne $stream) {
                Write-Response $stream (New-Response 500 'application/json; charset=utf-8' ($Utf8.GetBytes('{"ok":false,"error":"server error"}')) $null)
            }
        } catch {}
    } finally {
        if ($null -ne $client) { $client.Close() }
    }
}
