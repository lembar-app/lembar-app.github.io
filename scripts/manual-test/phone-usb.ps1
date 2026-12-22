# Menyambungkan HP Android ke server lokal Lembar lewat USB, lalu membuka app di Brave HP (PowerShell 5.1+).
# Jalankan setelah server lokal hidup (mis. step-02.ps1).
# Penerusan port hilang sendiri saat kabel dicabut.

param([string]$Buka = '')             # tambahan alamat, mis. '?sw=1' untuk menguji tanpa internet

$Port = 5174                      # port server lokal
$Adb = "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe"
$Browser = 'com.brave.browser'    # browser di HP
$WaitSeconds = 60                 # lama menunggu izin di HP

function Stop-WithMessage($text) { Write-Host "GAGAL: $text" -ForegroundColor Red; exit 1 }

if (-not (Test-Path -LiteralPath $Adb)) { Stop-WithMessage "adb tidak ditemukan di $Adb" }
if (-not (Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue)) {
  Stop-WithMessage "server lokal belum hidup. Jalankan skrip uji langkah ini di jendela lain dan biarkan terbuka."
}
Write-Host "Server lokal  LULUS" -ForegroundColor Green

& $Adb start-server | Out-Null
$told = ''
$state = ''
for ($i = 0; $i -lt $WaitSeconds; $i++) {
  $rows = @(& $Adb devices | Select-Object -Skip 1 | Where-Object { $_ -match "`t" })
  if ($rows.Count -gt 1) { Stop-WithMessage 'lebih dari satu HP atau emulator tersambung. Sisakan satu.' }
  $state = if ($rows.Count) { ($rows[0] -split "`t")[1].Trim() } else { 'none' }
  if ($state -eq 'device') { break }
  if ($state -ne $told) {
    $told = $state
    if ($state -eq 'unauthorized') { Write-Host 'Buka kunci HP, lalu ketuk Izinkan pada "Izinkan debugging USB?".' -ForegroundColor Yellow }
    else { Write-Host 'HP belum terbaca. Periksa kabel data dan USB debugging.' -ForegroundColor Yellow }
  }
  Start-Sleep -Seconds 1
}
if ($state -ne 'device') { Stop-WithMessage "HP belum siap (status: $state). Cabut dan pasang lagi kabelnya, lalu ulangi." }
Write-Host "Izin HP       LULUS" -ForegroundColor Green

& $Adb reverse "tcp:$Port" "tcp:$Port" | Out-Null
if ($LASTEXITCODE -ne 0) { Stop-WithMessage 'penerusan port ditolak.' }
Write-Host "Penerusan     LULUS" -ForegroundColor Green

& $Adb shell am start -a android.intent.action.VIEW -d "http://localhost:$Port/$Buka" -p $Browser | Out-Null
Write-Host "`nLembar dibuka di Brave HP. Bila tidak muncul, buka http://localhost:$Port sendiri." -ForegroundColor Yellow
