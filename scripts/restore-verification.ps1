param(
  [Parameter(Mandatory = $true)][string]$RestoreId,
  [switch]$IsolationConfirmed
)

$ErrorActionPreference = 'Stop'
if (-not $IsolationConfirmed) { throw 'Mantenha o ambiente restaurado isolado e confirme com -IsolationConfirmed antes de executar.' }
$previousIsolated = $env:RESTORE_ISOLATED
$previousId = $env:RESTORE_SOURCE_BACKUP_ID
Push-Location (Split-Path $PSScriptRoot -Parent)
try {
  $env:RESTORE_ISOLATED = '1'
  $env:RESTORE_SOURCE_BACKUP_ID = $RestoreId
  & (Join-Path $PSScriptRoot '..\node_modules\.bin\tsx.cmd') (Join-Path $PSScriptRoot 'restore-verification.ts')
  if ($LASTEXITCODE -ne 0) { throw "Replay falhou com código $LASTEXITCODE. Não reabra o serviço." }
} finally {
  $env:RESTORE_ISOLATED = $previousIsolated
  $env:RESTORE_SOURCE_BACKUP_ID = $previousId
  Pop-Location
}
