<#
.SYNOPSIS
    Creates the package-bench test project and installs dependencies
.DESCRIPTION
    Run this once to set up the Vue 3 + TypeScript + Vite project
    for Category E (Package Management) and Category F (Build) benchmarks.
#>

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$PkgDir = "$ScriptDir\package-bench"

Write-Host "Creating package-bench project..." -ForegroundColor Cyan

# Ensure the project files exist
if (-not (Test-Path "$PkgDir\package.json")) {
    Write-Host "ERROR: package.json not found at $PkgDir" -ForegroundColor Red
    exit 1
}

Write-Host "Installing dependencies with npm..."
Set-Location $PkgDir
npm install

Write-Host "`nDone. Dependencies installed." -ForegroundColor Green
Write-Host "Package-bench project ready at: $PkgDir"