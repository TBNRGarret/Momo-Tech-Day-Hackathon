<#
.SYNOPSIS
  Runs the Nova model benchmark on the EC2 host (IAM role) and downloads the raw results.

.EXAMPLE
  ./evaluation/run-remote.ps1 -KeyPath .\hackathon-092.pem -BenchArgs "--limit 2 --out evaluation/results/pilot_raw.jsonl --overwrite"
  ./evaluation/run-remote.ps1 -KeyPath .\hackathon-092.pem -BenchArgs "--overwrite"
  node evaluation/runner/score.mjs

.NOTES
  Uploads only src/, evaluation/runner and evaluation/datasets. Uses the image already deployed
  on the host; does not restart or reconfigure the running app.
#>
param(
  [Parameter(Mandatory = $true)] [string] $KeyPath,
  [string] $HostName = "54.210.18.44",
  [string] $User = "ubuntu",
  [string] $BenchArgs = "--overwrite",
  [string] $ResultFile = "evaluation/results/raw_results.jsonl",
  # Extra source trees for --configs, e.g. work/p0/src (a snapshot of the production prompts)
  [string[]] $ExtraPaths = @(),
  # Runner script, e.g. evaluation/runner/run-escalation.mjs (guarded-escalation regression set)
  [ValidatePattern('^evaluation/runner/[a-z0-9-]+\.mjs$')] [string] $Script = "evaluation/runner/run.mjs"
)
$ErrorActionPreference = "Stop"
$root = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$ssh = @("-i", $KeyPath, "-o", "BatchMode=yes", "-o", "ConnectTimeout=15")
$target = "$User@$HostName"
$bundle = Join-Path $env:TEMP "cs-bench.tgz"
tar -czf $bundle -C $root src evaluation/runner evaluation/datasets @ExtraPaths
scp @ssh $bundle "${target}:~/cs-bench.tgz"
Remove-Item $bundle
$m = [regex]::Match($BenchArgs, '--out\s+(\S+)')
if ($m.Success) { $ResultFile = $m.Groups[1].Value }
$ErrorActionPreference = "Continue"
Get-Content -Raw (Join-Path $root "evaluation/remote-bench.sh") | ssh @ssh $target "tr -d '\r' > /tmp/remote-bench.sh; BENCH_SCRIPT='$Script' BENCH_ARGS='$BenchArgs' bash /tmp/remote-bench.sh"
$code = $LASTEXITCODE
$ErrorActionPreference = "Stop"
New-Item -ItemType Directory -Force (Join-Path $root (Split-Path $ResultFile)) | Out-Null
scp @ssh "${target}:~/cs-bench/$ResultFile" (Join-Path $root $ResultFile)
if ($code -ne 0) { throw "benchmark exited with $code (partial results downloaded)" }
Write-Host "Downloaded $ResultFile"
