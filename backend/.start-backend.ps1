$ErrorActionPreference = "Stop"

$backend = $PSScriptRoot
$projectRoot = Split-Path -Parent $backend
$python = Join-Path $projectRoot ".venv\Scripts\python.exe"
$authDb = Join-Path $projectRoot "data\auth.db"

if (-not (Test-Path -LiteralPath $python)) {
    throw "Project virtual environment not found at $python"
}

Set-Location $backend
$env:AUTH_DB = $authDb
$env:SECRET_KEY = (& $python -c "import secrets; print(secrets.token_urlsafe(48))").Trim()
if ($LASTEXITCODE -ne 0) {
    throw "Could not generate the API signing key"
}

$userCountText = @'
import sqlite3
import sys

connection = sqlite3.connect(sys.argv[1])
has_users_table = connection.execute(
    "SELECT 1 FROM sqlite_master WHERE type = ? AND name = ?",
    ("table", "users"),
).fetchone()
print(connection.execute("SELECT COUNT(*) FROM users").fetchone()[0] if has_users_table else 0)
'@ | & $python - $authDb
if ($LASTEXITCODE -ne 0) {
    throw "Could not check the local authentication database"
}

if ([int]$userCountText -eq 0) {
    $env:BOOTSTRAP_ADMIN_EMAIL = "bahsulayman689@gmail.com"
    do {
        $securePassword = Read-Host "Choose the admin password (at least 10 characters)" -AsSecureString
        $passwordPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)
        try {
            $env:BOOTSTRAP_ADMIN_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($passwordPointer)
        } finally {
            [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($passwordPointer)
        }
        if ($env:BOOTSTRAP_ADMIN_PASSWORD.Length -lt 10) {
            Write-Warning "Password must be at least 10 characters."
        }
    } while ($env:BOOTSTRAP_ADMIN_PASSWORD.Length -lt 10)
} else {
    Remove-Item Env:BOOTSTRAP_ADMIN_EMAIL -ErrorAction SilentlyContinue
    Remove-Item Env:BOOTSTRAP_ADMIN_PASSWORD -ErrorAction SilentlyContinue
}

& $python -m uvicorn app.main:app --reload --port 8000
exit $LASTEXITCODE