"""Download free-licence product photos for the demo catalog (spec 011 US4).

Run once from the backend folder:  uv run python -m scripts.catalog_photos

Photos come from Wikimedia Commons, only under CC0, public domain, CC BY or CC BY-SA. Each one is
re-encoded with the bundled ffmpeg to a 640x480 JPEG (metadata dropped) and saved in
frontend/public/catalog/, where the app serves it as /catalog/<topic>.jpg. The author, licence and
source page of every photo go into scripts/catalog_photos.json and frontend/public/catalog/CREDITS.md,
both committed, so other computers need no download. The seed (scripts/seed.py) attaches the photos
to demo items by name through ITEM_TOPIC.
"""

import html
import json
import re
import subprocess
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

from app.reels.media import ffmpeg_exe

API = "https://commons.wikimedia.org/w/api.php"
USER_AGENT = "AasPassDemoSeed/1.0 (demo catalog photos; one-off download)"
OUT_DIR = Path(__file__).resolve().parents[2] / "frontend" / "public" / "catalog"
CREDITS_JSON = Path(__file__).with_name("catalog_photos.json")
CANDIDATES_JSON = Path(__file__).with_name("catalog_candidates.json")  # scratch, not committed
OK_LICENCES = re.compile(r"^(cc0|public domain|pd|cc by(-sa)? \d(\.\d)?)", re.I)

# topic -> Commons search words (tried in order until a usable photo turns up)
TOPICS: dict[str, list[str]] = {
    # Car & bike service
    "car-service": ["car service garage mechanic", "car repair workshop"],
    "bike-service": ["motorcycle service mechanic", "motorcycle repair workshop"],
    "car-wash": ["car wash foam", "car washing"],
    "battery": ["car battery", "automotive battery"],
    "tyre": ["car tyre", "tire tread new"],
    "engine-oil": ["engine oil change", "motor oil pouring"],
    "car-polish": ["car polishing", "car detailing"],
    # Fashion & footwear
    "kurti": ["kurti women", "kurta women india"],
    "saree": ["silk saree", "sari silk"],
    "chaniya-choli": ["chaniya choli navratri", "lehenga choli"],
    "kurta-men": ["kurta pyjama men", "men kurta"],
    "shirt": ["cotton shirt folded", "dress shirt"],
    "jeans": ["blue jeans denim", "jeans"],
    "jacket": ["winter jacket", "puffer jacket"],
    "sneakers": ["sneakers shoes", "running shoes"],
    "formal-shoes": ["leather formal shoes oxford", "leather shoes"],
    "sandals": ["women sandals", "kolhapuri chappal", "sandals"],
    "bag": ["handbag", "backpack"],
    "jewellery": ["imitation jewellery india", "bangles india", "necklace earrings set"],
    "sunglasses": ["sunglasses", "sunglasses on table"],
    "tailoring": ["tailor sewing machine india", "tailor shop"],
    "kids-wear": ["children dress party", "kids clothing"],
    # Food
    "thali": ["gujarati thali", "indian thali"],
    "chai": ["masala chai", "indian tea cup"],
    "chaas": ["chaas buttermilk", "buttermilk glass"],
    "cold-coffee": ["iced coffee glass", "cold coffee"],
    "pizza": ["margherita pizza", "pizza"],
    "pav-bhaji": ["pav bhaji", "pav bhaji mumbai"],
    "sandwich": ["grilled sandwich", "sandwich toasted"],
    "maggi": ["maggi noodles", "instant noodles bowl"],
    "dhokla": ["khaman dhokla", "dhokla"],
    "sweets": ["indian sweets mithai", "kaju katli", "mohanthal"],
    "cake": ["chocolate truffle cake", "birthday cake chocolate"],
    "biscuits": ["nankhatai", "butter cookies", "biscuits"],
    "gujarati-dish": ["dal dhokli", "undhiyu", "indian curry bowl"],
    # Health & fitness
    "gym": ["gym equipment dumbbells", "fitness gym interior"],
    "yoga": ["yoga mat practice", "yoga class"],
    "dance": ["dance class studio", "dance studio"],
    "cricket": ["cricket bat ball", "cricket practice nets"],
    "football": ["football training", "soccer ball grass"],
    "badminton": ["badminton racket shuttlecock", "badminton court"],
    "swimming": ["swimming pool lanes", "swimming pool"],
    "skating": ["roller skates", "inline skating"],
    # Salon & beauty
    "haircut": ["barber haircut", "hair salon chair"],
    "hair-colour": ["hair dye colouring", "hair coloring salon"],
    "facial": ["facial mask spa", "facial treatment"],
    "makeup": ["makeup brushes cosmetics", "makeup kit"],
    "mehendi": ["mehndi henna hand", "henna design"],
    "massage": ["massage spa stones", "massage oil spa"],
}

# demo item name -> topic (names from scripts/seed.py and scripts/seed_ahmedabad.py)
ITEM_TOPIC: dict[str, str] = {
    "AC service": "car-service", "Bike battery": "battery", "Bike general service": "bike-service",
    "Bike tyre": "tyre", "Bike wash": "car-wash", "Brake pad change": "car-service", "Car battery": "battery",
    "Car foam wash": "car-wash", "Car general service": "car-service", "Car tyre": "tyre",
    "Ceramic coating": "car-polish", "Chain lubrication and adjustment": "bike-service",
    "Denting and painting (per panel)": "car-polish", "Engine oil change": "engine-oil",
    "Interior deep cleaning": "car-polish", "Monthly wash plan": "car-wash", "Nitrogen filling": "tyre",
    "Puncture repair (car)": "tyre", "Puncture repair (tubeless)": "tyre",
    "Rubbing and polishing": "car-polish", "Scooter service": "bike-service",
    "Wheel alignment and balancing": "tyre",
    "Backpack": "bag", "Bangles (set of 12)": "jewellery", "Chaniya choli": "chaniya-choli",
    "Cotton kurti": "kurti", "Cotton shirt": "shirt", "Custom tailoring": "tailoring", "Dupatta": "kurti",
    "Flip-flops": "sandals", "Formal trousers": "jeans", "Imitation jewellery set": "jewellery",
    "Kids' party wear": "kids-wear", "Kids' school shoes": "formal-shoes", "Kolhapuri chappals": "sandals",
    "Ladies' handbag": "bag", "Leather formal shoes": "formal-shoes", "Men's kurta pyjama set": "kurta-men",
    "Men's wallet": "bag", "Round-neck T-shirt": "shirt", "Running shoes": "sneakers",
    "Silk saree": "saree", "Slim-fit jeans": "jeans", "Sneakers": "sneakers", "Sunglasses": "sunglasses",
    "Winter jacket": "jacket", "Women's sandals": "sandals",
    "Brownie box": "cake", "Cheese maggi": "maggi", "Cold coffee": "cold-coffee",
    "Custom birthday cake": "cake", "Dal dhokli": "gujarati-dish", "Eggless chocolate truffle cake": "cake",
    "Fafda with jalebi": "sweets", "Family pack (4 thalis)": "thali",
    "Gift box of assorted sweets": "sweets", "Jeera butter biscuits": "biscuits", "Kaju katli": "sweets",
    "Kathiyawadi thali": "thali", "Khakhra (5 flavours)": "biscuits", "Khaman": "dhokla",
    "Margherita pizza": "pizza", "Masala chaas": "chaas", "Masala chai": "chai", "Mini thali": "thali",
    "Mohanthal": "sweets", "Nankhatai": "biscuits", "Paneer tikka sandwich": "sandwich",
    "Pav bhaji": "pav-bhaji", "Today's special sabzi": "gujarati-dish",
    "Undhiyu (winter special)": "gujarati-dish", "Unlimited Gujarati thali": "thali", "Vada pav": "pav-bhaji",
    "Veg puff": "sandwich", "Whole wheat bread": "biscuits",
    "Aerobics batch": "dance", "Annual membership": "gym", "Badminton court booking": "badminton",
    "Body composition check": "gym", "Bollywood dance class": "dance", "Box cricket turf": "cricket",
    "Cricket coaching": "cricket", "CrossFit batch": "gym", "Evening yoga batch": "yoga",
    "Football coaching": "football", "Garba workshop": "dance", "Meditation workshop": "yoga",
    "Monthly membership": "gym", "Morning yoga batch": "yoga", "Personal training": "gym",
    "Prenatal yoga": "yoga", "Private yoga session": "yoga", "Quarterly membership": "gym",
    "Skating classes": "skating", "Swimming lessons": "swimming", "Wedding choreography": "dance",
    "Zumba monthly": "dance",
    "Beard trim and styling": "haircut", "Body polishing": "massage", "Bridal makeup": "makeup",
    "Bridal mehendi": "mehendi", "Couple spa": "massage", "Deep tissue massage": "massage",
    "Engagement makeup": "makeup", "Foot reflexology": "massage", "Fruit facial": "facial",
    "Guest mehendi": "mehendi", "Hair colour": "hair-colour", "Head and shoulder massage": "massage",
    "Keratin treatment": "hair-colour", "Manicure and pedicure": "facial", "Men's haircut": "haircut",
    "Party makeup": "makeup", "Saree draping": "saree", "Swedish massage": "massage",
    "Women's haircut": "haircut",
}


# topic -> the exact Commons file picked by hand from `--candidates` (checked by eye before use).
PICKS: dict[str, str] = {}


def photo_url_for(item_name: str) -> str | None:
    """/catalog/<topic>.jpg for a demo item, when that photo has been downloaded."""
    topic = ITEM_TOPIC.get(item_name)
    if topic and (OUT_DIR / f"{topic}.jpg").is_file():
        return f"/catalog/{topic}.jpg"
    return None


def _get_json(params: dict[str, str]) -> dict:
    url = API + "?" + urllib.parse.urlencode({**params, "format": "json"})
    for attempt in range(10):
        req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
        data = json.load(urllib.request.urlopen(req, timeout=40))
        if "error" not in data:
            return data
        time.sleep(min(15 * (attempt + 1), 90))  # search "too busy": back off and retry
    raise RuntimeError(data["error"].get("info", "Commons API error"))


def _plain(value: str) -> str:
    return html.unescape(re.sub(r"<[^>]+>", "", value or "")).strip()


def find_photos(words: str, taken: set[str]) -> list[dict]:
    data = _get_json({
        "action": "query", "generator": "search", "gsrsearch": f"{words} filetype:bitmap", "gsrnamespace": "6",
        "gsrlimit": "15", "prop": "imageinfo", "iiprop": "url|extmetadata|size|mime", "iiurlwidth": "960",
    })
    pages = sorted(data.get("query", {}).get("pages", {}).values(), key=lambda p: p.get("index", 99))
    usable: list[dict] = []
    for page in pages:
        info = (page.get("imageinfo") or [{}])[0]
        meta = info.get("extmetadata", {})
        licence = _plain(meta.get("LicenseShortName", {}).get("value", ""))
        if (
            page["title"] in taken
            or info.get("mime") not in ("image/jpeg", "image/png")
            or info.get("width", 0) < 640 or info.get("height", 0) < 420
            or not OK_LICENCES.match(licence)
        ):
            continue
        usable.append({
            "title": page["title"],
            "page": info.get("descriptionurl"),
            "download": info.get("thumburl") or info.get("url"),
            "author": _plain(meta.get("Artist", {}).get("value", "")) or "Unknown",
            "licence": licence,
            "licence_url": meta.get("LicenseUrl", {}).get("value"),
        })
    return usable


def save_photo(url: str, target: Path) -> None:
    raw = target.with_suffix(".download")
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    raw.write_bytes(urllib.request.urlopen(req, timeout=60).read())
    try:
        subprocess.run(
            [ffmpeg_exe(), "-hide_banner", "-loglevel", "error", "-y", "-i", str(raw),
             "-vf", "scale=640:480:force_original_aspect_ratio=increase,crop=640:480",
             "-frames:v", "1", "-map_metadata", "-1", "-q:v", "5", str(target)],
            check=True, timeout=60,
        )
    finally:
        raw.unlink(missing_ok=True)


def write_credits(credits: dict[str, dict]) -> None:
    CREDITS_JSON.write_text(json.dumps(credits, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    lines = [
        "# Demo product photo credits",
        "",
        "Photos from Wikimedia Commons, used under the licence shown. They were resized to 640x480 and",
        "re-encoded (no other changes). Made by `backend/scripts/catalog_photos.py`.",
        "",
        "| File | Photo | Author | Licence |",
        "|---|---|---|---|",
    ]
    for topic, c in sorted(credits.items()):
        author = c["author"].replace("|", "/")[:80]
        licence = f"[{c['licence']}]({c['licence_url']})" if c.get("licence_url") else c["licence"]
        lines.append(f"| {topic}.jpg | [{c['title'].removeprefix('File:')}]({c['page']}) | {author} | {licence} |")
    (OUT_DIR / "CREDITS.md").write_text("\n".join(lines) + "\n", encoding="utf-8")


def list_candidates() -> None:
    """Write up to 8 usable photos per topic to catalog_candidates.json, to pick from by hand."""
    out: dict[str, list[dict]] = (
        json.loads(CANDIDATES_JSON.read_text(encoding="utf-8")) if CANDIDATES_JSON.exists() else {}
    )
    for topic, queries in TOPICS.items():
        if out.get(topic):
            continue  # done in an earlier run
        seen: set[str] = set()
        rows: list[dict] = []
        for words in queries:
            for found in find_photos(words, seen):
                seen.add(found["title"])
                rows.append({k: found[k] for k in ("title", "licence", "download")})
            time.sleep(1.5)
        out[topic] = rows[:8]
        CANDIDATES_JSON.write_text(json.dumps(out, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        print(f"  {topic}: {len(rows)} candidates", flush=True)


def photo_info(titles: list[str]) -> dict[str, dict]:
    """Licence, author and a 960 px download link for exact Commons file titles."""
    data = _get_json({
        "action": "query", "titles": "|".join(titles), "prop": "imageinfo",
        "iiprop": "url|extmetadata|size|mime", "iiurlwidth": "960",
    })
    out: dict[str, dict] = {}
    for page in data.get("query", {}).get("pages", {}).values():
        info = (page.get("imageinfo") or [{}])[0]
        meta = info.get("extmetadata", {})
        out[page["title"]] = {
            "title": page["title"],
            "page": info.get("descriptionurl"),
            "download": info.get("thumburl") or info.get("url"),
            "author": _plain(meta.get("Artist", {}).get("value", "")) or "Unknown",
            "licence": _plain(meta.get("LicenseShortName", {}).get("value", "")),
            "licence_url": meta.get("LicenseUrl", {}).get("value"),
        }
    return out


def main() -> None:
    """Download the hand-picked photo for every topic in PICKS (search results are never used blind)."""
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    credits: dict[str, dict] = json.loads(CREDITS_JSON.read_text(encoding="utf-8")) if CREDITS_JSON.exists() else {}
    todo = {t: title for t, title in PICKS.items() if credits.get(t, {}).get("title") != title or not (OUT_DIR / f"{t}.jpg").is_file()}
    titles = list(todo.values())
    infos: dict[str, dict] = {}
    for i in range(0, len(titles), 20):
        infos.update(photo_info(titles[i:i + 20]))
        time.sleep(1)
    for topic, title in todo.items():
        info = infos.get(title)
        if not info or not info["download"] or not OK_LICENCES.match(info["licence"]):
            print(f"  {topic}: skipped ({title} missing or not a free licence)")
            continue
        target = OUT_DIR / f"{topic}.jpg"
        save_photo(info.pop("download"), target)
        credits[topic] = info
        print(f"  {topic}: {title} ({info['licence']}, {target.stat().st_size // 1024} KB)")
        time.sleep(0.5)
    for stale in set(credits) - set(PICKS):
        credits.pop(stale)
        (OUT_DIR / f"{stale}.jpg").unlink(missing_ok=True)
    write_credits(credits)
    total = sum(p.stat().st_size for p in OUT_DIR.glob("*.jpg"))
    print(f"\n{len(credits)} photos, {total / 1024 / 1024:.1f} MB in {OUT_DIR}")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")  # photo titles have accents; Windows consoles default to cp1252
    list_candidates() if "--candidates" in sys.argv else main()
