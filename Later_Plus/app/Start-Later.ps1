param([switch]$ConfigureOnly)
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$Host.UI.RawUI.WindowTitle = 'Later Plus - Launcher'

# DPAPI: only this Windows user on this computer can decrypt the saved key.
$settingsDir = Join-Path $env:LOCALAPPDATA 'LaterPlus'
$keyPath = Join-Path $settingsDir 'openrouter-key.dpapi'
function Set-OpenRouterKey {
    Add-Type -AssemblyName System.Windows.Forms
    Add-Type -AssemblyName System.Drawing
    $dialog = New-Object System.Windows.Forms.Form
    $dialog.Text = 'Later Plus - OpenRouter API'
    $dialog.ClientSize = New-Object System.Drawing.Size(530, 178)
    $dialog.StartPosition = 'CenterScreen'
    $dialog.FormBorderStyle = 'FixedDialog'
    $dialog.MaximizeBox = $false
    $dialog.MinimizeBox = $false
    $dialog.TopMost = $true
    $label = New-Object System.Windows.Forms.Label
    $label.Text = 'OpenRouter API key (Ctrl+V or Paste).'
    $label.SetBounds(14, 12, 500, 22)
    $field = New-Object System.Windows.Forms.TextBox
    $field.SetBounds(14, 39, 400, 26)
    $field.UseSystemPasswordChar = $true
    $paste = New-Object System.Windows.Forms.Button
    $paste.Text = 'Paste'
    $paste.SetBounds(425, 37, 90, 28)
    $paste.Add_Click({
        if ([System.Windows.Forms.Clipboard]::ContainsText()) {
            $field.Text = [System.Windows.Forms.Clipboard]::GetText().Trim()
            $field.Focus()
            $field.SelectionStart = $field.Text.Length
        } else {
            [void][System.Windows.Forms.MessageBox]::Show('Clipboard does not contain text.')
        }
    })
    $show = New-Object System.Windows.Forms.CheckBox
    $show.Text = 'Show key'
    $show.SetBounds(14, 73, 130, 25)
    $show.Add_CheckedChanged({ $field.UseSystemPasswordChar = -not $show.Checked })
    $hint = New-Object System.Windows.Forms.Label
    $hint.Text = 'Key is encrypted locally for your Windows account.'
    $hint.SetBounds(14, 104, 500, 22)
    $save = New-Object System.Windows.Forms.Button
    $save.Text = 'Save'
    $save.SetBounds(320, 136, 90, 30)
    $save.Add_Click({
        if ($field.Text.Trim() -notmatch '^sk-or-v1-[A-Za-z0-9_-]+$') {
            [void][System.Windows.Forms.MessageBox]::Show('Paste a valid OpenRouter key starting with sk-or-v1-.')
            return
        }
        $dialog.DialogResult = [System.Windows.Forms.DialogResult]::OK
        $dialog.Close()
    })
    $skip = New-Object System.Windows.Forms.Button
    $skip.Text = 'Cancel'
    $skip.SetBounds(425, 136, 90, 30)
    $skip.DialogResult = [System.Windows.Forms.DialogResult]::Cancel
    $dialog.AcceptButton = $save
    $dialog.CancelButton = $skip
    $dialog.Controls.AddRange(@($label,$field,$paste,$show,$hint,$save,$skip))
    $dialog.Add_Shown({ $field.Focus() })
    try {
        if ($dialog.ShowDialog() -ne [System.Windows.Forms.DialogResult]::OK) { return $false }
        $secret = ConvertTo-SecureString -String $field.Text.Trim() -AsPlainText -Force
    } finally {
        $field.Clear()
        $dialog.Dispose()
    }
    New-Item -ItemType Directory -Force -Path $settingsDir | Out-Null
    $secret | ConvertFrom-SecureString | Set-Content -LiteralPath $keyPath -Encoding ASCII
    Write-Host 'Key saved for this Windows user.' -ForegroundColor Green
    return $true
}
if ($ConfigureOnly) {
    [void](Set-OpenRouterKey)
    Write-Host 'Restart Later to use the new key.'
    exit 0
}
Write-Host '=== Later Plus ===' -ForegroundColor Cyan
if (!(Get-Command node.exe -ErrorAction SilentlyContinue) -or !(Get-Command npm.cmd -ErrorAction SilentlyContinue)) {
    throw 'Install Node.js 24 LTS from https://nodejs.org/ and reopen this launcher.'
}
$nodeVersion = & node.exe -p 'process.versions.node'
$version = [version]$nodeVersion
if ($version -lt [version]'22.12.0') { throw 'Node.js 22.12 or newer is required. Node.js 24 LTS is recommended.' }
$lockHash = (Get-FileHash -LiteralPath 'package-lock.json' -Algorithm SHA256).Hash
$installMarker = 'node_modules/.later-lock-hash'
$installed = (Test-Path 'node_modules/vite/bin/vite.js') -and (Test-Path $installMarker)
if ($installed) { $installed = ((Get-Content -LiteralPath $installMarker -Raw).Trim() -eq $lockHash) }
if (!$installed) {
    Write-Host 'Installing dependencies (first launch or updated package lock)...'
    & npm.cmd ci --no-audit --no-fund
    if ($LASTEXITCODE -ne 0) { throw 'npm ci failed. Check the internet connection and the error above.' }
    Set-Content -LiteralPath $installMarker -Value $lockHash -Encoding ASCII
}
$env:LATER_AI_PROVIDER = 'openrouter'
$env:LATER_AI_MODEL = 'openrouter/free'
$env:LATER_AI_BASE_URL = 'https://openrouter.ai/api/v1'
if (!$env:LATER_AI_KEY) {
    if (!(Test-Path -LiteralPath $keyPath)) { [void](Set-OpenRouterKey) }
    if (Test-Path -LiteralPath $keyPath) {
        try {
            $secret = (Get-Content -LiteralPath $keyPath -Raw).Trim() | ConvertTo-SecureString
            $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secret)
            try { $env:LATER_AI_KEY = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) }
            finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
        } catch {
            Write-Warning 'Saved key could not be decrypted. Use Configure AI.cmd to replace it.'
        }
    }
}
if ($env:LATER_AI_KEY) { Write-Host 'AI: OpenRouter / free models router' -ForegroundColor Green }
else { Write-Warning 'AI is not configured. Other features will still work.' }
$env:BETTER_AUTH_URL = 'http://localhost:8080'
$env:PGLITE_DATA_DIR = Join-Path $PSScriptRoot 'later-data'
$env:VITE_AUTH_ENABLED = 'true'
Write-Host 'Starting http://localhost:8080. The browser opens when Vite is ready.'
Write-Host 'Keep this window open. Press Ctrl+C to stop the server.'
# Bind only to localhost; --strictPort prevents accidental use of a different port.
& node.exe scripts/with-app-env.mjs vite dev --host localhost --port 8080 --strictPort --open
$serverExit = $LASTEXITCODE
Remove-Item Env:LATER_AI_KEY -ErrorAction SilentlyContinue
exit $serverExit
