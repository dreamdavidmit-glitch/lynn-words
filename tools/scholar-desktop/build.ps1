# Windows PowerShell 5.1+; all generated files stay outside the checkout.
[CmdletBinding()]
param(
    [Parameter(Mandatory=$true)][string]$OutDir,
    [switch]$Isolated
)
$ErrorActionPreference = 'Stop'
$root = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..')).TrimEnd('\')
$out = [IO.Path]::GetFullPath($OutDir).TrimEnd('\')
if (($out + '\').StartsWith(($root + '\'), [StringComparison]::OrdinalIgnoreCase)) {
    throw 'Choose a local output directory outside the repository.'
}
if (-not [IO.Path]::IsPathRooted($OutDir) -or $out.StartsWith('\\')) {
    throw 'An absolute local path is required.'
}
$compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if (-not (Test-Path -LiteralPath $compiler)) {
    $compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework\v4.0.30319\csc.exe'
}
if (-not (Test-Path -LiteralPath $compiler)) { throw 'Install Windows .NET Framework 4.8.' }
$null = [IO.Directory]::CreateDirectory($out)
$exe = Join-Path $out 'CarePlanner.exe'
if (Test-Path -LiteralPath $exe) { throw 'Use a fresh output directory. Existing CarePlanner.exe retained.' }

$oldTemp = $env:TEMP
$oldTmp = $env:TMP
$iconFile = Join-Path $out ([Guid]::NewGuid().ToString('N') + '.ico')
try {
    $env:TEMP = $env:TMP = $out
    Add-Type -AssemblyName System.Drawing
    $image = New-Object System.Drawing.Bitmap 64,64
    $g = [Drawing.Graphics]::FromImage($image)
    $pen = New-Object Drawing.Pen ([Drawing.Color]::White),4
    $pen.LineJoin = [Drawing.Drawing2D.LineJoin]::Round
    $brush = New-Object Drawing.SolidBrush ([Drawing.Color]::FromArgb(103,74,164))
    try {
        $g.SmoothingMode = [Drawing.Drawing2D.SmoothingMode]::AntiAlias
        $g.FillEllipse($brush,1,1,62,62)
        $g.DrawLines($pen,[Drawing.Point[]]@(
            [Drawing.Point]::new(15,20),[Drawing.Point]::new(32,26),[Drawing.Point]::new(49,20),
            [Drawing.Point]::new(49,42),[Drawing.Point]::new(32,48),[Drawing.Point]::new(15,42),[Drawing.Point]::new(15,20)))
        $g.DrawLine($pen,32,26,32,48)
        $icon = [Drawing.Icon]::FromHandle($image.GetHicon())
        $stream = [IO.File]::Open($iconFile, [IO.FileMode]::CreateNew)
        try { $icon.Save($stream) } finally { $stream.Dispose(); $icon.Dispose() }
    } finally { $brush.Dispose(); $pen.Dispose(); $g.Dispose(); $image.Dispose() }

    $options = @('/nologo','/noconfig','/target:winexe','/platform:anycpu','/langversion:5',
        '/codepage:65001','/utf8output','/optimize+','/debug-','/warnaserror+',
        '/r:System.dll','/r:System.Core.dll','/r:System.Windows.Forms.dll','/r:System.Drawing.dll',
        '/r:System.Security.dll','/r:System.Web.Extensions.dll',"/win32icon:$iconFile","/out:$exe")
    if ($Isolated) { $options += '/define:ISOLATED' }
    $files = 'Program.cs','Planner.cs','Suggestions.cs','Mcp.cs','Window.cs','Editor.cs' | ForEach-Object {
        (Get-Item -LiteralPath (Join-Path $PSScriptRoot $_)).FullName
    }
    & $compiler @options @files
    if ($LASTEXITCODE -ne 0 -or -not (Test-Path -LiteralPath $exe)) { throw "csc exited $LASTEXITCODE" }
    if ((Get-Item -LiteralPath $exe).Length -eq 0) { throw 'Empty executable' }
    [PSCustomObject]@{ Path=$exe; Isolated=$Isolated.IsPresent; SHA256=(Get-FileHash -LiteralPath $exe -Algorithm SHA256).Hash }
} finally {
    $env:TEMP = $oldTemp
    $env:TMP = $oldTmp
    if (Test-Path -LiteralPath $iconFile) { Remove-Item -LiteralPath $iconFile }
}
