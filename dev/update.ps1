# Used by update.bat when the plugin folder is not a git checkout:
# downloads the branch as a zip from GitHub and copies it over this folder.
# Files that no longer exist in the new version are left behind; they do no harm.
param(
  [Parameter(Mandatory = $true)][string]$Repo,
  [Parameter(Mandatory = $true)][string]$Branch
)

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'   # the progress bar makes the download very slow

$root = Split-Path -Parent $PSScriptRoot
$temp = Join-Path ([IO.Path]::GetTempPath()) ('lower-thirds-update-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $temp | Out-Null

try {
  [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
  $zip = Join-Path $temp 'update.zip'
  $url = "https://github.com/$Repo/archive/refs/heads/$Branch.zip"

  Write-Host "Downloading $url"
  Invoke-WebRequest -UseBasicParsing -Uri $url -OutFile $zip
  Expand-Archive -Path $zip -DestinationPath (Join-Path $temp 'unpacked')

  # The zip holds one folder, named after the repository and branch.
  $new = Get-ChildItem -Path (Join-Path $temp 'unpacked') -Directory | Select-Object -First 1
  if (-not $new -or -not (Test-Path (Join-Path $new.FullName 'lower-thirds\panel.html'))) {
    throw 'The download does not look like Animated Lower Thirds. Nothing was changed.'
  }

  Copy-Item -Path (Join-Path $new.FullName '*') -Destination $root -Recurse -Force
  Write-Host 'Files updated.'
}
catch {
  Write-Host ('ERROR: ' + $_.Exception.Message)
  exit 1
}
finally {
  Remove-Item -Path $temp -Recurse -Force -ErrorAction SilentlyContinue
}
