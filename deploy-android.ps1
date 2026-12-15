<#
.SYNOPSIS
    TcTalkFront 一键打包并部署到 Android 模拟器 / 真机。

.DESCRIPTION
    串起本次手工验证过的完整链路：类型检查 -> Vite 构建 -> 同步 Capacitor 资源 -> Gradle 打 debug 包
    -> 找到（必要时拉起）模拟器 -> 安装 -> 启动 -> 把 APK 归档到 build-output。

    设计上的几个坑位说明（都是本机实测踩出来的，别随手改）：
    - JDK 必须是 21：Capacitor 7 的 android 库按 Java 21 编译，17 会报“无效的源发行版: 21”，
      而 Gradle 8.11.1 又不支持 JDK 25/27，所以这里固定指向本机解压的 Temurin 21。
    - Gradle 用本地安装版而不是 wrapper：services.gradle.org 在国内经常 10s 超时拉不下发行包。
    - 类型检查带 --force：仓库把 tsconfig.tsbuildinfo 提交进了 git，增量缓存容易和当前 TS 版本不一致，
      会报出并不存在的 TS2339（本次就撞到过），强制全量检查可稳定复现真实错误。
    - ApiBase 用 http:// 时必须临时打开 allowMixedContent：壳的页面跑在 https://localhost，
      访问明文 http 网关会被 WebView 当混合内容拦掉，验证完脚本会自动把配置还原。

.PARAMETER ApiBase
    打包时注入的 VITE_API_BASE_URL。默认 http://10.0.2.2:8000 —— 10.0.2.2 是模拟器访问宿主机
    localhost 的固定别名，指向本机 8000 网关。传空字符串则不打注入，走代码里的默认值。

.PARAMETER Device
    指定设备序列号（adb devices 里的那一列）。不传则自动取第一台在线设备，没有就拉起模拟器。

.PARAMETER SkipWebBuild
    跳过 Web 构建与 cap sync，只用现有 android 工程出包（改原生代码时省时间）。

.PARAMETER NoLaunch
    只安装不启动。

.EXAMPLE
    .\deploy-android.ps1
    默认：本地网关 + 自动找设备 + 安装并启动。

.EXAMPLE
    .\deploy-android.ps1 -ApiBase https://api.tctalk.cn -Device emulator-5554
    指向线上 https 网关，混合内容开关不会被动。
#>
[CmdletBinding()]
param(
    [string]$ApiBase = 'http://10.0.2.2:8000',
    [string]$Device,
    [switch]$SkipWebBuild,
    [switch]$NoLaunch
)

$ErrorActionPreference = 'Stop'
$ProjectRoot = $PSScriptRoot

# ============ 环境路径：换机器只改这一段 ============
$Sdk            = if ($env:ANDROID_HOME) { $env:ANDROID_HOME } else { 'C:\Users\Administrator\AppData\Local\Android\Sdk' }
$JdkHome        = 'C:\Tools\jdk21\jdk-21.0.13.1+2'
$GradleBat      = 'C:\Tools\gradle-8.11.1\bin\gradle.bat'
$AvdName        = 'pixel_8_api35_play'
$AppId          = 'cn.tctalk.app'
$LaunchActivity = "$AppId/.MainActivity"
# ====================================================

$Adb      = Join-Path $Sdk 'platform-tools\adb.exe'
$Emulator = Join-Path $Sdk 'emulator\emulator.exe'
$AndroidDir = Join-Path $ProjectRoot 'android'
$ApkPath    = Join-Path $AndroidDir 'app\build\outputs\apk\debug\app-debug.apk'
$CfgFile    = Join-Path $ProjectRoot 'capacitor.config.ts'

$script:StepIndex = 0
$script:StartTime = Get-Date

function Step([string]$Text) {
    $script:StepIndex++
    Write-Host ""
    Write-Host ("[{0}] {1}" -f $script:StepIndex, $Text) -ForegroundColor Cyan
}

function Done([string]$Text) {
    Write-Host ("      OK  {0}" -f $Text) -ForegroundColor DarkGreen
}

function Die([string]$Text) {
    Write-Host ""
    Write-Host ("打包失败：" + $Text) -ForegroundColor Red
    exit 1
}

# 执行外部命令，失败即中断；避免 $LASTEXITCODE 被后续命令覆盖后静默通过
function Invoke-Native([string]$Name, [scriptblock]$Block) {
    & $Block
    if ($LASTEXITCODE -ne 0) { Die "$Name 退出码 $LASTEXITCODE" }
}

Write-Host "TcTalkFront 一键打包部署" -ForegroundColor White
Write-Host ("工程：{0}" -f $ProjectRoot)
Write-Host ("接口：{0}" -f $(if ($ApiBase) { $ApiBase } else { '(走代码默认值)' }))

# ---------- 0. 环境自检 ----------
Step "检查工具链"
foreach ($p in @($Sdk, $JdkHome, $GradleBat, $Adb, $Emulator)) {
    if (-not (Test-Path $p)) { Die "缺少依赖路径：$p" }
}
$env:JAVA_HOME     = $JdkHome
$env:ANDROID_HOME  = $Sdk
$env:ANDROID_SDK_ROOT = $Sdk
Done ("SDK  {0}" -f $Sdk)
Done ("JDK  {0}" -f $JdkHome)
Done ("Gradle {0}" -f $GradleBat)

# ---------- 1/2. Web 构建 ----------
if (-not $SkipWebBuild) {
    Push-Location $ProjectRoot
    try {
        Step "类型检查（全量）"
        Invoke-Native 'vue-tsc' { & npx vue-tsc -b --force 2>&1 | Out-Host }
        Done '无类型错误'

        Step "构建 Web 资源"
        if ($ApiBase) { $env:VITE_API_BASE_URL = $ApiBase } else { Remove-Item Env:VITE_API_BASE_URL -ErrorAction SilentlyContinue }
        Invoke-Native 'vite build' { & npx vite build 2>&1 | Out-Host }
        Done 'dist 产出完成'

        Step "同步资源到 Android 工程"
        # 明文 http 网关会被 WebView 当混合内容拦截，构建期临时放行，结束后在 finally 里还原
        $needPatch = $ApiBase -match '^http://'
        $bak = "$CfgFile.deploybak"
        try {
            if ($needPatch) {
                Copy-Item $CfgFile $bak -Force
                (Get-Content $CfgFile) -replace 'allowMixedContent:\s*false', 'allowMixedContent: true' |
                    Set-Content $CfgFile -Encoding UTF8
            }
            Invoke-Native 'cap sync' { & npx cap sync android 2>&1 | Out-Host }
            Done 'capacitor sync 完成'
        }
        finally {
            if ($needPatch -and (Test-Path $bak)) {
                Copy-Item $bak $CfgFile -Force
                Remove-Item $bak -Force
                Write-Host "      已还原 capacitor.config.ts（allowMixedContent=false）" -ForegroundColor DarkGray
            }
        }
    }
    finally {
        Pop-Location
    }
}
else {
    Step "跳过 Web 构建（-SkipWebBuild）"
}

# ---------- 3. 出包 ----------
Step "Gradle 打包 debug APK"
Push-Location $AndroidDir
try {
    Invoke-Native 'gradle assembleDebug' { & $GradleBat assembleDebug --console=plain 2>&1 | Out-Host }
}
finally {
    Pop-Location
}
if (-not (Test-Path $ApkPath)) { Die "未找到产物 $ApkPath" }
$apkSize = [math]::Round((Get-Item $ApkPath).Length / 1MB, 2)
Done ("app-debug.apk {0} MB" -f $apkSize)

# ---------- 4. 找设备 / 拉起模拟器 ----------
Step "准备运行设备"
function Get-OnlineDevice {
    param([string]$Preferred)
    $lines = & $Adb devices | Select-Object -Skip 1
    $online = @()
    foreach ($l in $lines) {
        if ($l -match '^(\S+)\s+device$') { $online += $Matches[1] }
    }
    if ($Preferred) { return ($online | Where-Object { $_ -eq $Preferred } | Select-Object -First 1) }
    return ($online | Select-Object -First 1)
}

$target = Get-OnlineDevice -Preferred $Device
if (-not $target) {
    Write-Host "      没有在线设备，启动模拟器 $AvdName ..." -ForegroundColor Yellow
    Start-Process -FilePath $Emulator -ArgumentList @('-avd', $AvdName, '-gpu', 'host', '-netdelay', 'none', '-netspeed', 'full') | Out-Null
    $deadline = (Get-Date).AddMinutes(4)
    while ((Get-Date) -lt $deadline) {
        Start-Sleep -Seconds 4
        $target = Get-OnlineDevice
        if ($target) { break }
    }
    if (-not $target) { Die "模拟器 4 分钟内未就绪，手动确认 $AvdName 是否能启动" }
}
Done ("设备 {0}" -f $target)

# 等系统真正 boot 完，否则 install 会偶发失败
$bootDeadline = (Get-Date).AddMinutes(3)
while ((Get-Date) -lt $bootDeadline) {
    $booted = (& $Adb -s $target shell getprop sys.boot_completed 2>$null) -join ''
    if ($booted.Trim() -eq '1') { break }
    Start-Sleep -Seconds 3
}

# ---------- 5. 安装 ----------
Step "安装到设备"
Invoke-Native 'adb install' { & $Adb -s $target install -r $ApkPath 2>&1 | Out-Host }
if ((& $Adb -s $target shell pm list packages $AppId) -notmatch [regex]::Escape($AppId)) {
    Die "安装后未查到包 $AppId"
}
$ver = (& $Adb -s $target shell "dumpsys package $AppId | grep versionName") -join ''
Done ("已安装 {0}" -f $ver.Trim())

# ---------- 6. 启动 ----------
if (-not $NoLaunch) {
    Step "启动应用"
    & $Adb -s $target logcat -c | Out-Null
    Invoke-Native 'am start' { & $Adb -s $target shell am start -n $LaunchActivity 2>&1 | Out-Host }
    # 冷启动的模拟器首帧要等 WebView 画完，直接截会拿到纯白闪屏，
    # 所以先等系统日志里出现 Displayed，再多给 3 秒让首屏数据和图片落地
    $paintDeadline = (Get-Date).AddSeconds(40)
    while ((Get-Date) -lt $paintDeadline) {
        $hit = (& $Adb -s $target logcat -d 2>$null) | Select-String -SimpleMatch "Displayed $AppId" | Select-Object -First 1
        if ($hit) { break }
        Start-Sleep -Seconds 2
    }
    Start-Sleep -Seconds 3
    # 顺手截一张启动后的屏，出问题先看这张图，省得再开 adb
    $shotDir = Join-Path $ProjectRoot 'build-output'
    New-Item -ItemType Directory -Force -Path $shotDir | Out-Null
    & $Adb -s $target exec-out screencap -p > (Join-Path $shotDir 'last-launch.png') 2>$null
    # 安装后会走一次包替换，Activity 可能被重建；锁屏状态下 top 也会短暂不匹配，
    # 所以先点亮屏幕再轮询确认，避免把正常情况误报成崩溃
    & $Adb -s $target shell "input keyevent KEYCODE_WAKEUP" | Out-Null
    $top = ''
    $checkDeadline = (Get-Date).AddSeconds(20)
    while ((Get-Date) -lt $checkDeadline) {
        $top = (& $Adb -s $target shell "dumpsys activity activities | grep topResumedActivity") -join ''
        if ($top -match [regex]::Escape($AppId)) { break }
        Start-Sleep -Seconds 2
    }
    if ($top -notmatch [regex]::Escape($AppId)) {
        $alive = (& $Adb -s $target shell "pidof $AppId") -join ''
        if ($alive.Trim()) {
            Write-Host "      提示：进程还活着（pid $($alive.Trim())）但不在前台，可能是锁屏或退到后台" -ForegroundColor Yellow
        }
        else {
            Write-Host "      警告：进程不存在，可能已崩溃。近期日志：" -ForegroundColor Yellow
            & $Adb -s $target logcat -d -t 120 | Select-String -Pattern 'FATAL|AndroidRuntime|Capacitor/Console' | ForEach-Object { $_.Line }
        }
    }
    else {
        Done '已在前台运行'
    }
}

# ---------- 7. 归档产物 ----------
Step "归档产物"
$stamp   = Get-Date -Format 'yyyyMMdd-HHmmss'
$outDir  = Join-Path $ProjectRoot (Join-Path 'build-output' $stamp)
New-Item -ItemType Directory -Force -Path $outDir | Out-Null
$outApk = Join-Path $outDir ("TcTalk-debug-{0}.apk" -f $stamp)
Copy-Item $ApkPath $outApk -Force
Done $outApk

$elapsed = [math]::Round(((Get-Date) - $script:StartTime).TotalSeconds, 1)
Write-Host ""
Write-Host ("全部完成，用时 {0}s" -f $elapsed) -ForegroundColor Green
Write-Host ("  设备 {0} / 包体 {1} MB / 接口 {2}" -f $target, $apkSize, $(if ($ApiBase) { $ApiBase } else { '默认' }))
