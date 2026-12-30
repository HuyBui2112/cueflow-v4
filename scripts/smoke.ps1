# Inspect a running CueFlow window using Windows UI Automation.
param([ValidateSet('debug', 'release')][string]$Profile = 'debug')

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName UIAutomationClient
$exe = (Resolve-Path "$PSScriptRoot/../target/$Profile/cueflow-desktop.exe").Path
$manifest = Get-Content "$PSScriptRoot/../Cargo.toml" -Raw
$version = [regex]::Match($manifest, '(?m)^version = "([^"]+)"').Groups[1].Value
$expected = "CueFlow v$version"
$condition = [System.Windows.Automation.PropertyCondition]::new(
  [System.Windows.Automation.AutomationElement]::NameProperty, $expected
)
foreach ($attempt in 1..20) {
  $app = Get-Process -Name cueflow-desktop -ErrorAction SilentlyContinue |
    Where-Object { $_.Path -eq $exe -and $_.MainWindowHandle } |
    Select-Object -First 1
  if ($app) {
    $window = [System.Windows.Automation.AutomationElement]::FromHandle($app.MainWindowHandle)
    if ($window.FindFirst([System.Windows.Automation.TreeScope]::Descendants, $condition)) {
      Write-Output "PASS $Profile ($($app.Id)) $expected"
      return
    }
  }
  Start-Sleep -Milliseconds 500
}
throw "Could not find '$expected' in $exe"
