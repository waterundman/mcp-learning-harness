# MCP Learning Harness — 一键启动脚本
# 用法: .\scripts\start-dev.ps1 [-SkipBrowser] [-SkipDocker]

param(
    [switch]$SkipBrowser,
    [switch]$SkipDocker
)

$ErrorActionPreference = "Stop"
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$rootDir = Join-Path $scriptDir ".."

# 颜色输出函数
function Write-Step { param($msg) Write-Host "[$msg]" -ForegroundColor Cyan -NoNewline }
function Write-OK { param($msg) Write-Host " $msg" -ForegroundColor Green }
function Write-Warn { param($msg) Write-Host " $msg" -ForegroundColor Yellow }
function Write-Err { param($msg) Write-Host " $msg" -ForegroundColor Red }

# 进程追踪
$script:processes = @()

function Cleanup {
    Write-Host "`n正在停止后台服务..." -ForegroundColor Yellow
    foreach ($p in $script:processes) {
        if ($p -and !$p.HasExited) {
            Stop-Process -Id $p.Id -Force -ErrorAction SilentlyContinue
            Write-Host "  已停止进程 $($p.Id)" -ForegroundColor Gray
        }
    }
    Write-Host "清理完成" -ForegroundColor Green
}

# 注册退出清理
Register-EngineEvent PowerShell.Exiting -Action { Cleanup }

Write-Host "`n========================================" -ForegroundColor Cyan
Write-Host "  MCP Learning Harness v1.0.0" -ForegroundColor Cyan
Write-Host "  一键启动脚本" -ForegroundColor Cyan
Write-Host "========================================`n" -ForegroundColor Cyan

# 步骤 1: 检查 Node.js
Write-Step "1/7"
Write-Host " 检查 Node.js..." -ForegroundColor Yellow
try {
    $nodeVersion = node --version 2>&1
    Write-OK "Node.js $nodeVersion"
} catch {
    Write-Err "未找到 Node.js"
    Write-Host "`n请安装 Node.js 18+: https://nodejs.org/" -ForegroundColor Yellow
    Write-Host "安装后重新运行此脚本`n" -ForegroundColor Yellow
    exit 1
}

# 步骤 2: 检查依赖
Write-Step "2/7"
Write-Host " 检查项目依赖..." -ForegroundColor Yellow
$nodeModulesPath = Join-Path $rootDir "node_modules"
if (!(Test-Path $nodeModulesPath)) {
    Write-Warn "首次运行，安装依赖中..."
    Push-Location $rootDir
    npm install
    if ($LASTEXITCODE -ne 0) {
        Write-Err "依赖安装失败"
        Pop-Location
        exit 1
    }
    Pop-Location
    Write-OK "依赖安装完成"
} else {
    Write-OK "依赖已就绪"
}

# 步骤 3: Docker 检查与启动
if (!$SkipDocker) {
    Write-Step "3/7"
    Write-Host " 检查 Docker..." -ForegroundColor Yellow
    docker info 2>&1 | Out-Null
    if ($LASTEXITCODE -ne 0) {
        Write-Warn "Docker 未运行，尝试启动 Docker Desktop..."
        $dockerPath = "C:\Program Files\Docker\Docker\Docker Desktop.exe"
        if (Test-Path $dockerPath) {
            Start-Process $dockerPath -ErrorAction SilentlyContinue
            Write-Host "  等待 Docker 启动 (30s)..." -ForegroundColor Gray
            
            $timeout = 30
            $elapsed = 0
            while ($elapsed -lt $timeout) {
                Start-Sleep -Seconds 2
                $elapsed += 2
                docker info 2>&1 | Out-Null
                if ($LASTEXITCODE -eq 0) { break }
                Write-Host "." -NoNewline -ForegroundColor Gray
            }
            Write-Host ""
            
            docker info 2>&1 | Out-Null
            if ($LASTEXITCODE -ne 0) {
                Write-Err "Docker 启动失败"
                Write-Host "`n请手动启动 Docker Desktop 后重试" -ForegroundColor Yellow
                Write-Host "或使用 -SkipDocker 参数跳过 (需要已有数据库)`n" -ForegroundColor Yellow
                exit 1
            }
        } else {
            Write-Err "未找到 Docker Desktop"
            Write-Host "`n请安装 Docker Desktop: https://www.docker.com/products/docker-desktop/" -ForegroundColor Yellow
            exit 1
        }
    }
    Write-OK "Docker 已就绪"

    # 步骤 4: 启动基础设施
    Write-Step "4/7"
    Write-Host " 启动基础设施..." -ForegroundColor Yellow
    Push-Location $rootDir
    docker compose up -d 2>&1 | Out-Null
    Pop-Location
    
    # 等待服务就绪
    Write-Host "  等待 PostgreSQL..." -ForegroundColor Gray
    $pgReady = $false
    for ($i = 0; $i -lt 15; $i++) {
        Start-Sleep -Seconds 1
        $pgCheck = docker compose -f (Join-Path $rootDir "docker-compose.yml") exec -T postgres pg_isready -U mcp_learning 2>&1
        if ($pgCheck -match "accepting connections") { $pgReady = $true; break }
    }
    if ($pgReady) { Write-OK "PostgreSQL (:5432)" } else { Write-Warn "PostgreSQL 可能未就绪" }
    Write-OK "NATS (:4222), Redis (:6379)"
} else {
    Write-Step "3/7"
    Write-Host " 跳过 Docker 检查" -ForegroundColor Gray
    Write-Step "4/7"
    Write-Host " 跳过基础设施启动" -ForegroundColor Gray
}

# 步骤 5: 启动 API 服务器
Write-Step "5/7"
Write-Host " 启动 API 服务器..." -ForegroundColor Yellow
$apiDir = Join-Path $rootDir "packages" "api"
$apiLogFile = Join-Path $rootDir "logs" "api.log"
$logDir = Join-Path $rootDir "logs"
if (!(Test-Path $logDir)) { New-Item -ItemType Directory -Path $logDir -Force | Out-Null }

try {
    $apiProcess = Start-Process -FilePath "cmd.exe" `
        -ArgumentList "/c", "npx tsx watch src/index.ts > `"$apiLogFile`" 2>&1" `
        -WorkingDirectory $apiDir `
        -WindowStyle Hidden `
        -PassThru
    
    if ($apiProcess -and !$apiProcess.HasExited) {
        $script:processes += $apiProcess
        Start-Sleep -Seconds 2
        Write-OK "API 服务器 (PID: $($apiProcess.Id))"
        Write-Host "  日志: $apiLogFile" -ForegroundColor Gray
    } else {
        Write-Err "API 启动失败，查看日志: $apiLogFile"
    }
} catch {
    Write-Err "API 启动异常: $_"
}

# 步骤 6: 启动 Proxy
Write-Step "6/7"
Write-Host " 启动 Proxy..." -ForegroundColor Yellow
$proxyDir = Join-Path $rootDir "packages" "proxy"
$proxyLogFile = Join-Path $rootDir "logs" "proxy.log"

try {
    $proxyProcess = Start-Process -FilePath "cmd.exe" `
        -ArgumentList "/c", "npx tsx watch src/standalone.ts > `"$proxyLogFile`" 2>&1" `
        -WorkingDirectory $proxyDir `
        -WindowStyle Hidden `
        -PassThru

    if ($proxyProcess -and !$proxyProcess.HasExited) {
        $script:processes += $proxyProcess
        Start-Sleep -Seconds 2
        Write-OK "Proxy (PID: $($proxyProcess.Id))"
        Write-Host "  日志: $proxyLogFile" -ForegroundColor Gray
    } else {
        Write-Err "Proxy 启动失败，查看日志: $proxyLogFile"
    }
} catch {
    Write-Err "Proxy 启动异常: $_"
}

# 步骤 7: 启动前端
Write-Step "7/7"
Write-Host " 启动前端..." -ForegroundColor Yellow
$webDir = Join-Path $rootDir "packages" "web"
$webLogFile = Join-Path $rootDir "logs" "web.log"

try {
    $webProcess = Start-Process -FilePath "cmd.exe" `
        -ArgumentList "/c", "npx next dev --port 3000 > `"$webLogFile`" 2>&1" `
        -WorkingDirectory $webDir `
        -WindowStyle Hidden `
        -PassThru
    
    if ($webProcess -and !$webProcess.HasExited) {
        $script:processes += $webProcess
        Write-OK "前端 (PID: $($webProcess.Id))"
        Write-Host "  日志: $webLogFile" -ForegroundColor Gray
    } else {
        Write-Err "前端启动失败，查看日志: $webLogFile"
    }
} catch {
    Write-Err "前端启动异常: $_"
}

# 等待前端就绪
Write-Host "`n等待服务就绪..." -ForegroundColor Gray
$ready = $false
for ($i = 0; $i -lt 20; $i++) {
    Start-Sleep -Seconds 1
    try {
        $response = Invoke-WebRequest -Uri "http://localhost:3000" -UseBasicParsing -TimeoutSec 2 -ErrorAction SilentlyContinue
        if ($response.StatusCode -eq 200) { $ready = $true; break }
    } catch { }
    Write-Host "." -NoNewline -ForegroundColor Gray
}
Write-Host ""

# 输出状态
Write-Host "`n========================================" -ForegroundColor Green
Write-Host "  所有服务已启动!" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Green
Write-Host ""
Write-Host "  前端:      http://localhost:3000" -ForegroundColor White
Write-Host "  API:       http://localhost:4500" -ForegroundColor White
Write-Host "  API 状态:  http://localhost:4500/api/status" -ForegroundColor White
Write-Host "  Proxy:     已启动 (stdio)" -ForegroundColor White
Write-Host ""
Write-Host "  日志目录:  $logDir" -ForegroundColor Gray
Write-Host ""

# 自动打开浏览器
if (!$SkipBrowser) {
    Write-Host "正在打开浏览器..." -ForegroundColor Cyan
    Start-Process "http://localhost:3000"
}

Write-Host "提示:" -ForegroundColor DarkGray
Write-Host "  - 按 Ctrl+C 停止此脚本 (后台服务继续运行)" -ForegroundColor DarkGray
Write-Host "  - 运行 docker compose down 停止基础设施" -ForegroundColor DarkGray
Write-Host "  - 查看 logs/ 目录获取服务日志" -ForegroundColor DarkGray
Write-Host ""

# 保持脚本运行
try {
    while ($true) { Start-Sleep -Seconds 1 }
} finally {
    Cleanup
}