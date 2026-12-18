# Prompt: generate demo-category training data

Paste everything below the line into ChatGPT / Claude / Gemini.
Run it once per category (change `TARGET CATEGORY` each time), so every answer stays long and careful.
Save the combined `items` as `finetune/data/lexicon-demo.json`, and paste the `category_tags` entries
into the `category_tags` block of `finetune/data/lexicon.json`. Then run `scripts/build-dataset.ps1`
with `-HoldoutItems 0 -OutName out-final` and retrain in Colab.

---

You are helping build a training dataset for a local shop search app in Gujarat, India (Ahmedabad).
Customers search in English, Hindi, Hinglish (Hindi in English letters), Gujarati, and Gujlish
(Gujarati in English letters). For every product or service you write the words that real people
in Gujarat actually type or say in the market, not textbook translations.

TARGET CATEGORY: <pick one: "Food" | "Salon" | "Vehicle Service" | "Fitness" | "Fashion extra">

What each category covers:
- Food: thali, snacks, meals, sweets, bakery items, today's specials. Examples: gujarati thali, kathiyawadi thali, dhokla, khaman, fafda, jalebi, samosa, kachori, pav bhaji, vada pav, dabeli, sev usal, khichdi, chole bhature, dosa, idli, pizza, burger, sandwich, momos, chai, coffee, cold coffee, lassi, ice cream, kaju katli, gulab jamun, rasgulla, mohanthal, ghari, penda, cake, pastry, khari, nankhatai, bread, puff.
- Salon: haircut, facial, bridal makeup, mehendi, spa. Examples: haircut, beard trim, shaving, hair colour, hair spa, hair straightening, facial, cleanup, bleach, waxing, threading, manicure, pedicure, bridal makeup, party makeup, bridal mehendi, mehendi design, head massage, body massage, spa.
- Vehicle Service: car and bike servicing, washing, puncture repair, oil change, battery, tyres. Examples: bike service, car service, car wash, bike wash, puncture repair, tubeless puncture, oil change, engine oil, battery replacement, new tyre, wheel alignment, wheel balancing, brake repair, clutch repair, car AC repair, denting painting, car polish, helmet, seat cover.
- Fitness: gyms, yoga, Zumba, sports classes. Examples: gym membership, personal trainer, yoga class, zumba class, aerobics, dance class, swimming class, cricket coaching, badminton coaching, skating class, karate class, martial arts, crossfit, weight loss program, protein powder, yoga mat, dumbbells.
- Fashion extra (only what is missing today): imitation jewellery set, kids party wear, bridal lehenga, ladies purse, sling bag, clutch, men's sandals, kids shoes, school bag for kids, juttis, nose pin, payal, kada.

Write 25 to 30 items for the target category. Do NOT reuse any of these ids, they exist already:
shoes, sports_shoes, chappal, sandals, mojdi, school_shoes, heels, shirt, tshirt, jeans, pant, kurti, kurta, saree, chaniya_choli, dupatta, punjabi_dress, jacket, sweater, vest, nighty, mobile, keypad_phone, charger, earphones, power_bank, mobile_cover, smartwatch, speaker, fan, iron, mixer, led_bulb, tv, cooker, kadai, tawa, thali, glass, bottle, tiffin, gas_stove, bucket, spoon, watch, school_bag, handbag, wallet, belt, sunglasses, umbrella, bangles, earrings, necklace, cap, bedsheet, pillow, curtain, chair, blanket, notebook, pen, kajal, lipstick, boots, bellies, kolhapuri, kediyu, dhoti, shorts, track_pant, leggings, palazzo, blouse, frock, school_uniform, socks, shawl, raincoat, towel, handkerchief, sherwani, muffler, ring, anklet, mangalsutra, bindi, hair_clip, perfume, travel_bag, cloth_bag, knife, chakla_belan, container, casserole, jug, cup, bowl, patila, strainer, grater, gas_lighter, induction, kettle, matka, cooler, fridge, washing_machine, ac, geyser, laptop, mouse, pendrive, trimmer, hair_dryer, extension_board, torch, tablet, screen_guard, data_cable, table, bed, sofa, almirah, mattress, wall_clock, mirror, doormat, broom, mop, lock, hammer, screwdriver, paint, rice, atta, dal, sugar, oil, tea, salt, ghee, masala, biscuit, namkeen, soap, shampoo, detergent, toothpaste, jaggery, besan, poha, agarbatti, diya, toy_car, doll, teddy, kite, manja, ball, cricket_bat, pencil, eraser, geometry_box, register, face_cream, nail_polish, mehndi, hair_oil, comb, talcum
(Food items must use new ids such as gujarati_thali, not thali: "thali" here is the steel plate.)

OUTPUT FORMAT: one JSON object, nothing else, no comments, no markdown:

{
  "category_tags": {
    "<Category>": {"en": "...", "hi": "...", "hinglish": "...", "gu": "...", "gujlish": "..."}
  },
  "items": [ ...items... ]
}

`category_tags` is the one general market word for the whole category, e.g.
Food → {"en": "food", "hi": "खाना", "hinglish": "khana", "gu": "જમવાનું", "gujlish": "jamvanu"}.
Leave `category_tags` empty ({}) for "Fashion extra" (it uses the existing Clothing, Footwear and Accessories categories).

Each item has EXACTLY these 13 fields:

{"id": "bike_service", "category": "Vehicle Service",
 "names": ["bike service", "bike servicing", "two wheeler service"],
 "hi_g": "f", "gu_g": "f",
 "colors": false, "materials": [], "people": [],
 "en": ["bike service", "bike servicing", "two wheeler service"],
 "hi": ["बाइक सर्विस", "गाड़ी सर्विस"],
 "hinglish": ["bike service", "bike servicing", "gadi service"],
 "gu": ["બાઇક સર્વિસ", "ગાડી સર્વિસ"],
 "gujlish": ["bike service", "gadi service", "bike sarvis"]}

Rules for the fields:
- id: lowercase snake_case, unique, not in the list above.
- category: exactly the TARGET CATEGORY ("Food", "Salon", "Vehicle Service", "Fitness"), or for "Fashion extra" one of "Clothing", "Footwear", "Accessories".
- names: 2 to 4 English names a shopkeeper would write on the menu, price list or product card (singular, lowercase).
- hi_g: grammatical gender of the main Hindi word: "m", "mp" (masculine plural), or "f".
- gu_g: grammatical gender of the main Gujarati word: "m", "f", "n", "mp", or "np".
- colors: true only for physical products that come in colours (clothes, bags, helmets). false for food and every service.
- materials: [] for food and services. For products, only ids from: leather, rubber, steel, plastic, wooden, aluminium, cotton, silk, woollen, glass, brass, copper, iron, clay, khadi, velvet, goldplated.
- people: only ids from: men, women, kids, boys, girls, baby. Use it only where the shop really sells it that way (e.g. haircut → ["men", "women", "kids"], bridal makeup → ["women"]). [] for food.
- en: 2 to 5 English search words, including short forms people type ("pb" style is fine if real, e.g. "veg thali").
- hi: 2 to 4 words in Devanagari, as spoken in the market (English loanwords written in Devanagari are fine and often correct: "बाइक सर्विस").
- hinglish: 3 to 6 words in English letters, including common spelling variants and typos people type ("dhokla", "dhokala", "dokla").
- gu: 2 to 4 words in Gujarati script, everyday spoken Gujarati.
- gujlish: 3 to 6 words in English letters, Gujarati pronunciation and common spellings ("khaman", "khamn", "khaman dhokla").
- Every word must be something real people use for this exact item. No made-up words, no word that belongs to another item.
- Valid JSON: double quotes, no trailing commas, UTF-8 Devanagari and Gujarati characters.
