# Shop-tags model ko naye data ke saath dobara fine-tune karna (Google Colab)

## Pehle ek zaroori baat: GGUF file fine-tune nahi hoti

Drive me jo `.gguf` file padi hai woh **final export** hai (Ollama ke liye compressed model).
Usko dobara train nahi kar sakte. Training hamesha original model se hoti hai:

```
unsloth/gemma-3-4b-it  (Hugging Face se, Colab khud download karega)
        + LoRA training on train.jsonl
        = naya model  ->  naya GGUF export  ->  Ollama
```

Isliye hum **purana + naya data ek saath** (3,551 examples) leke base Gemma 3 4B ko fir se train karenge.
Sirf naye data pe train karoge toh model purane products (Footwear, Clothing, Kitchen …) bhool jayega.
Time lagbhag same hi hai, aur result better aata hai.

Purani GGUF ko delete mat karna: naya model accha na nikle toh wahi wapas use kar sakte ho.

## Kya already ready hai (is PC pe)

| Cheez | Kahan |
|---|---|
| Naya lexicon (Food, Salon, Vehicle Service, Fitness + kuch Accessories/Clothing/Footwear, 134 items) | `finetune/data/lexicon-services-food.json` (copy of `D:\Traning_data\training-lexicon.json`) |
| Extra sample items (slippers, pani puri, undhiyu, handvo, thepla, nail art, keratin, tyre puncture; 8 items, words native speaker se check karne hain) | `finetune/data/lexicon-extra.json` |
| Naya dataset: 313 product types, **3,551 train examples** (pehle 2,087 the) | `finetune/out-v3/train.jsonl`, `finetune/out-v3/test.jsonl` |
| Colab notebook (ab GGUF `MyDrive/shop-tags-v2` me jayegi, purani overwrite nahi hogi) | `finetune/colab/finetune_gemma3_shop_tags.ipynb` |

Lexicon me aur badlav karo toh dataset dobara banao (≈1 minute). Is guide ke saare PowerShell commands `D:\Hackthon\ideathon` folder se chalao:

```powershell
cd D:\Hackthon\ideathon
```

```powershell
powershell -ExecutionPolicy Bypass -File .\finetune\scripts\build-dataset.ps1 -HoldoutItems 0 -OutName out-v3
```

---

## Step-by-step + time

Total: **lagbhag 1.5 se 2 ghante** (zyada time training aur GGUF export me jaata hai).

| # | Step | Kahan | Time |
|---|---|---|---|
| 0 | Dataset check karo (`out-v3/stats.txt`, aur `out-v3/review.csv` Excel me: naye sample words zaroor check karo) | PC | 5-10 min |
| 1 | Notebook Colab me kholo, T4 GPU on karo | Colab | 2 min |
| 2 | Cell 1: Unsloth install | Colab | 2-4 min |
| 3 | Cell 2: `train.jsonl` + `test.jsonl` upload (≈4 MB) | Colab | 1 min |
| 4 | Cell 3: Gemma 3 4B load (≈3 GB download) | Colab | 3-5 min |
| 5 | Cell 4: dataset ko chat format me badlo | Colab | < 1 min |
| 6 | Cell 5: base model score (comparison ke liye, skip kar sakte ho) | Colab | 3-6 min |
| 7 | **Cell 6: Training** (1 epoch, ≈444 steps) | Colab | **55-70 min** |
| 8 | Cell 7 + 8: fine-tuned model score + answers dekho | Colab | 4-7 min |
| 9 | Cell 9: LoRA save + **GGUF export** (q4_k_m) | Colab | 10-20 min |
| 10 | Cell 10: Drive me copy (`MyDrive/shop-tags-v2`) | Colab | 2-5 min |
| 11 | Drive se GGUF (≈2.5 GB) PC pe download | PC | 5-15 min (internet pe depend) |
| 12 | Ollama me naya model banao + test | PC | 5 min |

### Step 1: Colab kholo

1. https://colab.research.google.com → **File > Upload notebook** → `finetune/colab/finetune_gemma3_shop_tags.ipynb`.
2. **Runtime > Change runtime type > T4 GPU** → Save.
3. Free Colab tips:
   - Tab khula rakho, laptop sleep me mat jaane do. Bina activity ~90 min pe disconnect ho sakta hai.
   - "GPU not available / usage limit" aaye toh kuch ghante baad try karo, ya dusra Google account.

### Step 2-3: Install + upload

- Cell 1 run karo (Shift + Enter). Output chhupa hota hai (`%%capture`), bas ✓ aane do.
- Cell 2 pe "Choose files" → `finetune\out-v3\train.jsonl` aur `finetune\out-v3\test.jsonl` dono select karo.
  - File ka naam exactly `train.jsonl` / `test.jsonl` hona chahiye. Agar `train (1).jsonl` ban jaye toh runtime restart karke dobara upload.

### Step 4-6: Model load + base score

- Cell 3: model download hoga. "CUDA out of memory" aaye toh **Runtime > Disconnect and delete runtime** karke wapas Step 2 se.
- Cell 4: last me ek example ka text print hoga, `<start_of_turn>user` … `<start_of_turn>model` dikhna chahiye.
- Cell 5: base model ka score. Time bachana ho toh skip karo (phir cell 7 me sirf fine-tuned score aayega, aur `base_summaries` hata dena padega).

### Step 7: Training (sabse lamba step)

- Cell 6 run karo. Har 10 step pe `loss` print hoga.
- Accha sign: loss shuru me ~2-3, phir girke **0.2-0.5** ke aas-paas aa jaye.
- 3,551 examples ÷ (batch 2 × accumulation 4 = 8) ≈ **444 steps**, T4 pe ≈ 7-9 sec/step.
- Results weak hon (cell 7 me) aur GPU time bacha ho toh `num_train_epochs = 2` karke dobara (time double).

### Step 8: Result check

Cell 7 ek table dikhata hai base vs fine-tuned. Dekhne layak cheezein:

- `valid_json` = **25/25** hona chahiye.
- `en/hi/gu main word` fine-tuned me base se kaafi upar hona chahiye.
- Cell 8 me 3-6 answers aankh se dekho: Gujarati script me Gujarati, Hindi me Devanagari, aur new category ka word (salon, khana / jamvanu …) aa raha hai.

Naye items ka test alag se karna ho toh cell 8 ke baad ek nayi cell me:

```python
for name, cat in [("Men haircut", "Salon"), ("Kathiyawadi thali", "Food"), ("Bike service", "Vehicle Service"), ("ઢોકળા", "Food")]:
    msgs = [{"role": "system", "content": ds["test"][0]["messages"][0]["content"]},
            {"role": "user", "content": f"Product: {name}\nCategory: {cat}"}]
    print(name, "->", generate(msgs))
```

### Step 9-10: GGUF export + Drive

- Cell 9 pehli baar llama.cpp compile karta hai, isliye 10-20 min. Output me `.gguf` path dikhega.
  q4_k_m fail ho toh cell khud Q8_0 try karega (file ≈ 4.5 GB, thodi slow lekin chalegi).
- Cell 10 Drive mount karega (Google permission popup → Allow), phir `MyDrive/shop-tags-v2` me
  GGUF, predictions aur `shop-tags-lora.zip` (LoRA backup, ~100 MB) copy karega.
- **Cell 10 khatam hone tak Colab band mat karna**: runtime band hua toh sab files chali jaati hain.

### Step 11-12: PC pe Ollama me lagao

1. Drive se `MyDrive/shop-tags-v2/*.gguf` download karke `finetune\ollama\` me rakho.
2. `finetune\ollama\Modelfile` me `FROM` line ko naye file ke naam pe set karo (e.g. `FROM ./gemma-3-4b-it.Q4_K_M.gguf`).
   Purani GGUF bhi isi folder me same naam se hai toh naye ko pehle rename karo (e.g. `shop-tags-v2.Q4_K_M.gguf`).
3. Pehle **alag naam** se model banao taaki purana wala safe rahe:

```powershell
cd .\finetune\ollama
```

```powershell
ollama create shop-tags-v2 -f Modelfile
```

```powershell
ollama run shop-tags-v2 "Product: Kathiyawadi thali`nCategory: Food"
```

4. Purane vs naye model ko compare karo (same test products):

```powershell
powershell -ExecutionPolicy Bypass -File .\finetune\model-test\run-test.ps1 -Models shop-tags,shop-tags-v2 -PromptFile prompt-ft.txt -OutFile results-v2-compare.json
```

5. Naya better ho tab hi usko main naam do:

```powershell
ollama cp shop-tags-v2 shop-tags
```

---

## Agar kuch galat ho jaye

| Problem | Fix |
|---|---|
| Unsloth install / import error | Runtime restart, cell 1 dobara. Phir bhi fail ho toh Unsloth ka latest Gemma 3 Colab notebook dekho (unke GitHub pe), naam badle ho sakte hain |
| `CUDA out of memory` | Runtime > Disconnect and delete runtime. Cell 6 me `per_device_train_batch_size = 1`, `gradient_accumulation_steps = 8` |
| Colab beech training me disconnect | Shuru se karna padega (free Colab checkpoint safe nahi rakhta). Raat ko ya kam-load time pe chalao |
| Output JSON toota hua | `max_new_tokens` 320 se 400 karo (cell 5), ya 2 epochs |
| Naye items sahi, purane galat | Galti se sirf naye data pe train hua: `out-v3/train.jsonl` (3,551 lines) use karo, sirf naya data nahi |
