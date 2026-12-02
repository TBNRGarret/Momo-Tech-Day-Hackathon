<#
.SYNOPSIS
  Uploads the current source to the EC2 host, builds the image there and runs
  remote-deploy.sh (health gate + automatic rollback).

.EXAMPLE
  ./deploy/scripts/deploy.ps1 -KeyPath .\hackathon-092.pem

.NOTES
  The key stays on this machine. Only the allow-listed source paths are uploaded.
  deploy/.env on the host is created once from deploy/.env.example and never overwritten.
#>
param(
  [Parameter(Mandatory = $true)] [string] $KeyPath,
  [string] $HostName = "54.210.18.44",
  [string] $User = "ubuntu",
  [string] $DemoDomain = "54-210-18-44.sslip.io"
)
$ErrorActionPreference = "Stop"
$root = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
if (-not (Test-Path $KeyPath)) { throw "Key file not found: $KeyPath" }

$sha = (git -C $root rev-parse --short HEAD).Trim()
$dirty = if (git -C $root status --porcelain) { "-wip" + (Get-Date -Format "MMddHHmm") } else { "" }
$tag = "$sha$dirty"
$sshOpts = @("-i", $KeyPath, "-o", "StrictHostKeyChecking=accept-new", "-o", "ConnectTimeout=15")
$target = "$User@$HostName"
Write-Host "Release tag: $tag"

# Allow-list, so local secrets (.env.local, deploy/.env, *.pem) are never uploaded.
$bundle = Join-Path $env:TEMP "cs-src.tgz"
$paths = @("package.json", "package-lock.json", "tsconfig.json", "next-env.d.ts", "next.config.js",
  "tailwind.config.ts", "postcss.config.js", ".dockerignore", "src", "public",
  "deploy/Dockerfile", "deploy/compose.yaml", "deploy/Caddyfile", "deploy/.env.example", "deploy/scripts")
tar -czf $bundle -C $root @paths
if ($LASTEXITCODE -ne 0) { throw "tar failed" }
scp @sshOpts $bundle "${target}:~/cs-src.tgz"
if ($LASTEXITCODE -ne 0) { throw "upload failed" }
Remove-Item $bundle

# Replace src/ and public/ wholesale so deleted files do not linger; deploy/.env is untouched.
$remote = "set -e; mkdir -p ~/cognitive-shield; cd ~/cognitive-shield; rm -rf src public deploy/scripts; " +
  "tar -xzf ~/cs-src.tgz -C ~/cognitive-shield; rm ~/cs-src.tgz; sed -i 's/\r$//' deploy/scripts/*.sh; " +
  "DEMO_DOMAIN='$DemoDomain' bash deploy/scripts/remote-deploy.sh '$tag' 2>&1 | tee ~/cognitive-shield/last-deploy.log; exit `${PIPESTATUS[0]}"
# docker writes progress to stderr; do not let PowerShell treat that as a terminating error.
$ErrorActionPreference = "Continue"
ssh @sshOpts $target $remote
if ($LASTEXITCODE -ne 0) { throw "remote deploy failed (see output above; auto-rollback runs when a previous release exists)" }
Write-Host "Deployed $tag. Public URL: https://$DemoDomain/"
