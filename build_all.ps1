$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$androidDir = Join-Path $root 'android'
$releaseDir = Join-Path $root 'releases'
$assetsDir = Join-Path $androidDir 'app\src\main\assets\www'
$versionPath = Join-Path $root 'version.json'

if (-not (Test-Path $versionPath)) {
  throw "Không tìm thấy $versionPath"
}
$meta = Get-Content $versionPath -Raw -Encoding UTF8 | ConvertFrom-Json
$verName = $meta.appVersionName

New-Item -ItemType Directory -Force -Path $releaseDir, $assetsDir | Out-Null

Write-Output "=== [1/4] Build Web App (BepNhoCuaCon v$verName) ==="
Push-Location $root
npm run build
if ($LASTEXITCODE -ne 0) { Pop-Location; exit $LASTEXITCODE }
Pop-Location

Write-Output '=== [2/4] Đồng bộ dist/ vào android/app/src/main/assets/www ==='
if (Test-Path $assetsDir) {
  Remove-Item -Path (Join-Path $assetsDir '*') -Recurse -Force -ErrorAction SilentlyContinue
}
Copy-Item -Path (Join-Path $root 'dist\*') -Destination $assetsDir -Recurse -Force

Write-Output '=== [3/4] Build Android APK (Offline WebViewAssetLoader) ==='
$env:JAVA_HOME = 'C:\Android\jdk17'
$env:ANDROID_HOME = 'C:\Android\Sdk'
Push-Location $androidDir
.\gradlew.bat assembleDebug --console=plain
if ($LASTEXITCODE -ne 0) { Pop-Location; exit $LASTEXITCODE }
Pop-Location

$builtApk = Join-Path $androidDir 'app\build\outputs\apk\debug\app-debug.apk'
$releaseApk = Join-Path $releaseDir "BepNhoCuaCon-v$verName.apk"
Copy-Item $builtApk $releaseApk -Force

Write-Output '=== [4/4] Hoàn tất đóng gói APK ==='
Get-Item $releaseApk | Select-Object Name, Length, FullName
