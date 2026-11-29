# Arma cms-market.tar.gz (server/, shared/ y dist/ con el APK) para subir al VPS de la web.
# Uso (PowerShell, en C:\Users\Neo\CMSMuBreda):  powershell -ExecutionPolicy Bypass -File .\armar-paquete-market.ps1
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot
if (-not (Test-Path "public\downloads\MarketBreda.apk")) { Write-Host "AVISO: no esta public\downloads\MarketBreda.apk (correr antes build-apk-produccion.ps1 en la app)." -ForegroundColor Yellow }
# La web de produccion habla con la API publica (el .env.production del build)
npm run build
if ($LASTEXITCODE -ne 0) { Write-Host "Fallo el build de la web." -ForegroundColor Red; exit 1 }
$out = Join-Path $PSScriptRoot "cms-market.tar.gz"
if (Test-Path $out) { Move-Item $out "$out.$(Get-Date -Format yyyyMMdd-HHmmss).viejo" }
tar -czf $out --exclude=server/data --exclude=node_modules server shared dist
if ($LASTEXITCODE -ne 0) { Write-Host "Fallo el tar." -ForegroundColor Red; exit 1 }
Write-Host "Listo: $out" -ForegroundColor Green
Write-Host "Subir al VPS de la web:" -ForegroundColor Cyan
Write-Host "  scp `"$out`" ubuntu@51.79.51.175:~/cms-market.tar.gz"
Write-Host "  scp `"G:\Server Breda\Mu Breda Season 6 - OpenMu\Claude outputs\deploy-cms\deploy-market.sh`" ubuntu@51.79.51.175:~/deploy-market.sh"
Write-Host "  ssh ubuntu@51.79.51.175 `"bash ~/deploy-market.sh cambiar`""
