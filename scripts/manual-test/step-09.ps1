# Uji manual Langkah 09 - Offline dan pemasangan (PowerShell 5.1+)
# Menjalankan tes otomatis dan cek keamanan, lalu menyalakan server lokal untuk laptop dan HP (lewat USB).
# Tidak mengubah apa pun di luar folder proyek.
# -VersiBaru: hanya menyalakan server dengan nomor versi lain, untuk mencoba pemberitahuan versi baru.

param([switch]$VersiBaru)

$ErrorActionPreference = 'Stop'
$Project = 'D:\book-track-rate'   # folder proyek
$Port = 5174                      # port server lokal
$Page = "http://localhost:$Port/#/beranda"

Set-Location -LiteralPath $Project

if ($VersiBaru) {
  if (Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue) {
    Write-Host 'GAGAL: server lama masih berjalan. Tekan Ctrl+C di jendelanya, lalu ulangi perintah ini.' -ForegroundColor Red
    exit 1
  }
  Write-Host 'Server menyajikan versi 0.1.1 (percobaan). Biarkan jendela ini terbuka. Ctrl+C untuk berhenti.' -ForegroundColor Yellow
  node scripts/dev-server.mjs $Port --as 0.1.1
  exit $LASTEXITCODE
}

$results = [ordered]@{}

Write-Host "`n== 1. Node.js ==" -ForegroundColor Cyan
node --version
$results['Node.js'] = if ($LASTEXITCODE -eq 0) { 'LULUS' } else { 'GAGAL' }

Write-Host "`n== 2. Tes otomatis ==" -ForegroundColor Cyan
npm test
$results['Tes otomatis'] = if ($LASTEXITCODE -eq 0) { 'LULUS' } else { 'GAGAL' }

Write-Host "`n== 3. Cek keamanan ==" -ForegroundColor Cyan
node scripts/check-security.mjs
$results['Cek keamanan'] = if ($LASTEXITCODE -eq 0) { 'LULUS' } else { 'GAGAL' }

Write-Host "`n== Ringkasan ==" -ForegroundColor Cyan
$results.GetEnumerator() | ForEach-Object {
  $color = if ($_.Value -eq 'LULUS') { 'Green' } else { 'Red' }
  Write-Host ("{0,-14} {1}" -f $_.Key, $_.Value) -ForegroundColor $color
}
if ($results.Values -contains 'GAGAL') { exit 1 }

Write-Host "`n== 4. Server lokal ==" -ForegroundColor Cyan
if (Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue) {
  $isLembar = $false
  try { $isLembar = (Invoke-WebRequest "http://localhost:$Port/" -UseBasicParsing -TimeoutSec 5).Content -match '<title>Lembar</title>' } catch {}
  if (-not $isLembar) { Write-Host "GAGAL: port $Port dipakai program lain." -ForegroundColor Red; exit 1 }
  Write-Host "Server Lembar sudah berjalan di jendela lain. Buka $Page" -ForegroundColor Green
  exit 0
}
Write-Host "Buka $Page" -ForegroundColor Yellow
Write-Host 'Biarkan jendela ini terbuka selama menguji. Ctrl+C untuk berhenti.' -ForegroundColor Yellow
node scripts/dev-server.mjs $Port
