# Tests Ollama models on product -> 5-language search tags.
# Usage: powershell -ExecutionPolicy Bypass -File run-test.ps1 [-Models gemma3:4b,qwen3:4b]
#        Options: -PromptFile prompt-v2.txt -OutFile results-v2.json -WordList wordlist.json
param([string[]]$Models = @("gemma3:4b", "qwen3:4b", "llama3.2:3b"),
      [string]$PromptFile = "prompt.txt",
      [string]$OutFile = "results.json",
      [string]$WordList = "",
      [string]$ProductsFile = "products.json")

$here     = Split-Path -Parent $MyInvocation.MyCommand.Path
$prompt   = Get-Content -Raw -Encoding UTF8 (Join-Path $here $PromptFile)
$words    = if ($WordList) { Get-Content -Raw -Encoding UTF8 (Join-Path $here $WordList) | ConvertFrom-Json } else { @() }

# Adds hand-made market words to the model's tags when the product name matches a group.
function Merge-WordList($tags, $name) {
    $merged = [ordered]@{}
    # Each key only keeps words written in its own script (drops mixed-script mistakes).
    $allowed = @{
        en       = '^[\x20-\x7E]+$'
        hinglish = '^[\x20-\x7E]+$'
        gujlish  = '^[\x20-\x7E]+$'
        hi       = '^[\s' + [char]0x0900 + '-' + [char]0x097F + ']+$'
        gu       = '^[\s' + [char]0x0A80 + '-' + [char]0x0AFF + ']+$'
    }
    foreach ($k in @("en", "hi", "hinglish", "gu", "gujlish")) {
        $list = New-Object System.Collections.ArrayList
        foreach ($w in @($tags.$k)) { if ($w -and ("$w" -match $allowed[$k]) -and -not $list.Contains("$w".ToLower())) { [void]$list.Add("$w".ToLower()) } }
        foreach ($g in $words) {
            if ($name -match $g.match) {
                foreach ($w in @($g.$k)) { if (-not $list.Contains("$w".ToLower())) { [void]$list.Add("$w".ToLower()) } }
            }
        }
        $merged[$k] = @($list)
    }
    return $merged
}
$prodPath = if ([IO.Path]::IsPathRooted($ProductsFile)) { $ProductsFile } else { Join-Path $here $ProductsFile }
$products = Get-Content -Raw -Encoding UTF8 $prodPath | ConvertFrom-Json
$utf8     = New-Object System.Text.UTF8Encoding($false)
$results  = @()

function Test-Script($list, $pattern) {
    if (-not $list -or $list.Count -eq 0) { return $false }
    foreach ($w in $list) { if ("$w" -notmatch $pattern) { return $false } }
    return $true
}

foreach ($model in $Models) {
    Write-Host "=== $model ==="
    foreach ($p in $products) {
        $text = $prompt.Replace("{{NAME}}", $p.name).Replace("{{CATEGORY}}", $p.category)
        $body = @{ model = $model; prompt = $text; stream = $false; format = "json"; keep_alive = "10m";
                   options = @{ temperature = 0; num_predict = 400; num_ctx = 2048 } }
        if ($model -like "qwen3*") { $body.think = $false }
        $bytes = $utf8.GetBytes(($body | ConvertTo-Json -Depth 5))
        $sw = [Diagnostics.Stopwatch]::StartNew()
        try {
            $r = Invoke-WebRequest -Uri "http://localhost:11434/api/generate" -Method Post -Body $bytes `
                 -ContentType "application/json; charset=utf-8" -UseBasicParsing -TimeoutSec 600
            $raw = $utf8.GetString($r.RawContentStream.ToArray())
            $resp = $raw | ConvertFrom-Json
            $out = $resp.response
            $err = $null
        } catch { $out = ""; $err = $_.Exception.Message; $resp = $null }
        $sw.Stop()

        $tags = $null; $valid = $false
        try { $tags = $out | ConvertFrom-Json; $valid = $true } catch {}
        $keysOk = $valid -and ($null -ne $tags.en) -and ($null -ne $tags.hi) -and ($null -ne $tags.hinglish) -and ($null -ne $tags.gu) -and ($null -ne $tags.gujlish)

        $res = [ordered]@{
            model        = $model
            product      = $p.id
            seconds      = [math]::Round($sw.Elapsed.TotalSeconds, 1)
            load_seconds = if ($resp) { [math]::Round($resp.load_duration / 1e9, 1) } else { $null }
            tokens_per_s = if ($resp -and $resp.eval_duration) { [math]::Round($resp.eval_count / ($resp.eval_duration / 1e9), 1) } else { $null }
            valid_json   = $valid
            all_5_keys   = $keysOk
            hi_devanagari = if ($keysOk) { Test-Script @($tags.hi) ("[" + [char]0x0900 + "-" + [char]0x097F + "]") } else { $false }
            gu_gujarati   = if ($keysOk) { Test-Script @($tags.gu) ("[" + [char]0x0A80 + "-" + [char]0x0AFF + "]") } else { $false }
            roman_ascii   = if ($keysOk) { (Test-Script @($tags.hinglish) '^[\x20-\x7E]+$') -and (Test-Script @($tags.gujlish) '^[\x20-\x7E]+$') } else { $false }
            hinglish_hit  = if ($keysOk) { ((@($tags.hinglish) -join " ") -match $p.hinglish) } else { $false }
            gujlish_hit   = if ($keysOk) { ((@($tags.gujlish) -join " ") -match $p.gujlish) } else { $false }
            output       = $out
            merged       = if ($keysOk -and $words.Count -gt 0) { Merge-WordList $tags $p.name } else { $null }
            error        = $err
        }
        $results += New-Object PSObject -Property $res
        [IO.File]::WriteAllText((Join-Path $here $OutFile), ($results | ConvertTo-Json -Depth 5), $utf8)
        Write-Host ("{0,-10} {1,6}s  json={2} keys={3} hi={4} gu={5}" -f $p.id, $res.seconds, $res.valid_json, $res.all_5_keys, $res.hi_devanagari, $res.gu_gujarati)
    }
    # free RAM before next model
    try { $u = $utf8.GetBytes((@{ model = $model; keep_alive = 0 } | ConvertTo-Json)); Invoke-WebRequest -Uri "http://localhost:11434/api/generate" -Method Post -Body $u -ContentType "application/json" -UseBasicParsing | Out-Null } catch {}
}

$outFile = Join-Path $here $OutFile
[IO.File]::WriteAllText($outFile, ($results | ConvertTo-Json -Depth 5), $utf8)
Write-Host "Saved $outFile"
