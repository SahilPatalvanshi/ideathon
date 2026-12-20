# Compares Ollama models on the same test file (gold tags) and prints accuracy per language.
# Usage (run from finetune\model-test):
#   powershell -ExecutionPolicy Bypass -File .\compare-models.ps1
#   powershell -ExecutionPolicy Bypass -File .\compare-models.ps1 -Models shop-tags,shop-tags-v2
# Metrics: F1 = overlap of the model's tags with the gold tags (0-100%),
#          hit = the most important (first) gold word is in the answer (%).
# Keep this file ASCII-only (Windows PowerShell 5.1 reads scripts as ANSI).
param([string[]]$Models = @("shop-tags", "shop-tags-v2"),
      [string]$TestFile = "",
      [string]$PromptFile = "prompt-ft.txt",
      [string]$OutFile = "results-compare.json")

$ErrorActionPreference = "Stop"
$here  = Split-Path -Parent $MyInvocation.MyCommand.Path
$root  = Split-Path -Parent $here
$utf8  = New-Object System.Text.UTF8Encoding($false)
if (-not $TestFile) { $TestFile = Join-Path $root "out-final\test.jsonl" }
$keys   = @("en", "hi", "hinglish", "gu", "gujlish")
$prompt = [IO.File]::ReadAllText((Join-Path $here $PromptFile), $utf8)
$hiRx   = '^[\s\-' + [char]0x0900 + '-' + [char]0x097F + ']+$'
$guRx   = '^[\s\-' + [char]0x0A80 + '-' + [char]0x0AFF + ']+$'

function Get-F1($pred, $gold) {
    $p = @{}; foreach ($x in @($pred)) { if ($x) { $p[([string]$x).Trim().ToLower()] = 1 } }
    $g = @{}; foreach ($x in @($gold)) { $g[([string]$x).Trim().ToLower()] = 1 }
    if ($p.Count -eq 0 -or $g.Count -eq 0) { return 0.0 }
    $hit = 0; foreach ($k in $p.Keys) { if ($g.ContainsKey($k)) { $hit++ } }
    if ($hit -eq 0) { return 0.0 }
    $prec = $hit / $p.Count; $rec = $hit / $g.Count
    return 2 * $prec * $rec / ($prec + $rec)
}

# Test set
$tests = @([IO.File]::ReadAllLines($TestFile, $utf8) | Where-Object { $_.Trim() } | ForEach-Object { $_ | ConvertFrom-Json })
Write-Host ("Test file: " + $TestFile + " (" + $tests.Count + " products)")

# Fairness check: test products that also appear in a training file (should be 0)
foreach ($trainPath in @((Join-Path $root "out-final\train.jsonl"), (Join-Path $root "out-v3\train.jsonl"))) {
    if (-not (Test-Path $trainPath)) { continue }
    $seenUsers = @{}
    foreach ($line in [IO.File]::ReadAllLines($trainPath, $utf8)) {
        if ($line.Trim()) { $seenUsers[(($line | ConvertFrom-Json).messages[1].content)] = 1 }
    }
    $leak = @($tests | Where-Object { $seenUsers.ContainsKey($_.messages[1].content) }).Count
    Write-Host ("  products also in " + (Split-Path -Leaf (Split-Path -Parent $trainPath)) + "\train.jsonl: " + $leak)
}

$rows = New-Object System.Collections.Generic.List[object]
foreach ($model in $Models) {
    Write-Host ("=== " + $model + " ===")
    foreach ($ex in $tests) {
        $user = $ex.messages[1].content
        $name = (($user -split "`n")[0] -replace '^Product:\s*', '').Trim()
        $cat  = (($user -split "`n")[1] -replace '^Category:\s*', '').Trim()
        $gold = $ex.messages[2].content | ConvertFrom-Json
        $text = $prompt.Replace("{{NAME}}", $name).Replace("{{CATEGORY}}", $cat)
        $body = @{ model = $model; prompt = $text; stream = $false; format = "json"; keep_alive = "10m";
                   options = @{ temperature = 0; num_predict = 400; num_ctx = 2048 } } | ConvertTo-Json -Depth 4
        $sw = [Diagnostics.Stopwatch]::StartNew()
        $raw = ""; $pred = $null
        try {
            $r = Invoke-RestMethod -Uri "http://localhost:11434/api/generate" -Method Post -ContentType "application/json; charset=utf-8" -Body $utf8.GetBytes($body) -TimeoutSec 300
            $raw = $r.response
            $pred = $raw | ConvertFrom-Json
        } catch { }
        $sec = [math]::Round($sw.Elapsed.TotalSeconds, 1)
        $row = [ordered]@{ model = $model; id = $ex.id; name = $name; seconds = $sec; valid = ($null -ne $pred); raw = $raw }
        $wrong = 0
        foreach ($k in $keys) {
            $pv = @(); if ($pred) { $pv = @($pred.$k) }
            $row[$k + "_f1"] = [math]::Round((Get-F1 $pv $gold.$k), 3)
            $main = ([string](@($gold.$k)[0])).Trim().ToLower()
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
    }
    Write-Host ("  done: " + @($rows | Where-Object { $_.model -eq $model }).Count + " products")
    [IO.File]::WriteAllText((Join-Path $here $OutFile), (ConvertTo-Json $rows.ToArray() -Depth 4), $utf8)
}

# Summary table
$summary = foreach ($model in $Models) {
    $rs = @($rows | Where-Object { $_.model -eq $model }); $n = $rs.Count
    $o = [ordered]@{ model = $model; valid_json = ("" + @($rs | Where-Object { $_.valid }).Count + "/" + $n) }
    $sum = 0.0
    foreach ($k in $keys) {
        $f = [math]::Round((($rs | Measure-Object -Property ($k + "_f1") -Average).Average) * 100, 1)
        $sum += $f
        $o[$k + " F1%"]  = $f
        $o[$k + " hit%"] = [math]::Round(100 * @($rs | Where-Object { $_.($k + "_main") }).Count / $n, 1)
    }
    $o["OVERALL F1%"]        = [math]::Round($sum / $keys.Count, 1)
    $o["wrong-script words"] = ($rs | Measure-Object -Property wrong_script_words -Sum).Sum
    $o["avg sec"]            = [math]::Round(($rs | Measure-Object -Property seconds -Average).Average, 1)
    [pscustomobject]$o
}
Write-Host ""
Write-Host "=== RESULT ==="
$summary | Format-List

if ($Models.Count -ge 2) {
    $first = $summary[0]; $last = $summary[-1]
    Write-Host ("Change from " + $first.model + " to " + $last.model + ":")
    foreach ($k in $keys) {
        $d = [math]::Round($last.($k + " F1%") - $first.($k + " F1%"), 1)
        Write-Host ("  " + $k.PadRight(9) + " F1: " + $d.ToString("+0.0;-0.0;0.0") + " points")
    }
    $d = [math]::Round($last."OVERALL F1%" - $first."OVERALL F1%", 1)
    Write-Host ("  OVERALL F1: " + $d.ToString("+0.0;-0.0;0.0") + " points")
}
Write-Host ("Details saved: " + (Join-Path $here $OutFile))
