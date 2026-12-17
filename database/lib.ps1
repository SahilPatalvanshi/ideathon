# Shared helpers for the database scripts. Dot-source it: . "$PSScriptRoot\lib.ps1"
# Works in Windows PowerShell 5.1 and PowerShell 7+.

$ErrorActionPreference = 'Stop'

$RepoRoot = Split-Path -Parent $PSScriptRoot
$EnvFile  = Join-Path $RepoRoot '.env'

function Read-DotEnv {
    param([string]$Path = $EnvFile)

    if (-not (Test-Path $Path)) {
        throw ".env not found at '$Path'. Copy .env.example to .env and fill in the values."
    }

    $values = @{}
    foreach ($line in Get-Content -Path $Path -Encoding UTF8) {
        $trimmed = $line.Trim()
        if ($trimmed -eq '' -or $trimmed.StartsWith('#')) { continue }
        $idx = $trimmed.IndexOf('=')
        if ($idx -lt 1) { continue }
        $key = $trimmed.Substring(0, $idx).Trim()
        $val = $trimmed.Substring($idx + 1).Trim()
        if ($val.Length -ge 2 -and (($val.StartsWith('"') -and $val.EndsWith('"')) -or ($val.StartsWith("'") -and $val.EndsWith("'")))) {
            $val = $val.Substring(1, $val.Length - 2)
        }
        $values[$key] = $val
    }
    return $values
}

function Assert-EnvValues {
    param([hashtable]$Config, [string[]]$Keys)

    foreach ($key in $Keys) {
        if (-not $Config.ContainsKey($key) -or [string]::IsNullOrWhiteSpace($Config[$key])) {
            throw "'$key' is missing in .env (see .env.example)."
        }
        if ($Config[$key] -eq 'change-me') {
            throw "'$key' in .env is still 'change-me'. Put the real value in .env."
        }
    }
}

function Find-Psql {
    $cmd = Get-Command psql.exe -ErrorAction SilentlyContinue
    if ($cmd) { return $cmd.Source }

    $candidates = Get-ChildItem 'C:\Program Files\PostgreSQL\*\bin\psql.exe' -ErrorAction SilentlyContinue |
        Sort-Object { [int]($_.Directory.Parent.Name -replace '\D', '') } -Descending
    if ($candidates) { return $candidates[0].FullName }

    throw "psql.exe not found. Install PostgreSQL or add its 'bin' folder to PATH."
}

# Quote a value as an SQL string literal: O'Brien -> 'O''Brien'
function ConvertTo-SqlLiteral {
    param([string]$Value)
    return "'" + $Value.Replace("'", "''") + "'"
}

# Quote a value as an SQL identifier: my"db -> "my""db"
function ConvertTo-SqlIdentifier {
    param([string]$Value)
    return '"' + $Value.Replace('"', '""') + '"'
}

# Run one SQL statement as the superuser. Returns trimmed output (tuples only).
function Invoke-Psql {
    param(
        [hashtable]$Config,
        [string]$Sql,
        [string]$Database = 'postgres'
    )

    $psql = Find-Psql
    $previous = $env:PGPASSWORD
    try {
        # The password goes through the environment, never on the command line.
        $env:PGPASSWORD = $Config['PG_SUPERUSER_PASSWORD']
        $output = & $psql -h $Config['PG_HOST'] -p $Config['PG_PORT'] -U $Config['PG_SUPERUSER'] `
            -d $Database -v ON_ERROR_STOP=1 -X -q -t -A -c $Sql
        if ($LASTEXITCODE -ne 0) {
            throw "psql failed (exit $LASTEXITCODE) running: $Sql"
        }
        if ($null -eq $output) { return '' }
        return ($output | Out-String).Trim()
    }
    finally {
        $env:PGPASSWORD = $previous
    }
}

function Write-Step  { param([string]$Text) Write-Host "  -> $Text" -ForegroundColor Cyan }
function Write-Done  { param([string]$Text) Write-Host "  OK $Text" -ForegroundColor Green }
function Write-Skip  { param([string]$Text) Write-Host "  -- $Text" -ForegroundColor DarkGray }
