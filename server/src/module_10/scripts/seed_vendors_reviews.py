"""Fill `vendors`, give every product a vendor, and add 3 to 10 reviews (1 to 5 stars) to every product.

Run: uv run python -m module_10.scripts.seed_vendors_reviews
Demo data: the vendors are fictional, the reviewers' names come from the customers table. Running it again
replaces the vendors' links and the reviews, so it is safe to repeat.
"""

import datetime as dt
import random

from sqlalchemy import text

from module_10.db.session import SessionLocal

TODAY = dt.date(2026, 12, 22)

# name, city, state, since, specialty, categories it supplies
VENDORS = [
    ("Kaveri Weaves", "Coimbatore", "Tamil Nadu", 2009, "Handloom and festive wear", ["Clothing"]),
    ("Urban Thread Co.", "Bengaluru", "Karnataka", 2015, "Everyday and street fashion", ["Clothing"]),
    ("Jaipur Loom House", "Jaipur", "Rajasthan", 2004, "Ethnic and occasion wear", ["Clothing"]),
    ("Orbit Electronics", "Bengaluru", "Karnataka", 2011, "Phones, laptops and accessories", ["Electronics"]),
    ("Nimbus Devices", "Hyderabad", "Telangana", 2016, "Audio and smart devices", ["Electronics"]),
    ("Voltix Digital", "Chennai", "Tamil Nadu", 2013, "Computing and home networking", ["Electronics"]),
    ("StrideCraft Footwear", "Agra", "Uttar Pradesh", 2001, "Leather and formal footwear", ["Footwear"]),
    ("Nilgiri Soles", "Coimbatore", "Tamil Nadu", 2012, "Sports and casual footwear", ["Footwear"]),
    ("Tamarind Home Goods", "Madurai", "Tamil Nadu", 2007, "Kitchen and cookware", ["Home"]),
    ("Hearth & Haven", "Kochi", "Kerala", 2014, "Furniture and living spaces", ["Home"]),
    ("Casa Anand Living", "Pune", "Maharashtra", 2010, "Home appliances and decor", ["Home"]),
    ("Refund Desk Gift Services", "Chennai", "Tamil Nadu", 2018, "Digital gift cards", ["Gift Card"]),
    ("Comfort Basics Ltd.", "Tiruppur", "Tamil Nadu", 2003, "Cotton innerwear", ["Innerwear"]),
    ("SoftSkin Innerwear", "Kolkata", "West Bengal", 2008, "Premium innerwear and thermals", ["Innerwear"]),
]

COMMENTS = {
    5: ["Excellent quality, exactly as described.", "Absolutely love it. Worth every rupee.", "Fantastic product, fast delivery and neat packaging.",
        "Superb build quality. Highly recommended.", "Better than I expected for the price.", "Perfect. Would happily buy again."],
    4: ["Good product overall, packaging could be better.", "Nice quality for the price.", "Works well. Delivery was a day late, otherwise happy.",
        "Very good, a small finishing flaw but nothing serious.", "Does what it says. Happy with the purchase."],
    3: ["Average. Does the job but nothing special.", "Okay for the price, expected a slightly better finish.", "Decent, but the size and look were a bit off from the photos."],
    2: ["Quality is below what I expected.", "Colour differs from the listing photos.", "Feels cheap, I am not very happy."],
    1: ["Poor quality, stopped working within a week.", "Not as described. I asked for a refund.", "Very disappointed, would not recommend."],
}
WEIGHTS = {1: 6, 2: 8, 3: 16, 4: 35, 5: 35}


def main() -> None:
    rnd = random.Random(2026)
    with SessionLocal() as db:
        db.execute(text("DELETE FROM product_reviews"))
        db.execute(text("UPDATE products SET vendor_id = NULL"))
        db.execute(text("DELETE FROM vendors"))
        ids: dict[str, list[int]] = {}
        for i, (name, city, state, since, specialty, cats) in enumerate(VENDORS):
            slug = "".join(ch for ch in name.lower() if ch.isalnum())
            vid = db.execute(
                text(
                    "INSERT INTO vendors (name, city, state, email, phone, since_year, specialty) "
                    "VALUES (:n, :c, :s, :e, :p, :y, :sp) RETURNING vendor_id"
                ),
                {"n": name, "c": city, "s": state, "e": f"support@{slug}.example", "p": f"+91 9{rnd.randint(100, 999)}{rnd.randint(10000, 99999)}", "y": since, "sp": specialty},
            ).scalar_one()
            for cat in cats:
                ids.setdefault(cat, []).append(vid)

        names = [r[0] for r in db.execute(text("SELECT name FROM customers")).all()]
        products = db.execute(text("SELECT item, category FROM products ORDER BY item")).all()
        total = 0
        for item, category in products:
            db.execute(text("UPDATE products SET vendor_id = :v WHERE item = :i"), {"v": rnd.choice(ids[category]), "i": item})
            # each product leans good or mixed, so averages differ from product to product
            lean = rnd.choice([(1, 1, 3, 6, 9), (1, 2, 4, 6, 6), (2, 3, 6, 5, 3), (1, 1, 2, 5, 12)])
            for _ in range(rnd.randint(3, 10)):
                stars = rnd.choices([1, 2, 3, 4, 5], [w * l for w, l in zip(WEIGHTS.values(), lean)])[0]
                comment = rnd.choice(COMMENTS[stars])
                if rnd.random() < 0.4:
                    comment = f"{item}: {comment}"
                db.execute(
                    text("INSERT INTO product_reviews (item, reviewer, rating, comment, reviewed_on) VALUES (:i, :r, :s, :c, :d)"),
                    {"i": item, "r": rnd.choice(names), "s": stars, "c": comment, "d": TODAY - dt.timedelta(days=rnd.randint(1, 200))},
                )
                total += 1
        db.commit()
        print(f"{len(VENDORS)} vendors, {len(products)} products linked, {total} reviews")


if __name__ == "__main__":
    main()
