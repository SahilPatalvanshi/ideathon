# Builds the fine-tuning dataset: product -> search tags in en, hi, hinglish, gu, gujlish.
# Hinglish / Gujlish spelling variants come from AI4Bharat Aksharantar (real human spellings)
# plus simple spelling-mistake rules. Some product names get typos so the model learns to
# handle messy input.
#
# Product names also appear in Hinglish, Gujlish, Hindi and Gujarati script (shopkeepers type
# them that way). A few product types are held out completely (test-unseen.jsonl) to check
# that the model works on products it never saw.
#
# Usage: powershell -ExecutionPolicy Bypass -File build-dataset.ps1 [-PerItem 10] [-TestCount 60] [-HoldoutItems 10] [-Seed 42]
# Keep this file ASCII-only (Windows PowerShell 5.1 reads scripts as ANSI).
param([int]$PerItem = 10, [int]$TestCount = 60, [int]$HoldoutItems = 10, [int]$Seed = 42,
      [double]$NoisyShare = 0.15, [double]$NativeNameShare = 0.35, [string]$OutName = "out", [int]$MinPerType = 8)
# Final model: -HoldoutItems 0 -OutName out-final (every product type goes into training)

$ErrorActionPreference = "Stop"
$root  = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$utf8  = New-Object System.Text.UTF8Encoding($false)
$utf8b = New-Object System.Text.UTF8Encoding($true)
$rng   = New-Object System.Random $Seed
$lex   = [IO.File]::ReadAllText((Join-Path $root "data\lexicon.json"), $utf8) | ConvertFrom-Json
# Extra product types from any data\lexicon-*.json file
$allItems = New-Object System.Collections.Generic.List[object]
foreach ($it in $lex.items) { $allItems.Add($it) }
foreach ($f in (Get-ChildItem (Join-Path $root "data") -Filter "lexicon-*.json" | Sort-Object Name)) {
    $extra = [IO.File]::ReadAllText($f.FullName, $utf8) | ConvertFrom-Json
    foreach ($it in $extra.items) { $allItems.Add($it) }
    # New categories (Food, Salon ...) can bring their own category words
    if ($extra.category_tags) {
        foreach ($p in $extra.category_tags.PSObject.Properties) {
            if (-not $lex.category_tags.PSObject.Properties[$p.Name]) { $lex.category_tags | Add-Member -NotePropertyName $p.Name -NotePropertyValue $p.Value }
        }
    }
}
$ids = @{}
foreach ($it in $allItems) { if ($ids.ContainsKey($it.id)) { throw "Duplicate item id: $($it.id)" }; $ids[$it.id] = $true }
$outDir = Join-Path $root $OutName
New-Item -ItemType Directory -Force $outDir | Out-Null

$SYSTEM = "You create search tags for products in a local shop app in Gujarat, India. " +
          "Return only a JSON object with keys en, hi, hinglish, gu, gujlish. " +
          "hi is Devanagari script, gu is Gujarati script. hinglish and gujlish are the same Hindi and Gujarati words " +
          "written in English letters, with common spelling variants. Use everyday market words."

# ---------- 1. Spelling variants from Aksharantar (cached) ----------
$cacheFile = Join-Path $root "data\aksharantar-variants.json"
$need = @{ hi = @{}; gu = @{} }
foreach ($it in $allItems) {
    foreach ($w in $it.hi) { foreach ($t in ($w -split '[\s-]+')) { if ($t) { $need.hi[$t] = $true } } }
    foreach ($w in $it.gu) { foreach ($t in ($w -split '[\s-]+')) { if ($t) { $need.gu[$t] = $true } } }
}
$needKey = "{0}-{1}" -f $need.hi.Count, $need.gu.Count
$variants = $null
if (Test-Path $cacheFile) {
    $variants = [IO.File]::ReadAllText($cacheFile, $utf8) | ConvertFrom-Json
    if ($variants._needKey -ne $needKey) { $variants = $null }   # lexicon changed: rebuild
}
if ($null -eq $variants) {
    $rx = New-Object System.Text.RegularExpressions.Regex('"native word": "([^"]+)", "english word": "([^"]+)"', 'Compiled')
    $variants = [ordered]@{ _needKey = $needKey }
    foreach ($pair in @(@{ lang = "hi"; file = "raw\aksharantar-hin\hin_train.json" }, @{ lang = "gu"; file = "raw\aksharantar-guj\guj_train.json" })) {
        $counts = @{}
        $sr = New-Object System.IO.StreamReader((Join-Path $root $pair.file), $utf8)
        while ($null -ne ($line = $sr.ReadLine())) {
            $m = $rx.Match($line)
            if (-not $m.Success) { continue }
            $native = $m.Groups[1].Value
            if (-not $need[$pair.lang].ContainsKey($native)) { continue }
            $roman = $m.Groups[2].Value.ToLower()
            if ($roman -notmatch '^[a-z]+$') { continue }
            if (-not $counts.ContainsKey($native)) { $counts[$native] = @{} }
            $counts[$native][$roman] = 1 + [int]$counts[$native][$roman]
        }
        $sr.Close()
        $langMap = [ordered]@{}
        foreach ($native in $counts.Keys) {
            $langMap[$native] = @($counts[$native].GetEnumerator() | Sort-Object Value -Descending | Select-Object -First 5 | ForEach-Object { $_.Key })
        }
        $variants[$pair.lang] = $langMap
        Write-Host ("Aksharantar {0}: found variants for {1} of {2} words" -f $pair.lang, $langMap.Count, $need[$pair.lang].Count)
    }
    [IO.File]::WriteAllText($cacheFile, ($variants | ConvertTo-Json -Depth 5), $utf8)
}

function Get-EditDistance([string]$a, [string]$b) {
    $d = New-Object 'int[,]' ($a.Length + 1), ($b.Length + 1)
    for ($i = 0; $i -le $a.Length; $i++) { $d[$i, 0] = $i }
    for ($j = 0; $j -le $b.Length; $j++) { $d[0, $j] = $j }
    for ($i = 1; $i -le $a.Length; $i++) {
        for ($j = 1; $j -le $b.Length; $j++) {
            $pi = $i - 1; $pj = $j - 1
            $cost = if ($a[$pi] -eq $b[$pj]) { 0 } else { 1 }
            $up = $d[$pi, $j] + 1; $left = $d[$i, $pj] + 1; $diag = $d[$pi, $pj] + $cost
            $d[$i, $j] = [math]::Min([math]::Min($up, $left), $diag)
        }
    }
    return $d[$a.Length, $b.Length]
}

# Aksharantar spellings, kept only when they look like the same word (drops English plurals,
# French-like spellings and far-off forms).
function Get-AkVariants([string]$lang, [string]$native, [string]$romanNoun) {
    $map = $variants.$lang
    if ($null -eq $map) { return @() }
    $v = $map.$native
    if ($null -eq $v) { return @() }
    return @($v | Where-Object {
        $_.Length -ge 3 -and $_ -notmatch 'q|ou|x' -and
        -not ($_.EndsWith("s") -and -not $romanNoun.EndsWith("s")) -and
        (Get-EditDistance $_ $romanNoun) -le $(if ($romanNoun.Length -le 4) { 1 } else { 2 })
    })
}

# ---------- 2. Spelling-mistake rules for English-letter words ----------
$rules = @(
    @('oo', 'u'), @('ee', 'i'), @('aa', 'a'), @('([bcdfgjklmnprstvz])\1', '$1'),
    @('ph', 'f'), @('w', 'v'), @('v', 'w'), @('z', 'j'), @('j', 'z'), @('sh', 's'),
    @('chh', 'ch'), @('kh', 'k'), @('dh', 'd'), @('th', 't'), @('u(?![aeiou])', 'oo'),
    @('i$', 'ee'), @('e$', 'ey'), @('a$', 'aa'), @('([aeiou])([bcdfgklmnprst])([aeiou])', '$1$2$2$3')
)
function Get-RuleVariants([string]$word, [int]$max) {
    $out = New-Object System.Collections.Generic.List[string]
    if ($word.Length -lt 3 -or $word -notmatch '^[a-z ]+$') { return $out }
    $start = $rng.Next($rules.Count)
    for ($i = 0; $i -lt $rules.Count -and $out.Count -lt $max; $i++) {
        $r = $rules[($start + $i) % $rules.Count]
        $v = [regex]::Replace($word, $r[0], $r[1])
        if ($v -ne $word -and -not $out.Contains($v)) { $out.Add($v) }
    }
    return $out
}

# Typo in an English product name (missing letter, swapped letters, doubled letter).
function Add-Typo([string]$name) {
    $words = $name -split ' '
    $idx = @(0..($words.Count - 1) | Where-Object { $words[$_] -match '^[A-Za-z]{4,}$' })
    if ($idx.Count -eq 0) { return $name }
    $i = $idx[$rng.Next($idx.Count)]; $w = $words[$i]
    switch ($rng.Next(3)) {
        0 { $p = $rng.Next(1, $w.Length); $w = $w.Remove($p, 1) }
        1 { $p = $rng.Next(1, $w.Length - 1); $c = $w.ToCharArray(); $t = $c[$p]; $c[$p] = $c[$p + 1]; $c[$p + 1] = $t; $w = -join $c }
        2 { $p = $rng.Next(1, $w.Length); $w = $w.Insert($p, $w[$p - 1]) }
    }
    $words[$i] = $w
    return ($words -join ' ')
}

# ---------- 3. Grammar helpers ----------
function Get-Form($mod, [string]$lang, [string]$g) {
    $v = $mod.$lang
    $base = if ($v -is [string]) { $v } else { $v.$g }
    $post = if ($lang -in @("hi", "hinglish")) { $mod.post_hi } else { $mod.post_gu }
    if ($post) { $base = $base + $lex.suffixes.$lang.$g }
    return $base
}

function New-TagList { return New-Object System.Collections.Generic.List[string] }
function Add-Tag($list, [string]$tag, [int]$cap) {
    if (-not $tag) { return }
    $t = $tag.Trim().ToLower()
    if ($list.Count -lt $cap -and -not $list.Contains($t)) { $list.Add($t) }
}

$colorsById = @{}; foreach ($c in $lex.colors) { $colorsById[$c.id] = $c }
$matsById   = @{}; foreach ($m in $lex.materials) { $matsById[$m.id] = $m }
$peopleById = @{}; foreach ($p in $lex.people) { $peopleById[$p.id] = $p }

function Build-Tags($item, $color, $mat, $person) {
    $caps = @{ en = 7; hi = 7; hinglish = 9; gu = 7; gujlish = 9 }
    $tags = [ordered]@{}
    foreach ($lang in @("en", "hi", "hinglish", "gu", "gujlish")) {
        $list = New-TagList
        $noun = ($item.$lang)[0]
        $g = if ($lang -in @("hi", "hinglish")) { $item.hi_g } else { $item.gu_g }
        Add-Tag $list $noun $caps[$lang]
        foreach ($mod in @($color, $mat, $person)) {
            if ($null -eq $mod) { continue }
            $form = if ($lang -eq "en") { $mod.en } else { Get-Form $mod $lang $g }
            Add-Tag $list ($form + " " + $noun) $caps[$lang]
        }
        foreach ($w in $item.$lang) { Add-Tag $list $w $caps[$lang] }
        $tags[$lang] = $list
    }
    # Spelling variants: Aksharantar first (real spellings), then rules.
    foreach ($pair in @(@("hinglish", "hi"), @("gujlish", "gu"))) {
        $roman = $pair[0]; $native = $pair[1]
        $added = 0
        $nativeNoun = ($item.$native)[0]
        if ($nativeNoun -notmatch '\s') {
            foreach ($v in (Get-AkVariants $native $nativeNoun ($item.$roman)[0])) {
                if ($added -ge 2) { break }
                if (-not $tags[$roman].Contains($v)) { Add-Tag $tags[$roman] $v $caps[$roman]; $added++ }
            }
        }
        if ($added -lt 2) {
            $romanNoun = ($item.$roman)[0]
            foreach ($v in (Get-RuleVariants $romanNoun (2 - $added))) { Add-Tag $tags[$roman] $v $caps[$roman] }
        }
    }
    # Category word last (kapde / kapda, bartan / vasan, kirana / kariyanu ...)
    $ct = $lex.category_tags.($item.category)
    if ($ct) { foreach ($lang in @("en", "hi", "hinglish", "gu", "gujlish")) { Add-Tag $tags[$lang] $ct.$lang ($caps[$lang] + 1) } }
    $final = [ordered]@{}
    foreach ($k in $tags.Keys) { $final[$k] = [string[]]$tags[$k].ToArray() }
    return $final
}

function Get-Name($item, $nameBase, $color, $mat, $person) {
    $parts = @()
    if ($person) { $parts += $person.name }
    if ($color) { $parts += $color.en }
    if ($mat) { $parts += $mat.en }
    $parts += $nameBase
    $n = ($parts -join ' ')
    return $n.Substring(0, 1).ToUpper() + $n.Substring(1)
}

# Product name the way a shopkeeper might type it: "bachchon ke kale chamde ke joote",
# "balko mate kala chamda na boot", or in Hindi / Gujarati script.
function Get-NativeName($item, $color, $mat, $person, [string]$lang) {
    $g = if ($lang -in @("hi", "hinglish")) { $item.hi_g } else { $item.gu_g }
    $parts = @()
    foreach ($mod in @($person, $color, $mat)) { if ($mod) { $parts += (Get-Form $mod $lang $g) } }
    $parts += ($item.$lang)[0]
    return ($parts -join ' ')
}

function Get-Shuffled($arr) {
    $a = New-Object 'object[]' $arr.Count
    for ($k = 0; $k -lt $arr.Count; $k++) { $a[$k] = $arr[$k] }
    for ($i = $a.Count - 1; $i -gt 0; $i--) { $j = $rng.Next($i + 1); $t = $a[$i]; $a[$i] = $a[$j]; $a[$j] = $t }
    return $a
}

# ---------- 4. Generate products ----------
$products = New-Object System.Collections.Generic.List[object]
foreach ($item in $allItems) {
    $colorOpts  = @($null); if ($item.colors) { $colorOpts += @($lex.colors | ForEach-Object { $_.id }) }
    $matOpts    = @($null) + @($item.materials)
    $peopleOpts = @($null) + @($item.people)
    $combos = New-Object System.Collections.Generic.List[object]
    foreach ($nm in $item.names) { foreach ($c in $colorOpts) { foreach ($m in $matOpts) { foreach ($p in $peopleOpts) {
        if ($m -and $nm -match $m) { continue }   # avoid "cotton cotton trousers"
        $combos.Add(@($nm, $c, $m, $p))
    } } } }
    $seen = @{}; $n = 0
    foreach ($combo in (Get-Shuffled $combos)) {
        if ($n -ge $PerItem) { break }
        $color  = if ($combo[1]) { $colorsById[$combo[1]] } else { $null }
        $mat    = if ($combo[2]) { $matsById[$combo[2]] } else { $null }
        $person = if ($combo[3]) { $peopleById[$combo[3]] } else { $null }
        $name = Get-Name $item $combo[0] $color $mat $person
        if ($seen.ContainsKey($name)) { continue }
        $seen[$name] = $true; $n++
        $products.Add([pscustomobject]@{
            id = ("{0}-{1:D2}" -f $item.id, $n); item = $item.id; name = $name; category = $item.category
            tags = (Build-Tags $item $color $mat $person); noisy = $false; name_lang = "en"
            src = $item; color = $color; mat = $mat; person = $person
        })
    }
}

function Copy-Product($p, [string]$suffix, [string]$name, [bool]$noisy, [string]$nameLang) {
    return [pscustomobject]@{ id = $p.id + $suffix; item = $p.item; name = $name; category = $p.category; tags = $p.tags
                              noisy = $noisy; name_lang = $nameLang; src = $p.src; color = $p.color; mat = $p.mat; person = $p.person }
}
function Get-NameLang { $r = $rng.NextDouble(); if ($r -lt 0.35) { "hinglish" } elseif ($r -lt 0.60) { "gujlish" } elseif ($r -lt 0.85) { "gu" } else { "hi" } }

# ---------- 5. Split: unseen product types, test, train (+ typo and native-name copies) ----------
$protect = @("shoes", "chappal", "mobile", "kurti", "saree", "earphones")   # demo products always trained on
$holdout = @(Get-Shuffled @($allItems | Where-Object { $protect -notcontains $_.id } | ForEach-Object { $_.id }) | Select-Object -First $HoldoutItems)
$unseen = @($products | Where-Object { $holdout -contains $_.item })
$rest   = @(Get-Shuffled @($products | Where-Object { $holdout -notcontains $_.item }))
$test   = New-Object System.Collections.Generic.List[object]
$train  = New-Object System.Collections.Generic.List[object]
foreach ($p in ($rest | Select-Object -First $TestCount)) { $test.Add($p) }
foreach ($p in ($rest | Select-Object -Skip $TestCount)) { $train.Add($p) }

# In the test sets one product in three gets a Hinglish / Gujlish / Gujarati / Hindi name.
foreach ($set in @($test, $unseen)) {
    for ($i = 0; $i -lt $set.Count; $i += 3) {
        $p = $set[$i]; $nl = Get-NameLang
        $set[$i] = Copy-Product $p "" (Get-NativeName $p.src $p.color $p.mat $p.person $nl) $false $nl
    }
}

$base = $train.ToArray()
$noisyCount = [int]([math]::Round($base.Count * $NoisyShare))
foreach ($p in (Get-Shuffled $base | Select-Object -First $noisyCount)) {
    $typo = Add-Typo $p.name
    if ($typo -ne $p.name) { $train.Add((Copy-Product $p "-typo" $typo $true "en")) }
}
$nativeCount = [int]([math]::Round($base.Count * $NativeNameShare))
foreach ($p in (Get-Shuffled $base | Select-Object -First $nativeCount)) {
    $nl = Get-NameLang
    $name = Get-NativeName $p.src $p.color $p.mat $p.person $nl
    if ($nl -in @("hinglish", "gujlish") -and $rng.NextDouble() -lt 0.3) {
        $typo = Add-Typo $name; if ($typo -ne $name) { $name = $typo }
    }
    $train.Add((Copy-Product $p ("-" + $nl) $name $false $nl))
}
# Product types with few combinations (grocery, register ...) get extra native-name / typo copies
$perType = @{}
foreach ($p in $train) { if ($perType.ContainsKey($p.item)) { $perType[$p.item]++ } else { $perType[$p.item] = 1 } }
$extraAdded = 0
foreach ($grp in ($base | Group-Object { $_.item })) {
    $have = $perType[$grp.Name]; $k = 0
    while ($have -lt $MinPerType -and $k -lt 40) {
        $p = $grp.Group[$k % $grp.Count]; $k++
        if ($k % 3 -eq 0) {
            $typo = Add-Typo $p.name
            if ($typo -eq $p.name) { continue }
            $train.Add((Copy-Product $p ("-x" + $k + "-typo") $typo $true "en"))
        } else {
            $nl = Get-NameLang
            $name = Get-NativeName $p.src $p.color $p.mat $p.person $nl
            $train.Add((Copy-Product $p ("-x" + $k + "-" + $nl) $name $false $nl))
        }
        $have++; $extraAdded++
    }
}
$train = Get-Shuffled $train.ToArray()
$test = $test.ToArray()

# ---------- 6. Write files ----------
function ConvertTo-ChatLine($p) {
    $answer = $p.tags | ConvertTo-Json -Compress -Depth 4
    $obj = [ordered]@{
        id = $p.id
        messages = @(
            [ordered]@{ role = "system"; content = $SYSTEM },
            [ordered]@{ role = "user"; content = "Product: " + $p.name + "`nCategory: " + $p.category },
            [ordered]@{ role = "assistant"; content = $answer }
        )
    }
    return ($obj | ConvertTo-Json -Compress -Depth 6)
}
[IO.File]::WriteAllLines((Join-Path $outDir "train.jsonl"), [string[]]@($train | ForEach-Object { ConvertTo-ChatLine $_ }), $utf8)
[IO.File]::WriteAllLines((Join-Path $outDir "test.jsonl"),  [string[]]@($test  | ForEach-Object { ConvertTo-ChatLine $_ }), $utf8)
[IO.File]::WriteAllLines((Join-Path $outDir "test-unseen.jsonl"), [string[]]@($unseen | ForEach-Object { ConvertTo-ChatLine $_ }), $utf8)

# Review sheet for Hindi / Gujarati speakers (opens in Excel; tags separated by " | ").
function Format-Csv([string]$s) { return '"' + $s.Replace('"', '""') + '"' }
$csv = New-Object System.Collections.Generic.List[string]
$csv.Add("split,id,name,name_language,category,typo_in_name,en,hi,hinglish,gu,gujlish,reviewer_ok,reviewer_fix")
foreach ($set in @(@("test", $test), @("test-unseen", $unseen), @("train", $train))) {
    foreach ($p in ($set[1] | Sort-Object id)) {
        $cells = @($set[0], $p.id, $p.name, $p.name_lang, $p.category, $p.noisy) + @("en", "hi", "hinglish", "gu", "gujlish" | ForEach-Object { $p.tags.$_ -join " | " }) + @("", "")
        $csv.Add((($cells | ForEach-Object { Format-Csv "$_" }) -join ","))
    }
}
[IO.File]::WriteAllLines((Join-Path $outDir "review.csv"), [string[]]$csv, $utf8b)

# Search test queries for the 40 test products (native word, transliteration, typo).
$queries = New-Object System.Collections.Generic.List[string]
foreach ($p in $test) {
    $q = New-Object System.Collections.Generic.List[string]
    foreach ($k in @("hi", "gu")) { $q.Add(($p.tags.$k)[0]) }
    foreach ($k in @("hinglish", "gujlish")) { foreach ($t in ($p.tags.$k | Select-Object -Last 2)) { if (-not $q.Contains($t)) { $q.Add($t) } } }
    $queries.Add(([ordered]@{ product_id = $p.id; name = $p.name; queries = [string[]]$q.ToArray() } | ConvertTo-Json -Compress))
}
[IO.File]::WriteAllLines((Join-Path $outDir "search-queries.jsonl"), [string[]]$queries, $utf8)

# Same 40 test products in the format of model-test\run-test.ps1, for the local before/after check.
$tp = @($test | ForEach-Object {
    [ordered]@{ id = $_.id; name = $_.name; category = $_.category
                hinglish = [regex]::Escape(($_.tags.hinglish)[0]); gujlish = [regex]::Escape(($_.tags.gujlish)[0]) }
})
[IO.File]::WriteAllText((Join-Path $outDir "test-products.json"), (ConvertTo-Json @($tp) -Depth 4), $utf8)
# Prompt for the fine-tuned model in Ollama: exactly the training system text + user message
# (Gemma's chat template joins them in one user turn).
$ftPrompt = $SYSTEM + "`n`nProduct: {{NAME}}`nCategory: {{CATEGORY}}"
[IO.File]::WriteAllText((Join-Path $root "model-test\prompt-ft.txt"), $ftPrompt, $utf8)

$stats = @(
    "Product types    : " + $allItems.Count + " (held out completely: " + ($holdout -join ", ") + ")",
    "Products         : " + $products.Count,
    "Train examples   : " + $train.Count,
    "  name in English          : " + @($train | Where-Object { $_.name_lang -eq "en" -and -not $_.noisy }).Count,
    "  English name with typo   : " + @($train | Where-Object { $_.noisy }).Count,
    "  name in Hinglish         : " + @($train | Where-Object { $_.name_lang -eq "hinglish" }).Count,
    "  name in Gujlish          : " + @($train | Where-Object { $_.name_lang -eq "gujlish" }).Count,
    "  name in Gujarati script  : " + @($train | Where-Object { $_.name_lang -eq "gu" }).Count,
    "  name in Hindi script     : " + @($train | Where-Object { $_.name_lang -eq "hi" }).Count,
    "Test (seen types)   : " + $test.Count,
    "Test (unseen types) : " + $unseen.Count,
    "Search queries   : " + $queries.Count + " products"
)
[IO.File]::WriteAllLines((Join-Path $outDir "stats.txt"), [string[]]$stats, $utf8)
$stats | ForEach-Object { Write-Host $_ }
