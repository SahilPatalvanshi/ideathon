<#
.SYNOPSIS
    Creates the app's PostgreSQL role, main database and test database.

.DESCRIPTION
    Reads every setting from the repo's .env file (see .env.example).
    Safe to run again: anything that already exists is left alone, and the
    app role's password is updated to match .env.

.EXAMPLE
    .\database\create-database.ps1
#>
[CmdletBinding()]
param()

. "$PSScriptRoot\lib.ps1"

Write-Host ''
Write-Host 'Local Shop Discovery: create database' -ForegroundColor White
Write-Host '======================================' -ForegroundColor White

$config = Read-DotEnv
Assert-EnvValues -Config $config -Keys @(
    'PG_HOST', 'PG_PORT', 'PG_SUPERUSER', 'PG_SUPERUSER_PASSWORD',
    'APP_DB_NAME', 'APP_DB_USER', 'APP_DB_PASSWORD', 'TEST_DB_NAME'
)

$appUser   = $config['APP_DB_USER']
$appUserId = ConvertTo-SqlIdentifier $appUser
$appPass   = ConvertTo-SqlLiteral $config['APP_DB_PASSWORD']

Write-Step "Connecting to PostgreSQL at $($config['PG_HOST']):$($config['PG_PORT']) as $($config['PG_SUPERUSER'])"
$version = Invoke-Psql -Config $config -Sql 'SHOW server_version'
Write-Done "Connected (PostgreSQL $version)"

# 1. App role
$roleExists = Invoke-Psql -Config $config -Sql "SELECT 1 FROM pg_roles WHERE rolname = $(ConvertTo-SqlLiteral $appUser)"
if ($roleExists -eq '1') {
    Invoke-Psql -Config $config -Sql "ALTER ROLE $appUserId WITH LOGIN PASSWORD $appPass" | Out-Null
    Write-Skip "Role '$appUser' already exists (password synced with .env)"
}
else {
    Invoke-Psql -Config $config -Sql "CREATE ROLE $appUserId WITH LOGIN PASSWORD $appPass" | Out-Null
    Write-Done "Created role '$appUser'"
}

# 2. Databases (main + test), owned by the app role
foreach ($dbName in @($config['APP_DB_NAME'], $config['TEST_DB_NAME'])) {
    $dbExists = Invoke-Psql -Config $config -Sql "SELECT 1 FROM pg_database WHERE datname = $(ConvertTo-SqlLiteral $dbName)"
    if ($dbExists -eq '1') {
        Write-Skip "Database '$dbName' already exists"
    }
    else {
        Invoke-Psql -Config $config -Sql "CREATE DATABASE $(ConvertTo-SqlIdentifier $dbName) OWNER $appUserId ENCODING 'UTF8' TEMPLATE template0" | Out-Null
        Write-Done "Created database '$dbName'"
    }
    Invoke-Psql -Config $config -Sql "ALTER DATABASE $(ConvertTo-SqlIdentifier $dbName) OWNER TO $appUserId" | Out-Null
    Invoke-Psql -Config $config -Database $dbName -Sql "ALTER SCHEMA public OWNER TO $appUserId" | Out-Null
}

Write-Host ''
Write-Host 'Summary' -ForegroundColor White
Write-Host "  Server    : $($config['PG_HOST']):$($config['PG_PORT'])"
Write-Host "  App user  : $appUser (password from .env, hidden)"
Write-Host "  Main DB   : $($config['APP_DB_NAME'])"
Write-Host "  Test DB   : $($config['TEST_DB_NAME'])"
Write-Host ''
Write-Host 'Next: cd backend; uv sync; uv run alembic upgrade head; uv run python -m scripts.seed' -ForegroundColor Yellow
Write-Host ''
