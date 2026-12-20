# Fine-tuning dataset: product -> search tags

| Folder / file | What it is |
|---|---|
| `raw/aksharantar-hin`, `raw/aksharantar-guj` | AI4Bharat Aksharantar transliteration pairs (Hugging Face `ai4bharat/Aksharantar`), used for real Hinglish / Gujlish spellings |
| `data/lexicon.json` | 64 product types with Hindi, Gujarati, Hinglish, Gujlish words, noun gender, 16 colours, 18 materials, gents / ladies / kids / boys / girls / baby, category words |
| `data/lexicon-more.json` | 107 more product types (grocery, furniture, hardware, toys, pooja, Gujarati items ...). Any `data/lexicon-*.json` file is picked up |
| `data/aksharantar-variants.json` | Cached spellings found in Aksharantar for the lexicon words |
| `scripts/build-dataset.ps1` | Builds everything in `out/` |
| `out/train.jsonl` | 1,772 training examples (chat format): English names, names with typos, and names typed in Hinglish, Gujlish, Gujarati and Hindi script |
| `out/test.jsonl` | 60 held-out products of types the model trains on |
| `out/test-unseen.jsonl` | 78 products of 10 types the model never sees in training |
| `out/stats.txt` | Counts and the list of held-out product types |
| `out/review.csv` | Same data as a sheet for Hindi / Gujarati speakers to check (open in Excel) |
| `out/search-queries.jsonl` | Search test queries (native script, transliteration, typos) for the 40 test products |
| `out/test-products.json` | The 40 test products for `model-test/run-test.ps1` |
| `data/lexicon-services-food.json` | 134 more types: Food, Salon, Vehicle Service, Fitness (with their own `category_tags`) |
| `data/lexicon-extra.json` | 8 sample types (slippers, pani puri, undhiyu, handvo, thepla, nail art, keratin, tyre puncture); words still need a native-speaker check |
| `out-v3/` | Final dataset with all 313 types (3,551 train examples). Built with `-HoldoutItems 0 -OutName out-v3`. `out-v2/` is the older build without lexicon-extra |
| `RETRAIN-GUIDE.md` | Step-by-step guide (Hinglish) to retrain in Colab with new data, with time per step |
| `colab/finetune_gemma3_shop_tags.ipynb` | Colab notebook: train, score base vs fine-tuned, export GGUF |
| `ollama/Modelfile` | Loads the fine-tuned GGUF into Ollama |

Rebuild after editing the lexicon:

```powershell
powershell -ExecutionPolicy Bypass -File .\finetune\scripts\build-dataset.ps1
```

Gemma is provided under and subject to the Gemma Terms of Use found at ai.google.dev/gemma/terms.
