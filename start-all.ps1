
param(
    [switch]$BackendOnly
)

$ErrorActionPreference = "Stop"
$root = $PSScriptRoot
$logsDir = Join-Path $root "logs"
New-Item -ItemType Directory -Path $logsDir -Force | Out-Null

# Fix JAVA_HOME if missing or has a trailing backslash
if ($env:JAVA_HOME) {
    $env:JAVA_HOME = $env:JAVA_HOME.TrimEnd('\')
} else {
    $machineJavaHome = [Environment]::GetEnvironmentVariable("JAVA_HOME", "Machine")
    if ($machineJavaHome) {
        $env:JAVA_HOME = $machineJavaHome.TrimEnd('\')
    }
}

# Ensure Java / Maven are on PATH in this session
if ($env:JAVA_HOME -and ($env:Path -notlike "*$($env:JAVA_HOME)\bin*")) {
    $env:Path = "$($env:JAVA_HOME)\bin;" + $env:Path
}
if (-not (Get-Command mvn -ErrorAction SilentlyContinue) -and (Test-Path "C:\maven\apache-maven-3.9.9\bin\mvn.cmd")) {
    $env:Path = "C:\maven\apache-maven-3.9.9\bin;" + $env:Path
}

if (-not (Get-Command java -ErrorAction SilentlyContinue)) {
    Write-Error "Java (java.exe) not found. Install JDK 17+ or set JAVA_HOME first."
    exit 1
}

$services = @(
    @{ Name = "auth-service";          Port = 8081 },
    @{ Name = "customer-service";      Port = 8082 },
    @{ Name = "account-service";       Port = 8083 },
    @{ Name = "transaction-service";   Port = 8084 },
    @{ Name = "fund-transfer-service"; Port = 8085 },
    @{ Name = "notification-service";  Port = 8086 },
    @{ Name = "api-gateway";           Port = 8080 }
)

$processes = @()

function Stop-AllServices {
    Write-Host "`nStopping all FinVault services..." -ForegroundColor Yellow
    foreach ($entry in $processes) {
        $proc = $entry.Process
        if ($proc -and -not $proc.HasExited) {
            try {
                & taskkill /PID $proc.Id /T /F 2>$null | Out-Null
                Write-Host "  Stopped $($entry.Name) (PID $($proc.Id))" -ForegroundColor DarkGray
            } catch {
                # ignore already-exited process
            }
        }
    }
    Write-Host "All services stopped." -ForegroundColor Green
}

function Test-PortOpen {
    param([int]$Port)
    foreach ($addr in @("127.0.0.1", "::1")) {
        $family = if ($addr -eq "::1") { [System.Net.Sockets.AddressFamily]::InterNetworkV6 } else { [System.Net.Sockets.AddressFamily]::InterNetwork }
        $client = New-Object System.Net.Sockets.TcpClient($family)
        try {
            $async = $client.BeginConnect($addr, $Port, $null, $null)
            if ($async.AsyncWaitHandle.WaitOne(200, $false)) {
                $client.EndConnect($async)
                return $true
            }
        } catch {
            # try next address family
        } finally {
            $client.Close()
        }
    }
    return $false
}

try {
    Write-Host "=== FinVault Banking System (Single-Window Launcher) ===" -ForegroundColor Cyan
    Write-Host "Logs folder: $logsDir`n" -ForegroundColor DarkGray

    foreach ($svc in $services) {
        $svcPath = Join-Path $root "backend\$($svc.Name)"
        $jarPath = Join-Path $svcPath "target\$($svc.Name)-1.0.0.jar"
        $outLog  = Join-Path $logsDir "$($svc.Name).log"
        $errLog  = Join-Path $logsDir "$($svc.Name).err.log"

        if (Test-PortOpen -Port $svc.Port) {
            Write-Host "  [SKIP] $($svc.Name) - port $($svc.Port) is already in use" -ForegroundColor Yellow
            continue
        }

        if (Test-Path $jarPath) {
            Write-Host "  [START] $($svc.Name) (:$($svc.Port)) via JAR..." -ForegroundColor Cyan
            $proc = Start-Process -FilePath "java" `
                -ArgumentList "-jar", "`"$jarPath`"" `
                -WorkingDirectory $svcPath `
                -RedirectStandardOutput $outLog `
                -RedirectStandardError $errLog `
                -WindowStyle Hidden `
                -PassThru
        } elseif (Get-Command mvn -ErrorAction SilentlyContinue) {
            Write-Host "  [START] $($svc.Name) (:$($svc.Port)) via Maven..." -ForegroundColor Cyan
            $proc = Start-Process -FilePath "cmd.exe" `
                -ArgumentList "/c", "mvn spring-boot:run" `
                -WorkingDirectory $svcPath `
                -RedirectStandardOutput $outLog `
                -RedirectStandardError $errLog `
                -WindowStyle Hidden `
                -PassThru
        } else {
            throw "Neither $jarPath nor Maven (mvn) was found for $($svc.Name)."
        }

        $processes += [PSCustomObject]@{
            Name   = $svc.Name
            Port   = $svc.Port
            Process = $proc
            Ready  = $false
            OutLog = $outLog
            ErrLog = $errLog
        }
    }

    if (-not $BackendOnly) {
        $frontendPath = Join-Path $root "frontend"
        $nodeModules  = Join-Path $frontendPath "node_modules"
        if (-not (Test-Path $nodeModules)) {
            Write-Host "`n  [WARN] frontend\node_modules not found. Run 'cd frontend; npm install' first to launch the UI." -ForegroundColor Yellow
        } elseif (Test-PortOpen -Port 5173) {
            Write-Host "  [SKIP] frontend - port 5173 is already in use" -ForegroundColor Yellow
        } else {
            $outLog = Join-Path $logsDir "frontend.log"
            $errLog = Join-Path $logsDir "frontend.err.log"
            Write-Host "  [START] frontend (:5173) via Vite..." -ForegroundColor Green
            $proc = Start-Process -FilePath "cmd.exe" `
                -ArgumentList "/c", "npm run dev" `
                -WorkingDirectory $frontendPath `
                -RedirectStandardOutput $outLog `
                -RedirectStandardError $errLog `
                -WindowStyle Hidden `
                -PassThru

            $processes += [PSCustomObject]@{
                Name    = "frontend"
                Port    = 5173
                Process = $proc
                Ready   = $false
                OutLog  = $outLog
                ErrLog  = $errLog
            }
        }
    }

    if ($processes.Count -eq 0) {
        Write-Host "`nNo new processes were started (all target ports are already listening)." -ForegroundColor Yellow
        exit 0
    }

    Write-Host "`nWaiting for services to come online... (Press Ctrl+C anytime to stop all)`n" -ForegroundColor DarkGray

    $reportedExit = @{}
    while ($true) {
        $allReady = $true
        foreach ($entry in $processes) {
            if ($entry.Process.HasExited) {
                if (-not $reportedExit.ContainsKey($entry.Name)) {
                    $reportedExit[$entry.Name] = $true
                    Write-Host "  [EXITED] $($entry.Name) (exit code $($entry.Process.ExitCode)) - check $($entry.OutLog) / $($entry.ErrLog)" -ForegroundColor Red
                }
                continue
            }

            if (-not $entry.Ready) {
                if (Test-PortOpen -Port $entry.Port) {
                    $entry.Ready = $true
                    Write-Host "  [UP]    $($entry.Name.PadRight(22)) http://localhost:$($entry.Port)" -ForegroundColor Green
                } else {
                    $allReady = $false
                }
            }
        }

        if ($allReady -and -not $script:printedBanner) {
            $script:printedBanner = $true
            Write-Host "`nAll started services are UP!" -ForegroundColor Green
            Write-Host "  API Gateway : http://localhost:8080" -ForegroundColor Cyan
            if (-not $BackendOnly) {
                Write-Host "  Frontend    : http://localhost:5173" -ForegroundColor Cyan
            }
            Write-Host "  Logs        : $logsDir" -ForegroundColor DarkGray
            Write-Host "  Tail a log  : Get-Content .\logs\auth-service.log -Wait" -ForegroundColor DarkGray
            Write-Host "`nKeep this window open. Press Ctrl+C to stop all services." -ForegroundColor Yellow
        }

        Start-Sleep -Seconds 2
    }
} finally {
    Stop-AllServices
}
