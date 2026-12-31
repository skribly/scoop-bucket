<#
  Installs one package of this bucket from the checkout with a fresh Scoop, checks it and uninstalls it. It runs on a
  throwaway Windows runner before a new version is published. `scoop bucket add` clones the checkout, so a change that
  is not committed yet is committed here first, on the runner only.
  Usage: scripts/trial.ps1 <skribly-agent|agent-skills>, in the root of the checkout.
#>
param([Parameter(Mandatory)][ValidateSet('skribly-agent', 'agent-skills')][string]$Name)

$ErrorActionPreference = 'Stop'

git diff --quiet
if ($LASTEXITCODE -ne 0) {
  git -c user.name=trial -c user.email=trial@localhost commit --quiet --all --message "trial of $Name"
  if ($LASTEXITCODE -ne 0) { throw 'cannot commit the new version for the trial' }
}

iex "& {$(irm get.scoop.sh)} -RunAsAdmin"
$env:PATH = "$env:USERPROFILE\scoop\shims;$env:PATH"
scoop bucket add skribly ('file:///' + ((Get-Location).Path -replace '\\', '/'))
scoop install "skribly/$Name"
$app = "$env:USERPROFILE\scoop\apps\$Name\current"

if ($Name -eq 'skribly-agent') {
  $exe = "$app\Skribly-Agent.exe"
  if (-not (Test-Path $exe)) { throw "missing $exe" }
  $streams = Get-Item -Path $exe -Stream * | Select-Object -ExpandProperty Stream
  "streams: $($streams -join ', ')"
  if ($streams -contains 'Zone.Identifier') { throw 'the download carries a Mark of the Web' }
  $shortcut = "$env:APPDATA\Microsoft\Windows\Start Menu\Programs\Scoop Apps\Skribly Agent.lnk"
  if (-not (Test-Path $shortcut)) { throw 'no Start menu shortcut' }
} else {
  $wanted = (Get-Content "bucket\$Name.json" -Raw | ConvertFrom-Json).version
  $got = agent-skills --version
  if ($LASTEXITCODE -ne 0 -or "$got".Trim() -ne $wanted) { throw "agent-skills --version says '$got', not $wanted" }
  agent-skills list | Out-Null
  if ($LASTEXITCODE -ne 0) { throw 'agent-skills list failed' }
}

scoop uninstall $Name
if (Test-Path $app) { throw "$app is still there after the uninstall" }
