param(
  [Parameter(Mandatory = $true)][string]$RestoreId,
  [Parameter(Mandatory = $true)][ValidateRange(0, 2147483647)][int]$ExpectedMarkers,
  [switch]$IsolationConfirmed
)

$ErrorActionPreference = 'Stop'
if (-not $IsolationConfirmed) { throw 'Mantenha o ambiente restaurado isolado e confirme com -IsolationConfirmed antes de executar.' }
if (-not $env:RESTORE_DATABASE_URL) { throw 'Defina RESTORE_DATABASE_URL com a conexão ao banco restaurado isolado.' }
$previousIsolated = $env:RESTORE_ISOLATED
$previousId = $env:RESTORE_SOURCE_BACKUP_ID
$previousExpected = $env:RESTORE_EXPECTED_MARKERS
Push-Location (Split-Path $PSScriptRoot -Parent)
try {
  $env:RESTORE_ISOLATED = '1'
  $env:RESTORE_SOURCE_BACKUP_ID = $RestoreId
  $env:RESTORE_EXPECTED_MARKERS = [string]$ExpectedMarkers
  & node --conditions=react-server --import tsx (Join-Path $PSScriptRoot 'restore-verification.ts')
  if ($LASTEXITCODE -ne 0) { throw "Replay falhou com código $LASTEXITCODE. Não reabra o serviço." }
} finally {
  $env:RESTORE_ISOLATED = $previousIsolated
  $env:RESTORE_SOURCE_BACKUP_ID = $previousId
  $env:RESTORE_EXPECTED_MARKERS = $previousExpected
  Pop-Location
}
