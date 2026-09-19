<#
.SYNOPSIS
    Node.js vs Bun Runtime Benchmark Runner
.DESCRIPTION
    执行 A-G 共 7 类 benchmark 测试，保存原始数据和日志。
    遵守 Benchmark-Test 仓库标准和 AGENTS.md 规范。
.NOTES
    Version: v1
    Date: 2026-09-19
    Standard: standards/runtime-standard.md v1
#>

param(
    [string]$OutputDir = "",
    [switch]$SkipInstall,
    [switch]$DryRun
)

# ============================================================
# Configuration
# ============================================================

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$RepoRoot = Resolve-Path "$ScriptDir\..\..\..\.."
$DateStr = Get-Date -Format "yyyy-MM-dd"
$Timestamp = Get-Date -Format "yyyy-MM-dd_HHmmss"

if (-not $OutputDir) {
    $OutputDir = "$RepoRoot\results\$((Get-Date).Year)\${DateStr}_X99_node-bun_v1"
}

$Results = @{}
$Errors = @()
$StartTime = Get-Date
$TestCount = 0
$MaxTotalMinutes = 90
$MaxSingleMinutes = 10

# ============================================================
# Helper Functions
# ============================================================

function Write-Step {
    param([string]$Message)
    Write-Host "`n" -NoNewline
    Write-Host "=" * 70 -ForegroundColor Cyan
    Write-Host "  $Message" -ForegroundColor Cyan
    Write-Host "=" * 70 -ForegroundColor Cyan
}

function Write-Result {
    param([string]$TestId, [string]$Status, [string]$Detail)
    $Results[$TestId] = @{ Status = $Status; Detail = $Detail }
    $icon = if ($Status -eq "PASS") { "✅" } elseif ($Status -eq "FAIL") { "❌" } else { "⚠️ " }
    Write-Host "  $icon [$TestId] $Detail" -ForegroundColor $(if ($Status -eq "PASS") { "Green" } elseif ($Status -eq "FAIL") { "Red" } else { "Yellow" })
}

function Save-RawOutput {
    param([string]$TestId, [string]$Content, [string]$Ext = "log")
    $dir = "$OutputDir\raw\$TestId"
    New-Item -ItemType Directory -Path $dir -Force | Out-Null
    $file = "$dir\output.$Ext"
    $Content | Out-File -FilePath $file -Encoding UTF8
    return $file
}

function Save-JsonOutput {
    param([string]$SubDir, [string]$FileName, [object]$Data, [int]$Depth = 3)
    $dir = "$OutputDir\raw\$SubDir"
    New-Item -ItemType Directory -Path $dir -Force | Out-Null
    $file = "$dir\$FileName"
    try {
        $Data | ConvertTo-Json -Depth $Depth -ErrorAction Stop | Out-File -FilePath $file -Encoding UTF8
    } catch {
        Write-Host "  ⚠️ Save-JsonOutput failed ($SubDir\$FileName): $($_.Exception.Message)" -ForegroundColor Yellow
        # Fallback: save raw string
        $Data.ToString() | Out-File -FilePath "$file.txt" -Encoding UTF8 -ErrorAction SilentlyContinue
    }
}

function Check-Timeout {
    param([int]$ElapsedMinutes, [int]$LimitMinutes)
    $elapsed = (Get-Date) - $StartTime
    if ($elapsed.TotalMinutes -gt $MaxTotalMinutes) {
        Write-Host "`n  ⛔ TOTAL TIMEOUT: Exceeded $MaxTotalMinutes minutes" -ForegroundColor Red
        return $true
    }
    return $false
}

function Measure-CommandWithLog {
    param([scriptblock]$ScriptBlock, [string]$TestId, [int]$TimeoutSeconds = 600)
    try {
        $job = Start-Job -ScriptBlock $ScriptBlock
        $result = $job | Wait-Job -Timeout $TimeoutSeconds
        if (-not $result) {
            $job | Stop-Job -PassThru | Remove-Job
            return $null, "TIMEOUT after ${TimeoutSeconds}s"
        }
        $output = $job | Receive-Job
        $job | Remove-Job
        return $output, $null
    } catch {
        return $null, $_.Exception.Message
    }
}

# ============================================================
# Phase 0: Environment Check
# ============================================================

Write-Step "Phase 0: Environment Registration"

# Check Node.js
$nodeVer = node --version 2>&1
if ($LASTEXITCODE -eq 0) {
    Write-Result "ENV-node" "PASS" "Node.js $nodeVer"
} else {
    Write-Result "ENV-node" "FAIL" "Node.js not found"
    $Errors += "Node.js not installed"
}

# Check Bun (multi-method detection)
$global:BunPath = $null
$bunVer = $null

# Method 1: BUN_INSTALL environment variable
if ($env:BUN_INSTALL -and (Test-Path "$env:BUN_INSTALL\bin\bun.exe")) {
    $global:BunPath = "$env:BUN_INSTALL\bin\bun.exe"
    $bunVer = & $global:BunPath --version 2>&1
    Write-Result "ENV-bun" "PASS" "Bun $bunVer (via BUN_INSTALL)"
}
# Method 2: Get-Command
elseif ($bunCmd = Get-Command bun -ErrorAction SilentlyContinue) {
    $global:BunPath = $bunCmd.Source
    $bunVer = & $global:BunPath --version 2>&1
    Write-Result "ENV-bun" "PASS" "Bun $bunVer (via PATH)"
}
# Method 3: Common fallback paths
else {
    $fallbackPaths = @(
        "G:\Dev\bun\bin\bun.exe",
        "$env:LOCALAPPDATA\bun\bin\bun.exe",
        "$env:USERPROFILE\.bun\bin\bun.exe",
        "C:\Program Files\bun\bin\bun.exe"
    )
    foreach ($fp in $fallbackPaths) {
        if (Test-Path $fp) {
            $global:BunPath = $fp
            $bunVer = & $global:BunPath --version 2>&1
            Write-Result "ENV-bun" "PASS" "Bun $bunVer (via fallback: $fp)"
            break
        }
    }
}

if (-not $global:BunPath) {
    Write-Result "ENV-bun" "FAIL" "Bun not found (checked: BUN_INSTALL, PATH, common locations)"
    $Errors += "Bun not installed"
}

# Check hyperfine
if ($hfCmd = Get-Command hyperfine -ErrorAction SilentlyContinue) {
    $hfVer = & $hfCmd.Source --version 2>&1
    Write-Result "ENV-hyperfine" "PASS" "hyperfine $hfVer"
} else {
    Write-Result "ENV-hyperfine" "WARNING" "hyperfine not found (install: https://github.com/sharkdp/hyperfine/releases)"
}

# Check autocannon
$acVer = npx autocannon --version 2>&1
if ($LASTEXITCODE -eq 0) {
    Write-Result "ENV-autocannon" "PASS" "autocannon $acVer"
} else {
    Write-Result "ENV-autocannon" "WARNING" "autocannon not found (run: npm install -g autocannon)"
}

# Save environment info
$envInfo = @{
    date = $DateStr
    timestamp = (Get-Date -Format "o")
    node = @{ version = "$(node --version 2>&1)" }
    bun = @{ version = "$(& $global:BunPath --version 2>&1)" }
    hyperfine = @{ version = "$(hyperfine --version 2>&1)" }
    system = @{
        os = (Get-CimInstance Win32_OperatingSystem).Caption
        version = (Get-CimInstance Win32_OperatingSystem).Version
        architecture = (Get-CimInstance Win32_ComputerSystem).SystemType
        cpu = (Get-CimInstance Win32_Processor).Name
        ram_gb = [math]::Round((Get-CimInstance Win32_ComputerSystem).TotalPhysicalMemory / 1GB, 1)
    }
}
$envInfo | ConvertTo-Json -Depth 10 | Out-File "$OutputDir\environment.json" -Encoding UTF8
Write-Result "ENV-save" "PASS" "Environment saved to environment.json"

if ($Errors.Count -gt 0 -and -not $SkipInstall) {
    Write-Host "`n  ❌ Critical dependencies missing. Run with -SkipInstall to force." -ForegroundColor Red
    exit 1
}

if ($DryRun) {
    Write-Host "`n  📋 Dry-run mode. Scripts are ready. Exiting." -ForegroundColor Yellow
    exit 0
}

# ============================================================
# Pre-create all raw output directories
# ============================================================
$RawDirs = @(
    "A1-startup", "A2-module",
    "B-js-node", "B-js-bun",
    "C-memory-profile-node", "C-memory-profile-bun",
    "C2-http-idle", "C3-http-load",
    "D-http",
    "E-packages",
    "F-build",
    "G-compat-node", "G-compat-bun"
)
foreach ($d in $RawDirs) {
    New-Item -ItemType Directory -Path "$OutputDir\raw\$d" -Force | Out-Null
}

# ============================================================
# Category A: Startup Performance
# ============================================================

Write-Step "Category A: Startup Performance"

# A1: Empty startup
$TestCount++
Write-Host "  [A1] Testing empty startup..."
if (Get-Command hyperfine -ErrorAction SilentlyContinue) {
    $output = hyperfine --warmup 5 --runs 20 --export-csv "$OutputDir\raw\A1-startup\node-startup.csv" "node $ScriptDir\hello.js" 2>&1
    Save-RawOutput "A1-startup-node" "$output"
    
    $output = hyperfine --warmup 5 --runs 20 --export-csv "$OutputDir\raw\A1-startup\bun-startup.csv" "`"$global:BunPath`" $ScriptDir\hello.js" 2>&1
    Save-RawOutput "A1-startup-bun" "$output"
    
    Write-Result "A1" "PASS" "Empty startup completed (20 runs each)"
} else {
    Write-Result "A1" "SKIP" "hyperfine not available"
}

# A2: Module loading
$TestCount++
Write-Host "  [A2] Testing module loading..."
if (Get-Command hyperfine -ErrorAction SilentlyContinue) {
    $output = hyperfine --warmup 5 --runs 20 --export-csv "$OutputDir\raw\A2-module\node-module.csv" "node $ScriptDir\startup-module.js" 2>&1
    Save-RawOutput "A2-module-node" "$output"
    
    $output = hyperfine --warmup 5 --runs 20 --export-csv "$OutputDir\raw\A2-module\bun-module.csv" "`"$global:BunPath`" $ScriptDir\startup-module.js" 2>&1
    Save-RawOutput "A2-module-bun" "$output"
    
    Write-Result "A2" "PASS" "Module loading completed (20 runs each)"
} else {
    Write-Result "A2" "SKIP" "hyperfine not available"
}

if (Check-Timeout) { goto Summary }

# ============================================================
# Category B: JavaScript Execution
# ============================================================

Write-Step "Category B: JavaScript Execution Performance"

# B: Run unified benchmark
$TestCount++
Write-Host "  [B] Running unified benchmark (Node)..."
$nodeOutput = node "$ScriptDir\benchmark.js" 2>&1
Save-RawOutput "B-js-node" "$nodeOutput"
Write-Host $nodeOutput

Write-Host "  [B] Running unified benchmark (Bun)..."
$bunOutput = & $global:BunPath "$ScriptDir\benchmark.js" 2>&1
Save-RawOutput "B-js-bun" "$bunOutput"
Write-Host $bunOutput

Write-Result "B" "PASS" "JS Execution benchmark completed"

if (Check-Timeout) { goto Summary }

# ============================================================
# Category C: Memory Usage (Enhanced)
# 4 Phases × 12+ 子测试 — scripts/memory-profile.js
# ============================================================

Write-Step "Category C: Memory Usage (Enhanced)"

$TestCount++
$memoryPhases = @("baseline", "module", "workload", "pressure")

Write-Host "  [C] Detailed memory profile (Node)..."
$nodeOut = node "$ScriptDir\memory-profile.js" "all" 2>&1
# Save raw JSON
$nodeJsonFile = "$OutputDir\raw\C-memory-profile-node\memory-profile.json"
New-Item -ItemType Directory -Path "$OutputDir\raw\C-memory-profile-node" -Force | Out-Null
$nodeOut | Out-File -FilePath $nodeJsonFile -Encoding UTF8
# Check if valid JSON
try { $nodeOut | ConvertFrom-Json | Out-Null; Write-Result "C-node" "PASS" "Memory profile completed (4 phases)" }
catch { Write-Result "C-node" "WARN" "Memory profile completed but JSON may be incomplete" }

Write-Host "  [C] Detailed memory profile (Bun)..."
$bunOut = & $global:BunPath "$ScriptDir\memory-profile.js" "all" 2>&1
$bunJsonFile = "$OutputDir\raw\C-memory-profile-bun\memory-profile.json"
New-Item -ItemType Directory -Path "$OutputDir\raw\C-memory-profile-bun" -Force | Out-Null
$bunOut | Out-File -FilePath $bunJsonFile -Encoding UTF8
try { $bunOut | ConvertFrom-Json | Out-Null; Write-Result "C-bun" "PASS" "Memory profile completed (4 phases)" }
catch { Write-Result "C-bun" "WARN" "Memory profile completed but JSON may be incomplete" }

# Quick extract key metrics for console summary
try {
    $nodeData = Get-Content $nodeJsonFile -Raw | ConvertFrom-Json
    $bunData = Get-Content $bunJsonFile -Raw | ConvertFrom-Json
    $nodeBase = $nodeData.results.baseline[0]
    $bunBase = $bunData.results.baseline[0]
    Write-Host ""
    Write-Host "  ┌─────────────────────────────────────────────────┐" -ForegroundColor Cyan
    Write-Host "  │  Key Comparison (Baseline)                       │" -ForegroundColor Cyan
    Write-Host "  │  Node: RSS=$($nodeBase.rss_mb)MB  Heap=$($nodeBase.heapUsed_mb)MB  Ext=$($nodeBase.external_mb)MB     │" -ForegroundColor Cyan
    Write-Host "  │  Bun:  RSS=$($bunBase.rss_mb)MB  Heap=$($bunBase.heapUsed_mb)MB  Ext=$($bunBase.external_mb)MB     │" -ForegroundColor Cyan
    $nodeDerived = $nodeData.derived.baseline
    $bunDerived = $bunData.derived.baseline
    Write-Host "  │  RSS stability: Node CV=$($nodeDerived.cv_pct)%  Bun CV=$($bunDerived.cv_pct)%     │" -ForegroundColor Cyan
    Write-Host "  │  Peak delta:    Node $($nodeDerived.peak_delta_mb)MB  Bun $($bunDerived.peak_delta_mb)MB            │" -ForegroundColor Cyan
    Write-Host "  └─────────────────────────────────────────────────┘" -ForegroundColor Cyan
} catch {}

# ============================================================
# C2: HTTP Idle (with port cleanup)
# ============================================================

$TestCount++
Write-Host ""
Write-Host "  [C2] HTTP service idle memory... " -NoNewline

# Kill any process on port 3000 first
$portProc = netstat -ano | Select-String ":3000 " | ForEach-Object { ($_ -split '\s+')[-1] }
if ($portProc) { $portProc | ForEach-Object { Stop-Process -Id $_ -Force -ErrorAction SilentlyContinue } }
Start-Sleep -Seconds 2

function Measure-HttpIdle {
    param([string]$Runtime, [string]$ServerScript, [int]$IdleSeconds = 30)
    
    $proc = Start-Process -PassThru -FilePath $Runtime -ArgumentList $ServerScript -WindowStyle Hidden
    Start-Sleep -Seconds 3
    $p = Get-Process -Id $proc.Id -ErrorAction SilentlyContinue
    if (-not $p) { return $null }
    
    $info = @{
        rss_mb = [math]::Round($p.WorkingSet64 / 1MB, 2)
        heap_mb = [math]::Round(($p.TotalProcessorTime.TotalMilliseconds), 2)
        pid = $proc.Id
    }
    Start-Sleep -Seconds $IdleSeconds
    $p2 = Get-Process -Id $proc.Id -ErrorAction SilentlyContinue
    if ($p2) {
        $info.idle_after_30s_mb = [math]::Round($p2.WorkingSet64 / 1MB, 2)
        $info.idle_growth_mb = [math]::Round(($p2.WorkingSet64 - $p.WorkingSet64) / 1MB, 2)
    }
    Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue
    return $info
}

$nodeIdle = Measure-HttpIdle "node" "$ScriptDir\http-server-node.mjs"
if ($nodeIdle) {
    Save-JsonOutput "C2-http-idle" "node-idle.json" $nodeIdle
    Write-Result "C2-node" "PASS" "HTTP idle: RSS $($nodeIdle.rss_mb)MB → $($nodeIdle.idle_after_30s_mb)MB"
} else { Write-Result "C2-node" "FAIL" "Node HTTP server failed to start" }

$bunIdle = Measure-HttpIdle $global:BunPath "$ScriptDir\http-server-bun.js"
if ($bunIdle) {
    Save-JsonOutput "C2-http-idle" "bun-idle.json" $bunIdle
    Write-Result "C2-bun" "PASS" "HTTP idle: RSS $($bunIdle.rss_mb)MB → $($bunIdle.idle_after_30s_mb)MB"
} else { Write-Result "C2-bun" "FAIL" "Bun HTTP server failed to start" }

# ============================================================
# Category D: HTTP Server Performance
# ============================================================

Write-Step "Category D: HTTP Server Performance"

$TestCount++
if (Get-Command npx -ErrorAction SilentlyContinue) {
    # Kill lingering port 3000
    $portProc = netstat -ano | Select-String ":3000 " | ForEach-Object { ($_ -split '\s+')[-1] }
    if ($portProc) { $portProc | ForEach-Object { Stop-Process -Id $_ -Force -ErrorAction SilentlyContinue }; Start-Sleep -Seconds 2 }
    
    # ---- Node.js HTTP ----
    Write-Host "  [D] Node.js HTTP server..."
    $nodeServer = Start-Process -PassThru -FilePath "node" -ArgumentList "$ScriptDir\http-server-node.mjs" -WindowStyle Hidden -PassThru
    Start-Sleep -Seconds 3
    $nodeProc = Get-Process -Id $nodeServer.Id -ErrorAction SilentlyContinue
    $nodeMemBefore = if ($nodeProc) { $nodeProc.WorkingSet64 } else { 0 }
    
    Write-Host "       Running autocannon (100 conn, 30s)..."
    $output = npx autocannon -c 100 -d 30 --json http://localhost:3000/ 2>&1
    $output.ToString() | Out-File -FilePath "$OutputDir\raw\D-http\node-autocannon.txt" -Encoding UTF8
    
    $nodeProc2 = Get-Process -Id $nodeServer.Id -ErrorAction SilentlyContinue
    $nodeMemAfter = if ($nodeProc2) { $nodeProc2.WorkingSet64 } else { 0 }
    # Kill node server
    Stop-Process -Id $nodeServer.Id -Force -ErrorAction SilentlyContinue
    Start-Sleep -Seconds 2
    
    # ---- Bun HTTP ----
    Write-Host "  [D] Bun HTTP server..."
    $bunServer = Start-Process -PassThru -FilePath $global:BunPath -ArgumentList "$ScriptDir\http-server-bun.js" -WindowStyle Hidden -PassThru
    Start-Sleep -Seconds 3
    $bunProc = Get-Process -Id $bunServer.Id -ErrorAction SilentlyContinue
    $bunMemBefore = if ($bunProc) { $bunProc.WorkingSet64 } else { 0 }
    
    Write-Host "       Running autocannon (100 conn, 30s)..."
    $output = npx autocannon -c 100 -d 30 --json http://localhost:3000/ 2>&1
    $output.ToString() | Out-File -FilePath "$OutputDir\raw\D-http\bun-autocannon.txt" -Encoding UTF8
    
    $bunProc2 = Get-Process -Id $bunServer.Id -ErrorAction SilentlyContinue
    $bunMemAfter = if ($bunProc2) { $bunProc2.WorkingSet64 } else { 0 }
    Stop-Process -Id $bunServer.Id -Force -ErrorAction SilentlyContinue
    
    # Save memory growth
    Save-JsonOutput "C3-http-load" "memory-growth.json" @{
        node = @{ before_mb = [math]::Round($nodeMemBefore / 1MB, 2); after_mb = [math]::Round($nodeMemAfter / 1MB, 2) }
        bun  = @{ before_mb = [math]::Round($bunMemBefore / 1MB, 2); after_mb = [math]::Round($bunMemAfter / 1MB, 2) }
    }
    
    Write-Result "D" "PASS" "HTTP benchmark completed (see autocannon .txt for full results)"
    Write-Result "C3" "INFO" "Memory under load recorded"
} else {
    Write-Result "D" "SKIP" "autocannon not available"
}

if (Check-Timeout) { goto Summary }

# ============================================================
# Category E: Package Management
# ============================================================

Write-Step "Category E: Package Management"

$TestCount++
$pkgDir = "$ScriptDir\package-bench"
if (Test-Path "$pkgDir\package.json") {
    # E1: Cold install (Node)
    Write-Host "  [E1] Cold install (npm)..."
    $npmTime = Measure-Command { npm install --prefix "$pkgDir" 2>&1 }
    $npmSize = Get-ChildItem "$pkgDir\node_modules" -Recurse -ErrorAction SilentlyContinue | Measure-Object -Property Length -Sum
    $npmResult = @{ time_s = [math]::Round($npmTime.TotalSeconds, 2); node_modules_kb = [math]::Round(($npmSize.Sum / 1KB), 2) }
    Save-JsonOutput "E-packages" "npm-cold.json" $npmResult
    
    # Clean for Bun cold test
    Remove-Item "$pkgDir\node_modules" -Recurse -Force -ErrorAction SilentlyContinue
    Remove-Item "$pkgDir\package-lock.json" -Force -ErrorAction SilentlyContinue
    
    # E1: Cold install (Bun)
    Write-Host "  [E1] Cold install (bun)..."
    $bunTime = Measure-Command { & $global:BunPath install --cwd "$pkgDir" 2>&1 }
    $bunSize = Get-ChildItem "$pkgDir\node_modules" -Recurse -ErrorAction SilentlyContinue | Measure-Object -Property Length -Sum
    $bunResult = @{ time_s = [math]::Round($bunTime.TotalSeconds, 2); node_modules_kb = [math]::Round(($bunSize.Sum / 1KB), 2) }
    Save-JsonOutput "E-packages" "bun-cold.json" $bunResult
    
    # E2: Warm install
    Write-Host "  [E2] Warm install (npm)..."
    $npmTimeWarm = Measure-Command { npm install --prefer-offline --prefix "$pkgDir" 2>&1 }
    $npmResult.warm_time_s = [math]::Round($npmTimeWarm.TotalSeconds, 2)
    Save-JsonOutput "E-packages" "npm-warm.json" $npmResult
    
    Write-Host "  [E2] Warm install (bun)..."
    $bunTimeWarm = Measure-Command { & $global:BunPath install --cwd "$pkgDir" --frozen-lockfile 2>&1 }
    $bunResult.warm_time_s = [math]::Round($bunTimeWarm.TotalSeconds, 2)
    Save-JsonOutput "E-packages" "bun-warm.json" $bunResult
    
    Write-Result "E" "PASS" "Package management benchmark completed"
} else {
    Write-Result "E" "SKIP" "package-bench project not found (run create-package-bench.ps1 first)"
}

if (Check-Timeout) { goto Summary }

# ============================================================
# Category F: Build Performance
# ============================================================

Write-Step "Category F: Build Performance"

$TestCount++
if (Test-Path "$pkgDir\package.json") {
    Write-Host "  [F] Node build..."
    $nodeBuild = Measure-Command { npm run build --prefix "$pkgDir" 2>&1 }
    $nodeBuildResult = @{ time_s = [math]::Round($nodeBuild.TotalSeconds, 2) }
    Save-JsonOutput "F-build" "node-build.json" $nodeBuildResult
    
    Write-Host "  [F] Bun build..."
    $bunBuild = Measure-Command { & $global:BunPath run build --cwd "$pkgDir" 2>&1 }
    $bunBuildResult = @{ time_s = [math]::Round($bunBuild.TotalSeconds, 2) }
    Save-JsonOutput "F-build" "bun-build.json" $bunBuildResult
    
    Write-Result "F" "PASS" "Build benchmark completed"
} else {
    Write-Result "F" "SKIP" "package-bench project not found"
}

if (Check-Timeout) { goto Summary }

# ============================================================
# Category G: Compatibility Test
# ============================================================

Write-Step "Category G: Compatibility Test"

$TestCount++
Write-Host "  [G] Compatibility (Node)..."
$nodeCompat = node "$ScriptDir\compatibility.js" 2>&1
Save-RawOutput "G-compat-node" "$nodeCompat"
Write-Host $nodeCompat

Write-Host "  [G] Compatibility (Bun)..."
$bunCompat = & $global:BunPath "$ScriptDir\compatibility.js" 2>&1
Save-RawOutput "G-compat-bun" "$bunCompat"
Write-Host $bunCompat

Write-Result "G" "PASS" "Compatibility test completed"

# ============================================================
# Summary
# ============================================================

Write-Step "Benchmark Complete"

$EndTime = Get-Date
$Duration = $EndTime - $StartTime

Write-Host "`n  Started: $($StartTime.ToString('HH:mm:ss'))"
Write-Host "  Ended:   $($EndTime.ToString('HH:mm:ss'))"
Write-Host "  Duration: $([math]::Round($Duration.TotalMinutes, 1)) minutes"
Write-Host "  Tests run: $TestCount"

Write-Host "`n  Results saved to: $OutputDir"
Write-Host "  Raw data: $OutputDir\raw\"
Write-Host "  Logs:     $OutputDir\logs\"