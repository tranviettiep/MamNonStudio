param(
  [switch]$SkipBuild
)

$ErrorActionPreference = "Stop"
$rootDir = Split-Path -Parent $PSScriptRoot

Push-Location $rootDir
try {
  if ($SkipBuild) {
    node scripts/build-plugin.mjs --skip-build --package=release
  } else {
    npm.cmd --workspace=@mamnonstudio/mcp-sidepane run build
    if ($LASTEXITCODE -ne 0) { throw "Build mcp-sidepane failed" }
    node scripts/build-plugin.mjs --package=release
  }
  if ($LASTEXITCODE -ne 0) { throw "Package plugin failed" }
} finally {
  Pop-Location
}
