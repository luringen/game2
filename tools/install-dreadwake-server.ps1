# Run as the Windows user who will host the world.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$folder = Join-Path $env:LOCALAPPDATA 'Dreadwake'
$exe = Join-Path $folder 'DreadwakeServer.exe'
$icon = Join-Path $folder 'server.ico'
$source = Join-Path $PSScriptRoot 'DreadwakeServer.cs'
$link = Join-Path ([Environment]::GetFolderPath('Desktop')) 'Dreadwake Server.lnk'
$python = (Get-Command python.exe -CommandType Application | Select-Object -First 1).Source
$cloud = (Get-Command cloudflared.exe -CommandType Application | Select-Object -First 1).Source
$compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$shortcut = (New-Object -ComObject WScript.Shell).CreateShortcut($link)
if ((Test-Path -LiteralPath $link) -and $shortcut.TargetPath -ne $exe) {
    throw 'Another shortcut already uses this name.'
}
if (Get-Process DreadwakeServer -ErrorAction SilentlyContinue) { throw 'Close Dreadwake Server before updating.' }
New-Item -ItemType Directory -Force -Path $folder | Out-Null
& $compiler /nologo /target:winexe /codepage:65001 /optimize+ /r:System.Windows.Forms.dll /r:System.Drawing.dll /r:System.Security.dll /r:System.Web.Extensions.dll "/out:$exe" $source
if ($LASTEXITCODE) { throw 'Build failed' }
[IO.File]::WriteAllLines((Join-Path $folder 'launcher.ini'),[string[]]@($root,$python,$cloud))
$buildIcon = Start-Process -FilePath $exe -ArgumentList '--icon' -WindowStyle Hidden -Wait -PassThru
if ($buildIcon.ExitCode -ne 0 -or !(Test-Path -LiteralPath $icon)) { throw 'Icon creation failed' }
$shortcut.TargetPath = $exe
$shortcut.WorkingDirectory = $folder
$shortcut.IconLocation = "$icon,0"
$shortcut.Description = 'Dreadwake Server - dreadwake.cloud'
$shortcut.Save()
Write-Output $link
