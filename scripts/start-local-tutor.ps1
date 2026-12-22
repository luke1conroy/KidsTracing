# Local Windows browser smoke test. No public listener or cloud resources.
param([switch]$EnableLive)
$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')
if (!(Get-Command dotnet -ErrorAction SilentlyContinue)) { throw 'Install the .NET 10 SDK first.' }
if (!(Get-Command npm.cmd -ErrorAction SilentlyContinue)) { throw 'Install Node.js 24 first.' }
$names = @('OPENAI_API_KEY','MANDARIN_TUTOR_TOKEN','MANDARIN_TUTOR_MODEL','MANDARIN_TUTOR_DAILY_LIMIT','MANDARIN_REALTIME_MODEL','MANDARIN_REALTIME_DAILY_LIMIT','MANDARIN_ANDROID_VOICE')
$previous = @{}
foreach ($name in $names) { $previous[$name] = [Environment]::GetEnvironmentVariable($name,'Process') }
$server = $null
try {
    if (Get-NetTCPConnection -LocalPort 5088 -State Listen -ErrorAction SilentlyContinue) { throw 'Port 5088 is occupied. Stop the previous tutor server first.' }
    $bytes = New-Object byte[] 32
    $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
    try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
    $token = [Convert]::ToBase64String($bytes)
    $env:MANDARIN_TUTOR_TOKEN = $token
    $env:MANDARIN_TUTOR_DAILY_LIMIT = '0'
    $env:MANDARIN_REALTIME_DAILY_LIMIT = '0'
    $env:MANDARIN_ANDROID_VOICE = '0'
    if ($EnableLive) {
        Write-Host 'Live audio sessions may incur separate API charges. The daily session allowance is one, not a monetary cap.'
        if ((Read-Host 'Type ENABLE to allow one live session') -cne 'ENABLE') { throw 'Live mode not enabled.' }
        $secret = Read-Host 'OpenAI API key (hidden; not saved)' -AsSecureString
        $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secret)
        try { $env:OPENAI_API_KEY = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr); $secret.Dispose() }
        $env:MANDARIN_REALTIME_MODEL = Read-Host 'Realtime model available in your API project'
        if ([string]::IsNullOrWhiteSpace($env:OPENAI_API_KEY) -or [string]::IsNullOrWhiteSpace($env:MANDARIN_REALTIME_MODEL)) { throw 'API key and model are required.' }
        $env:MANDARIN_REALTIME_DAILY_LIMIT = '1'
    } else {
        Remove-Item Env:OPENAI_API_KEY -ErrorAction SilentlyContinue
        Remove-Item Env:MANDARIN_REALTIME_MODEL -ErrorAction SilentlyContinue
    }
    & npm.cmd ci
    if ($LASTEXITCODE -ne 0) { throw 'npm ci failed.' }
    & dotnet build server/MandarinTutor.csproj --configuration Release
    if ($LASTEXITCODE -ne 0) { throw 'Backend build failed.' }
    $dll = Join-Path (Get-Location) 'server/bin/Release/net10.0/MandarinTutor.dll'
    $server = Start-Process -FilePath dotnet -ArgumentList ('"' + $dll + '"') -PassThru -NoNewWindow
    $ready = $false
    for ($i=0; $i -lt 20; $i++) {
        try { $null = Invoke-RestMethod -Uri 'http://127.0.0.1:5088/health' -TimeoutSec 2; $ready = $true; break } catch { Start-Sleep -Seconds 1 }
        if ($server.HasExited) { throw 'Tutor server exited during startup.' }
    }
    if (!$ready) { throw 'Tutor backend did not become ready.' }
    $status = 0
    try {
        $reply = Invoke-RestMethod -Method Post -Uri 'http://127.0.0.1:5088/api/voice/check' -Headers @{Authorization="Bearer $token"} -TimeoutSec 5
        if ($reply.configured -ne $true -or $reply.providerChecked -ne $false) { throw 'Unexpected check response.' }
        $status = 200
    } catch {
        if ($_.Exception.Response) { $status = [int]$_.Exception.Response.StatusCode } else { throw }
    }
    if (($EnableLive -and $status -ne 200) -or (!$EnableLive -and $status -ne 503)) { throw "Unexpected preflight status: $status" }
    Write-Host "Local backend preflight: $status (expected for selected mode)."
    Write-Host "Temporary tutor access token: $token"
    Write-Host 'Open http://127.0.0.1:5173, enter Mandarin Lab > Chat > Live AI tutor.'
    Write-Host 'Use Check tutor connection before any live conversation. End the conversation before closing the terminal.'
    # Do not expose the provider key or tutor token to Vite or its child processes.
    foreach ($name in $names) { [Environment]::SetEnvironmentVariable($name,$null,'Process') }
    & npm.cmd run dev -- --strictPort
} finally {
    if ($server -and !$server.HasExited) { Stop-Process -Id $server.Id -ErrorAction SilentlyContinue }
    foreach ($name in $names) { [Environment]::SetEnvironmentVariable($name,$previous[$name],'Process') }
}
