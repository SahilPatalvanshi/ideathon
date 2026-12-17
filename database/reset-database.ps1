<#
.SYNOPSIS
    Drops the app's main and test databases, then creates them again (empty).

.DESCRIPTION
    ALL DATA IN BOTH DATABASES IS DELETED. Asks for confirmation unless -Force is given.
    After a reset, run the migrations and the seed again (see docs/SETUP.md).

.EXAMPLE
    .\database\reset-database.ps1
    .\database\reset-database.ps1 -Force
#>
[CmdletBinding()]
param(
    [switch]$Force
)

. "$PSScriptRoot\lib.ps1"

$config = Read-DotEnv
Assert-EnvValues -Config $config -Keys @(
    'PG_HOST', 'PG_PORT', 'PG_SUPERUSER', 'PG_SUPERUSER_PASSWORD', 'APP_DB_NAME', 'TEST_DB_NAME'
)

$databases = @($config['APP_DB_NAME'], $config['TEST_DB_NAME'])

if (-not $Force) {
    Write-Host ''
    Write-Host "This deletes ALL data in: $($databases -join ', ')" -ForegroundColor Red
    $answer = Read-Host "Type 'yes' to continue"
    if ($answer -ne 'yes') {
        Write-Host 'Cancelled. Nothing was changed.' -ForegroundColor Yellow
        exit 1
    }
}

foreach ($dbName in $databases) {
    $literal = ConvertTo-SqlLiteral $dbName
    Invoke-Psql -Config $config -Sql "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = $literal AND pid <> pg_backend_pid()" | Out-Null
    Invoke-Psql -Config $config -Sql "DROP DATABASE IF EXISTS $(ConvertTo-SqlIdentifier $dbName)" | Out-Null
    Write-Done "Dropped database '$dbName'"
}

& "$PSScriptRoot\create-database.ps1"
