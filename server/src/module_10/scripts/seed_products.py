"""Fill the `products` table: one row per item name used on orders, with a picture from Wikipedia.

Run (needs internet): uv run python -m module_10.scripts.seed_products
Safe to run again: existing rows get their image refreshed.

Each item is mapped by hand to the Wikipedia article that best shows it; the article's lead image
(a Wikimedia Commons file) becomes `image_url`, and the article URL is kept as `image_source` for credit.
"""

import time
import urllib.parse

import httpx
from sqlalchemy import text

from module_10.db.session import SessionLocal

API = "https://en.wikipedia.org/w/api.php"
HEADERS = {"User-Agent": "product-image-seeder/1.0 (catalogue demo)"}

ARTICLE = {
    # Clothing
    "Blazer": "Blazer", "Cargo pants": "Cargo pants", "Cotton shirt": "Dress shirt",
    "Denim jacket": "Denim", "Formal shirt": "Dress shirt", "Hoodie": "Hoodie", "Jacket": "Jacket",
    "Jeans": "Jeans", "Kurta": "Kurta", "Kurta set": "Kurta", "Lehenga": "Lehenga",
    "Polo t-shirt": "Polo shirt", "Raincoat": "Raincoat", "Salwar suit": "Salwar kameez",
    "Saree": "Sari", "Sherwani": "Sherwani", "Shorts": "Shorts", "Silk saree": "Kanchipuram silk",
    "Sweatshirt": "Sweatshirt", "T-shirt": "T-shirt", "Track pants": "Sweatpants",
    "Trousers": "Trousers", "Winter coat": "Overcoat",
    # Electronics
    "Bluetooth headphones": "Headphones", "Bluetooth speaker": "Wireless speaker", "Camera": "Digital camera",
    "Drone": "Quadcopter", "E-reader": "E-reader", "Earbuds": "Earbuds", "External SSD": "Solid-state drive",
    "Fitness band": "Activity tracker", "Gaming console": "Video game console", "Gaming mouse": "Computer mouse",
    "Headphones Pro": "Headphones", "Keyboard": "Computer keyboard", "Laptop": "Laptop",
    "Monitor": "Computer monitor", "Phone charger": "AC adapter", "Power bank": "Power bank",
    "Printer": "Printer (computing)", "Router": "Wireless router", "Smart TV 43in": "Smart TV",
    "Smartphone": "Smartphone", "Smartwatch": "Smartwatch", "Soundbar": "Soundbar", "Speaker": "Loudspeaker",
    "Tablet": "Tablet computer", "Webcam": "Webcam", "Wireless mouse": "Computer mouse",
    # Footwear
    "Boots": "Boot", "Canvas shoes": "Plimsoll shoe", "Crocs clogs": "Crocs", "Flip-flops": "Flip-flops",
    "Football boots": "Football boot", "Formal shoes": "Oxford shoe", "Heels": "High-heeled shoe",
    "Kolhapuri chappals": "Kolhapuri chappal", "Loafers": "Slip-on shoe", "Running shoes": "Running shoe",
    "Sandals": "Sandal", "Slip-ons": "Slip-on shoe", "Sneakers": "Sneakers", "Trail shoes": "Trail running",
    # Gift card
    "Gift card": "Gift card",
    # Home
    "Air fryer": "Air fryer", "Bean bag": "Bean bag chair", "Bedsheet set": "Bed sheet", "Bookshelf": "Bookcase",
    "Ceiling fan": "Ceiling fan", "Cookware set": "Cookware and bakeware", "Curtains": "Curtain",
    "Dining chair": "Chair", "Dinner set": "Tableware", "Induction cooktop": "Induction cooking",
    "Mattress": "Mattress", "Mixer grinder": "Blender", "Office desk": "Desk", "Pressure cooker": "Pressure cooker",
    "Sofa": "Couch", "Study table": "Desk", "Table lamp": "Desk lamp", "Vacuum cleaner": "Vacuum cleaner",
    "Wall clock": "Clock", "Wardrobe": "Wardrobe", "Water purifier": "Water filter",
    # Innerwear
    "Boxers 2-pack": "Boxer shorts", "Briefs 3-pack": "Briefs", "Camisole pack": "Camisole",
    "Innerwear combo": "Undergarment", "Socks pack": "Sock", "Sports bra": "Sports bra",
    "Thermal set": "Long underwear", "Vest pack": "Undershirt",
}


def lead_images(client: httpx.Client, titles: list[str]) -> dict[str, tuple[str, str]]:
    """Lead image (up to 1080px wide) and article URL for each title that has one. One request per 50 titles."""
    found: dict[str, tuple[str, str]] = {}
    for start in range(0, len(titles), 50):
        batch = titles[start : start + 50]
        for attempt in range(6):
            res = client.get(
                API,
                params={
                    "action": "query", "format": "json", "redirects": 1, "titles": "|".join(batch),
                    "prop": "pageimages", "piprop": "thumbnail", "pithumbsize": 1080, "pilimit": 50,
                },
            )
            if res.status_code == 200:
                break
            wait = int(res.headers.get("retry-after", 20 * (attempt + 1)))
            print(f"  rate limited ({res.status_code}); waiting {wait}s")
            time.sleep(wait)
        else:
            raise SystemExit("Wikipedia keeps refusing; try again in a few minutes")
        data = res.json()["query"]
        # a requested title may have been normalised ("T-shirt" -> "T-shirt") or redirected to another page
        alias = {n["from"]: n["to"] for n in data.get("normalized", [])}
        alias |= {r["from"]: r["to"] for r in data.get("redirects", [])}
        pages = {p["title"]: p for p in data["pages"].values()}
        for title in batch:
            target = title
            for _ in range(3):
                target = alias.get(target, target)
            page = pages.get(target)
            thumb = page and page.get("thumbnail", {}).get("source")
            if thumb:
                url = "https://en.wikipedia.org/wiki/" + urllib.parse.quote(page["title"].replace(" ", "_"))
                found[title] = (thumb, url)
        time.sleep(2)
    return found


def main() -> None:
    with SessionLocal() as db, httpx.Client(headers=HEADERS, timeout=30) as client:
        items = db.execute(text("SELECT item, MIN(category) FROM orders GROUP BY item ORDER BY item")).all()
        missing = [i for i, _ in items if i not in ARTICLE]
        if missing:
            raise SystemExit(f"No Wikipedia article mapped for: {missing}")
        images = lead_images(client, sorted({ARTICLE[i] for i, _ in items}))
        for item, category in items:
            hit = images.get(ARTICLE[item])
            print(f"{item:24} {'ok  ' if hit else 'NONE'} {ARTICLE[item]:26} {hit[0].rsplit('/', 1)[-1][:50] if hit else ''}")
            db.execute(
                text(
                    "INSERT INTO products (item, category, image_url, image_source) VALUES (:i, :c, :u, :s) "
                    "ON CONFLICT (item) DO UPDATE SET category = :c, image_url = :u, image_source = :s"
                ),
                {"i": item, "c": category, "u": hit[0] if hit else None, "s": hit[1] if hit else None},
            )
        db.commit()
        print(f"\n{sum(ARTICLE[i] in images for i, _ in items)} of {len(items)} items have a picture")


if __name__ == "__main__":
    main()
