# Run on Windows. Refreshes db-snapshots/fjraidb.dump from the local fjraidb database.
# Usage: .\dump-db.ps1

$ErrorActionPreference = "Stop"

$pgBin    = "C:\Program Files\PostgreSQL\16\bin"
$dbHost   = "localhost"
$dbPort   = 5432
$dbName   = "fjraidb"
$dbUser   = "postgres"
$password = "fjrpatients"
$outFile  = Join-Path $PSScriptRoot "fjraidb.dump"

if (-not (Test-Path "$pgBin\pg_dump.exe")) {
    Write-Error "pg_dump.exe not found at $pgBin. Update `$pgBin in this script."
}

$env:PGPASSWORD = $password
& "$pgBin\pg_dump.exe" `
    -U $dbUser -h $dbHost -p $dbPort -d $dbName `
    -Fc --no-owner --no-acl `
    -f $outFile

$size = (Get-Item $outFile).Length / 1MB
Write-Host ("Dump written to {0} ({1:N2} MB)" -f $outFile, $size)
