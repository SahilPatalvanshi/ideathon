# Scores models against the gold tags of a test file (default: product types the model never trained on).
# Compares: gemma3:4b + prompt-v2 (best setup without fine-tuning) vs shop-tags (fine-tuned) + prompt-ft.
# Usage: powershell -ExecutionPolicy Bypass -File score-unseen.ps1 [-PerType 2] [-TestFile ...]
# Keep this file ASCII-only (Windows PowerShell 5.1 reads scripts as ANSI).
param([int]$PerType = 2,
      [string]$TestFile = (Join-Path (Split-Path -Parent $PSScriptRoot) "out\test-unseen.jsonl"),
      [string]$OutFile = (Join-Path $PSScriptRoot "results-unseen.json"))

$ErrorActionPreference = "Stop"
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$utf8 = New-Object System.Text.UTF8Encoding($false)
$keys = @("en", "hi", "hinglish", "gu", "gujlish")
$hiRx = '^[\s\-' + [char]0x0900 + '-' + [char]0x097F + ']+$'
$guRx = '^[\s\-' + [char]0x0A80 + '-' + [char]0x0AFF + ']+$'

$configs = @(
    @{ label = "gemma3:4b + prompt-v2 (no fine-tune)"; model = "gemma3:4b"; prompt = [IO.File]::ReadAllText((Join-Path $here "prompt-v2.txt"), $utf8) },
    @{ label = "shop-tags (fine-tuned)";               model = "shop-tags"; prompt = [IO.File]::ReadAllText((Join-Path $here "prompt-ft.txt"), $utf8) }
)

# Pick PerType examples of each product type
$all = @([IO.File]::ReadAllLines($TestFile, $utf8) | ForEach-Object { $_ | ConvertFrom-Json })
$picked = @($all | Group-Object { $_.id -replace '-\d+.*$', '' } | ForEach-Object { $_.Group | Select-Object -First $PerType })
Write-Host ("Products: " + $picked.Count)

function Get-F1($pred, $gold) {
    $p = @{}; foreach ($x in @($pred)) { if ($x) { $p[([string]$x).Trim().ToLower()] = 1 } }
    $g = @{}; foreach ($x in @($gold)) { $g[([string]$x).Trim().ToLower()] = 1 }
    if ($p.Count -eq 0 -or $g.Count -eq 0) { return 0.0 }
    $hit = 0; foreach ($k in $p.Keys) { if ($g.ContainsKey($k)) { $hit++ } }
    if ($hit -eq 0) { return 0.0 }
    $prec = $hit / $p.Count; $rec = $hit / $g.Count
    return 2 * $prec * $rec / ($prec + $rec)
}

$rows = New-Object System.Collections.Generic.List[object]
foreach ($cfg in $configs) {
    Write-Host ("=== " + $cfg.label + " ===")
    foreach ($ex in $picked) {
        $user = $ex.messages[1].content
        $name = ($user -split "`n")[0] -replace '^Product:\s*', ''
        $cat  = ($user -split "`n")[1] -replace '^Category:\s*', ''
        $gold = $ex.messages[2].content | ConvertFrom-Json
        $text = $cfg.prompt.Replace("{{NAME}}", $name).Replace("{{CATEGORY}}", $cat)
        $body = @{ model = $cfg.model; prompt = $text; stream = $false; format = "json"; keep_alive = "10m";
                   options = @{ temperature = 0; num_predict = 400; num_ctx = 2048 } } | ConvertTo-Json -Depth 4
        $sw = [Diagnostics.Stopwatch]::StartNew()
        $raw = ""; $pred = $null
        try {
            $r = Invoke-RestMethod -Uri "http://localhost:11434/api/generate" -Method Post -ContentType "application/json; charset=utf-8" -Body $utf8.GetBytes($body) -TimeoutSec 300
            $raw = $r.response
            $pred = $raw | ConvertFrom-Json
        } catch { }
        $sec = [math]::Round($sw.Elapsed.TotalSeconds, 1)
        $row = [ordered]@{ config = $cfg.label; id = $ex.id; name = $name; seconds = $sec; valid = ($null -ne $pred); raw = $raw }
        $wrong = 0
        foreach ($k in $keys) {
            $pv = @(); if ($pred) { $pv = @($pred.$k) }
            $row[$k + "_f1"] = [math]::Round((Get-F1 $pv $gold.$k), 3)
            $main = ([string](@($gold.$k)[0])).ToLower()
            $row[$k + "_main"] = [bool](@($pv | ForEach-Object { ([string]$_).Trim().ToLower() }) -contains $main)
            foreach ($w in $pv) {
                $s = [string]$w
                if ($k -eq "hi" -and $s -notmatch $hiRx) { $wrong++ }
                elseif ($k -eq "gu" -and $s -notmatch $guRx) { $wrong++ }
                elseif ($k -in @("en", "hinglish", "gujlish") -and $s -notmatch '^[\x20-\x7E]+$') { $wrong++ }
            }
        }
        $row["wrong_script_words"] = $wrong
        $rows.Add([pscustomobject]$row)
        Write-Host ("{0,-28} {1,5}s  hi={2} gu={3} hinglish={4} gujlish={5}" -f $ex.id, $sec, $row["hi_main"], $row["gu_main"], $row["hinglish_main"], $row["gujlish_main"])
        [IO.File]::WriteAllText($OutFile, (ConvertTo-Json $rows.ToArray() -Depth 4), $utf8)
    }
}

Write-Host ""
Write-Host "=== Summary (F1 = overlap with the correct tags, 0-1; main = most important word found) ==="
foreach ($cfg in $configs) {
    $rs = @($rows | Where-Object { $_.config -eq $cfg.label }); $n = $rs.Count
    $line = $cfg.label + " | valid JSON " + @($rs | Where-Object { $_.valid }).Count + "/$n"
    foreach ($k in $keys) {
        $f = [math]::Round((($rs | Measure-Object -Property ($k + "_f1") -Average).Average), 2)
        $m = @($rs | Where-Object { $_.($k + "_main") }).Count
        $line += " | $k F1 $f main $m/$n"
    }
    $line += " | wrong-script words " + ($rs | Measure-Object -Property wrong_script_words -Sum).Sum
    $line += " | avg " + [math]::Round((($rs | Measure-Object -Property seconds -Average).Average), 1) + "s"
    Write-Host $line
}
