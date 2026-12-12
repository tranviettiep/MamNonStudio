param(
  [string]$SupabaseUrl = "https://pfolsfadcmtbjnydvrpq.supabase.co",
  [string]$PublishableKey = "sb_publishable_hETO5FxXym8HbS7ulMMb1A_Z-Xvb6el",
  [string]$TeacherEmail = "",
  [string]$TeacherPassword = "",
  [string]$ServiceRoleKey = "",
  [string]$TeacherUserId = ""
)

$ErrorActionPreference = "Stop"
$pluginDataDir = Join-Path $HOME ".gemini\antigravity\plugin_data\mamnon-studio"
New-Item -ItemType Directory -Force -Path $pluginDataDir | Out-Null

if (-not $TeacherPassword -and -not $ServiceRoleKey) {
  Write-Host "Nhap mat khau tai khoan co giao da dang ky tren Web App (an toan theo RLS):" -ForegroundColor Yellow
  if (-not $TeacherEmail) {
    $TeacherEmail = Read-Host "Email co giao"
  }
  $secPwd = Read-Host "Mat khau" -AsSecureString
  $bstr = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($secPwd)
  try {
    $TeacherPassword = [System.Runtime.InteropServices.Marshal]::PtrToStringAuto($bstr)
  } finally {
    [System.Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
  }
}

$envLines = @(
  "SUPABASE_URL=$SupabaseUrl",
  "SUPABASE_PUBLISHABLE_KEY=$PublishableKey"
)
if ($TeacherEmail -and $TeacherPassword) {
  $envLines += "MAMNON_TEACHER_EMAIL=$TeacherEmail"
  $envLines += "MAMNON_TEACHER_PASSWORD=$TeacherPassword"
}
if ($ServiceRoleKey) {
  $envLines += "SUPABASE_SERVICE_ROLE_KEY=$ServiceRoleKey"
}
if ($TeacherUserId) {
  $envLines += "MAMNON_TEACHER_USER_ID=$TeacherUserId"
}

$envPath = Join-Path $pluginDataDir ".env"
[System.IO.File]::WriteAllText($envPath, ($envLines -join "`r`n") + "`r`n", (New-Object System.Text.UTF8Encoding $false))
Write-Host "Da luu cau hinh ket noi an toan tai: $envPath" -ForegroundColor Green

npm.cmd run install-plugin
Write-Host "Hoan tat cai dat Plugin MamNonStudio! Hay tai lai Antigravity va mo Side Pane 'MamNonStudio (35 tuan)'." -ForegroundColor Cyan
