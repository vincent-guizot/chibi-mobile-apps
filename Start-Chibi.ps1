# Menjalankan hasil build lokal tanpa memigrasi atau mengisi ulang data.
$ErrorActionPreference = 'Stop'
$api = Join-Path $PSScriptRoot 'api'
$ui = Join-Path $PSScriptRoot 'ui'
$local = Join-Path $api '.local'
$pgData = Join-Path $local 'pgdata'
$node = (Get-Command node.exe).Source

foreach ($path in @("$api/.env", "$api/dist/main.js", "$ui/.next/BUILD_ID", "$ui/node_modules/next/dist/bin/next")) {
    if (-not (Test-Path -LiteralPath $path)) { throw "Tidak ditemukan: $path. Ikuti langkah instalasi dan build di README.md." }
}
if (-not (Test-Path -LiteralPath $local)) {
    New-Item -ItemType Directory -Path $local | Out-Null
}

if ((Test-Path -LiteralPath "$pgData/PG_VERSION") -and
    (Select-String -LiteralPath "$api/.env" -Pattern '^DATABASE_URL=.*@127\.0\.0\.1:55432/chibi$' -Quiet)) {
    pg_ctl -D $pgData status | Out-Null
    if ($LASTEXITCODE -ne 0) {
        pg_ctl -D $pgData -l "$local/pg.log" -o "-p 55432 -h 127.0.0.1" -w start
        if ($LASTEXITCODE -ne 0) { throw "PostgreSQL gagal dimulai. Periksa $local/pg.log" }
    }
}

function Start-ChibiService {
    param([string]$Name, [string]$Folder, [string[]]$Arguments, [string]$HealthUrl)
    $port = ([uri]$HealthUrl).Port
    $process = $null
    if (-not (Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue)) {
        $process = Start-Process -FilePath $node -ArgumentList $Arguments -WorkingDirectory $Folder -WindowStyle Hidden -PassThru -RedirectStandardOutput "$local/$Name.log" -RedirectStandardError "$local/$Name.err.log"
    }
    $problem = 'Status database belum OK'
    $until = (Get-Date).AddSeconds(35)
    while ((Get-Date) -lt $until) {
        try {
            $health = Invoke-RestMethod -Uri $HealthUrl -TimeoutSec 3
            if ($health.success -and $health.data.status -eq 'ok' -and $health.data.db -eq 'ok') {
                Write-Output "$Name OK"
                return
            }
        } catch {
            $problem = $_.Exception.Message
        }
        if ($process -and $process.HasExited) { break }
        Start-Sleep -Milliseconds 500
    }
    throw "$Name tidak siap di port $port ($problem). Periksa $local/$Name.err.log dan $local/$Name.log"
}

Start-ChibiService -Name 'api' -Folder $api -Arguments @('dist/main.js') -HealthUrl 'http://127.0.0.1:3100/health'
Start-ChibiService -Name 'ui' -Folder $ui -Arguments @('node_modules/next/dist/bin/next', 'start', '-p', '3105', '--hostname', 'localhost') -HealthUrl 'http://localhost:3105/api/health'
Write-Output 'Buka http://localhost:3105'
