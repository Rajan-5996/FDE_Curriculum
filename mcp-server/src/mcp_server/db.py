"""Database access. Tables are owned by the server project's Alembic migrations."""

from datetime import date, datetime
from decimal import Decimal
from functools import lru_cache

from sqlalchemy import MetaData, Table, create_engine, func, insert, select, update
from sqlalchemy.engine import Engine
from sqlalchemy.exc import IntegrityError

from mcp_server.config import DATABASE_URL


@lru_cache
def engine() -> Engine:
    return create_engine(DATABASE_URL, pool_pre_ping=True)


@lru_cache
def table(name: str) -> Table:
    return Table(name, MetaData(), autoload_with=engine())


def fetch(query) -> list[dict]:
    with engine().connect() as con:
        return [dict(row) for row in con.execute(query).mappings()]


def today() -> date:
    return date.today()


def clean(value):
    """Make a DB value JSON friendly."""
    if isinstance(value, Decimal):
        return float(value)
    if isinstance(value, (date, datetime)):
        return value.isoformat()
    return value


def clean_row(row: dict) -> dict:
    return {key: clean(value) for key, value in row.items()}


# The API writes a "Pending approval" refund row when a refund request pauses for an admin, marked with this
# decided_by (see server/.../approvals/refund_records.py). It is the request itself, not an earlier refund.
AWAITING = "Awaiting admin"


def image_urls(items: list[str]) -> dict[str, str | None]:
    """The catalogue picture link of each product (None when it has none)."""
    if not items:
        return {}
    p = table("products")
    return {x["item"]: x["image_url"] for x in fetch(select(p.c.item, p.c.image_url).where(p.c.item.in_(set(items))))}


def eligibility(order_id: str, customer_id: str, own_request: bool = False) -> dict:
    """Decide whether an order can be refunded. Never changes anything.

    `own_request` is for the approved call: the waiting row it is about to settle does not count as an earlier refund.
    """
    o, r, p = table("orders"), table("refunds"), table("policy")
    found = fetch(select(o).where(o.c.order_id == order_id, o.c.customer_id == customer_id))
    if not found:
        return {"code": "not_found"}
    order = found[0]
    out = {
        "order_id": order_id,
        "item": order["item"],
        "amount_inr": float(order["amount_inr"]),
        "image_url": image_urls([order["item"]]).get(order["item"]),
    }

    past_query = select(r.c.status).where(r.c.order_id == order_id)
    if own_request:
        past_query = past_query.where(r.c.decided_by.is_distinct_from(AWAITING))
    past = fetch(past_query)
    if past:
        return {**out, "code": "already_requested", "refund_status": past[0]["status"]}
    if order["status"] != "Delivered":
        return {**out, "code": "not_delivered"}

    rule = fetch(select(p).where(p.c.category == order["category"]))
    if not rule or not rule[0]["refundable"]:
        return {**out, "code": "non_refundable"}

    age = (today() - order["delivered_date"]).days
    window = int(rule[0]["window_days"])
    out.update(days_since_delivery=age, window_days=window)
    if age > window:
        return {**out, "code": "window_expired"}

    manager_limit = float(rule[0]["manager_approval_above_inr"])
    approver = "Manager" if out["amount_inr"] > manager_limit else "Support lead"
    return {**out, "code": "eligible", "approver": approver}


def request_refund(customer_id: str, order_id: str, reason: str) -> dict:
    """Create the refund row for an order. Runs only after a person approved it in the agent.

    Eligibility is checked again here, so a stale or edited approval can never refund an order
    that the rules do not allow. Returns the check result unchanged when the order is not eligible.
    """
    check = eligibility(order_id, customer_id, own_request=True)
    if check["code"] != "eligible":
        return {"created": False, **check}
    r = table("refunds")
    reason = reason.strip() or "Customer request"
    waiting = fetch(
        select(r.c.refund_id).where(
            r.c.order_id == order_id, r.c.customer_id == customer_id, r.c.decided_by == AWAITING
        )
    )
    if waiting:
        with engine().begin() as con:
            con.execute(
                update(r)
                .where(r.c.refund_id == waiting[0]["refund_id"])
                .values(status="Processing", decided_by="Human approval", reason=reason, amount_inr=check["amount_inr"])
            )
        return {
            "created": True,
            "refund_id": waiting[0]["refund_id"],
            "order_id": order_id,
            "amount_inr": check["amount_inr"],
            "status": "Processing",
        }
    for _ in range(3):  
        last = fetch(
            select(r.c.refund_id)
            .order_by(func.length(r.c.refund_id).desc(), r.c.refund_id.desc())
            .limit(1)
        )
        refund_id = f"R{(int(last[0]['refund_id'][1:]) if last else 0) + 1:03}"
        try:
            with engine().begin() as con:
                con.execute(
                    insert(r).values(
                        refund_id=refund_id,
                        order_id=order_id,
                        customer_id=customer_id,
                        amount_inr=check["amount_inr"],
                        status="Processing",
                        requested_on=today(),
                        decided_by="Human approval",
                        reason=reason,
                    )
                )
        except IntegrityError:
            continue
        return {
            "created": True,
            "refund_id": refund_id,
            "order_id": order_id,
            "amount_inr": check["amount_inr"],
            "status": "Processing",
            "item": check["item"],
            "image_url": check.get("image_url"),
        }
    raise RuntimeError("could not allocate a refund id")


def refund_status(customer_id: str, order_id: str = "") -> dict:
    r = table("refunds")
    o = table("orders")
    query = (
        select(r.c.refund_id, r.c.order_id, r.c.amount_inr, r.c.status, r.c.requested_on, o.c.item)
        .join(o, o.c.order_id == r.c.order_id)
        .where(r.c.customer_id == customer_id)
    )
    if order_id:
        query = query.where(r.c.order_id == order_id)
    rows = [clean_row(x) for x in fetch(query.order_by(r.c.requested_on.desc()).limit(5))]
    pictures = image_urls([x["item"] for x in rows])
    return {"found": bool(rows), "refunds": [{**x, "image_url": pictures.get(x["item"])} for x in rows]}


def order_status(customer_id: str, order_id: str = "") -> dict:
    o = table("orders")
    query = select(o.c.order_id, o.c.item, o.c.status, o.c.delivered_date).where(
        o.c.customer_id == customer_id
    )
    if order_id:
        query = query.where(o.c.order_id == order_id)
    rows = [clean_row(x) for x in fetch(query.order_by(o.c.order_id.desc()).limit(5))]
    pictures = image_urls([x["item"] for x in rows])
    return {"found": bool(rows), "orders": [{**x, "image_url": pictures.get(x["item"])} for x in rows]}


def policy_rules() -> list[dict]:
    p = table("policy")
    return [
        clean_row(x)
        for x in fetch(select(p.c.category, p.c.window_days, p.c.refundable, p.c.notes))
    ]


def faq_entries() -> list[dict]:
    f = table("faq")
    return fetch(select(f.c.question, f.c.answer))


def create_ticket(customer_id: str, ticket_type: str, summary: str, priority: str) -> dict:
    t = table("tickets")
    summary = summary.strip()
    old = fetch(
        select(t.c.id).where(
            t.c.customer_id == customer_id,
            t.c.type == ticket_type,
            func.lower(t.c.summary) == summary.lower(),
        )
    )
    if old:
        return {"ticket_id": f"TK{old[0]['id']:04}", "existing": True}
    with engine().begin() as con:
        new = con.execute(
            insert(t).values(
                customer_id=customer_id, type=ticket_type, summary=summary, priority=priority
            )
        )
    return {"ticket_id": f"TK{new.inserted_primary_key[0]:04}", "existing": False}


# ---- vendors and product reviews (read only) ----


def _vendor_card(vendor_id: int | None) -> dict | None:
    if vendor_id is None:
        return None
    v = table("vendors")
    rows = fetch(select(v).where(v.c.vendor_id == vendor_id))
    if not rows:
        return None
    keep = ("name", "city", "state", "email", "phone", "since_year", "specialty")
    return {k: rows[0][k] for k in keep}


def _ratings(items: list[str]) -> dict[str, dict]:
    """Average stars (one decimal) and number of reviews for each product."""
    if not items:
        return {}
    rv = table("product_reviews")
    rows = fetch(
        select(rv.c.item, func.avg(rv.c.rating).label("avg"), func.count().label("n"))
        .where(rv.c.item.in_(set(items)))
        .group_by(rv.c.item)
    )
    return {r["item"]: {"rating_avg": round(float(r["avg"]), 1), "review_count": r["n"]} for r in rows}


def _rating(item: str) -> dict:
    return _ratings([item]).get(item, {"rating_avg": None, "review_count": 0})


def find_products(name: str) -> list[dict]:
    """Products named like `name`: an exact match (any case) if there is one, otherwise up to 5 that contain it."""
    p, name = table("products"), name.strip()
    exact = fetch(select(p).where(func.lower(p.c.item) == name.lower()))
    return exact or fetch(select(p).where(p.c.item.icontains(name, autoescape=True)).order_by(p.c.item).limit(5))


def vendor_details(customer_id: str, order_id: str = "", product: str = "") -> dict:
    """Who sells a product: its vendor and the product's star rating. By one of the customer's orders, or by product name."""
    order_ref = None
    if order_id.strip():
        o, p = table("orders"), table("products")
        mine = fetch(select(o.c.item).where(o.c.order_id == order_id.strip(), o.c.customer_id == customer_id))
        if not mine:
            return {"found": False, "reason": "order_not_found"}
        matches, order_ref = fetch(select(p).where(p.c.item == mine[0]["item"])), order_id.strip()
    elif product.strip():
        matches = find_products(product)
    else:
        return {"found": False, "reason": "give_an_order_id_or_a_product"}
    if not matches:
        return {"found": False, "reason": "product_not_found"}
    if len(matches) > 1:
        return {"found": False, "reason": "several_products", "matches": [m["item"] for m in matches]}
    item = matches[0]
    return {
        "found": True,
        "item": item["item"],
        "category": item["category"],
        "image_url": item["image_url"],
        **({"order_id": order_ref} if order_ref else {}),
        "vendor": _vendor_card(item["vendor_id"]),
        **_rating(item["item"]),
    }


def vendor_products(vendor: str) -> dict:
    """What a vendor sells, with each product's rating. `vendor` is the vendor's name or part of it."""
    v, p, vendor = table("vendors"), table("products"), vendor.strip()
    named = fetch(select(v).where(func.lower(v.c.name) == vendor.lower())) or fetch(
        select(v).where(v.c.name.icontains(vendor, autoescape=True)).order_by(v.c.name).limit(5)
    )
    if not named:
        return {"found": False, "reason": "vendor_not_found"}
    if len(named) > 1:
        return {"found": False, "reason": "several_vendors", "matches": [x["name"] for x in named]}
    rows = fetch(select(p.c.item, p.c.category, p.c.image_url).where(p.c.vendor_id == named[0]["vendor_id"]).order_by(p.c.item))
    ratings = _ratings([r["item"] for r in rows])
    products = [{**r, **ratings.get(r["item"], {"rating_avg": None, "review_count": 0})} for r in rows]
    return {"found": True, "vendor": _vendor_card(named[0]["vendor_id"]), "total": len(products), "products": products[:8]}


def _first_name_initial(name: str) -> str:
    """"Fathima Shetty" becomes "Fathima S.": other customers' full names are not shown."""
    parts = name.split()
    return f"{parts[0]} {parts[-1][0]}." if len(parts) > 1 else name


def product_reviews(product: str, limit: int = 5) -> dict:
    """The star rating of a product and its latest reviews."""
    matches = find_products(product)
    if not matches:
        return {"found": False, "reason": "product_not_found"}
    if len(matches) > 1:
        return {"found": False, "reason": "several_products", "matches": [m["item"] for m in matches]}
    item, rv = matches[0], table("product_reviews")
    rows = fetch(
        select(rv.c.reviewer, rv.c.rating, rv.c.comment, rv.c.reviewed_on)
        .where(rv.c.item == item["item"])
        .order_by(rv.c.reviewed_on.desc(), rv.c.review_id.desc())
        .limit(max(1, min(limit, 10)))
    )
    return {
        "found": True,
        "item": item["item"],
        "image_url": item["image_url"],
        **_rating(item["item"]),
        "reviews": [
            {"reviewer": _first_name_initial(x["reviewer"]), "rating": x["rating"], "comment": x["comment"], "date": clean(x["reviewed_on"])}
            for x in rows
        ],
    }


# ---- vendor performance review (admin only) ----

_STATS_SQL = """
WITH refunded AS (
    SELECT order_id, sum(amount_inr) FILTER (WHERE status <> 'Rejected') AS amount, bool_or(status <> 'Rejected') AS counted
    FROM refunds GROUP BY order_id
)
SELECT v.vendor_id,
       count(DISTINCT p.item)                                                   AS products,
       count(o.order_id)                                                        AS orders,
       count(o.order_id) FILTER (WHERE o.status = 'Delivered')                  AS delivered,
       count(o.order_id) FILTER (WHERE o.status = 'Cancelled')                  AS cancelled,
       coalesce(sum(o.amount_inr) FILTER (WHERE o.status <> 'Cancelled'), 0)    AS revenue_inr,
       count(DISTINCT o.customer_id)                                            AS customers,
       count(o.order_id) FILTER (WHERE f.counted)                               AS refunded_orders,
       coalesce(sum(f.amount) FILTER (WHERE f.counted), 0)                      AS refunded_inr,
       count(o.order_id) FILTER (WHERE o.status = 'Delivered' AND o.delivered_date >= current_date - 90) AS delivered_recent,
       count(o.order_id) FILTER (WHERE o.status = 'Delivered' AND o.delivered_date <  current_date - 90
                                 AND o.delivered_date >= current_date - 180)    AS delivered_before
FROM vendors v
LEFT JOIN products p ON p.vendor_id = v.vendor_id
LEFT JOIN orders o ON o.item = p.item
LEFT JOIN refunded f ON f.order_id = o.order_id
GROUP BY v.vendor_id
"""


def _vendor_stats() -> dict[int, dict]:
    """The numbers for every vendor, in a few queries, so one vendor can be set against all the others."""
    from sqlalchemy import text

    with engine().connect() as con:
        stats = {int(r["vendor_id"]): clean_row(dict(r)) for r in con.execute(text(_STATS_SQL)).mappings()}
        for r in con.execute(
            text(
                """SELECT p.vendor_id, avg(x.rating) AS rating_avg, count(*) AS review_count
                   FROM product_reviews x JOIN products p ON p.item = x.item GROUP BY p.vendor_id"""
            )
        ).mappings():
            stats[int(r["vendor_id"])].update(rating_avg=round(float(r["rating_avg"]), 2), review_count=r["review_count"])
        for r in con.execute(
            text(
                """SELECT vendor_id, count(*) AS n FROM (
                       SELECT p.vendor_id, x.item FROM product_reviews x JOIN products p ON p.item = x.item
                       GROUP BY p.vendor_id, x.item HAVING avg(x.rating) < 3) t GROUP BY vendor_id"""
            )
        ).mappings():
            stats[int(r["vendor_id"])]["low_rated_products"] = r["n"]
        for r in con.execute(
            text(
                """SELECT vendor_id, count(*) AS repeat FROM (
                       SELECT p.vendor_id, o.customer_id FROM orders o JOIN products p ON p.item = o.item
                       WHERE o.status <> 'Cancelled' GROUP BY p.vendor_id, o.customer_id HAVING count(*) >= 2) t
                   GROUP BY vendor_id"""
            )
        ).mappings():
            stats[int(r["vendor_id"])]["repeat_customers"] = r["repeat"]
    total = sum(s["revenue_inr"] for s in stats.values()) or 1
    for s in stats.values():
        s.setdefault("rating_avg", None), s.setdefault("review_count", 0)
        s.setdefault("low_rated_products", 0), s.setdefault("repeat_customers", 0)
        s["refund_rate_pct"] = round(100 * s["refunded_orders"] / s["delivered"], 1) if s["delivered"] else None
        s["cancel_rate_pct"] = round(100 * s["cancelled"] / s["orders"], 1) if s["orders"] else None
        s["repeat_rate_pct"] = round(100 * s["repeat_customers"] / s["customers"], 1) if s["customers"] else None
        s["revenue_share_pct"] = round(100 * s["revenue_inr"] / total, 1)
    return stats


def _benchmark(stats: dict[int, dict]) -> dict:
    """The platform average of each measure, taken over the vendors that have a value for it."""

    def mean(key: str):
        values = [s[key] for s in stats.values() if s[key] is not None]
        return round(sum(values) / len(values), 1) if values else None

    return {k: mean(k) for k in ("refund_rate_pct", "cancel_rate_pct", "repeat_rate_pct", "rating_avg", "revenue_inr", "orders", "products")} | {
        "vendors": len(stats)
    }


def _verdict(value, avg, higher_is_better: bool, tolerance: float = 0.15) -> str:
    """"better", "worse" or "similar" against the platform average, with a 15 percent band counted as similar."""
    if value is None or avg in (None, 0):
        return "unknown"
    gap = (value - avg) / abs(avg)
    if abs(gap) <= tolerance:
        return "similar"
    return "better" if (gap > 0) == higher_is_better else "worse"


def _resolve_vendor(vendor: str) -> tuple[dict | None, dict | None]:
    v, vendor = table("vendors"), vendor.strip()
    found = fetch(select(v).where(func.lower(v.c.name) == vendor.lower())) or fetch(
        select(v).where(v.c.name.icontains(vendor, autoescape=True)).order_by(v.c.name).limit(5)
    )
    if not found:
        return None, {"found": False, "reason": "vendor_not_found"}
    if len(found) > 1:
        return None, {"found": False, "reason": "several_vendors", "matches": [x["name"] for x in found]}
    return found[0], None


def vendor_scorecard(vendor: str) -> dict:
    """Everything the admin needs to decide whether to keep a vendor: sales, products, customers, refunds, ratings,
    the trend, and each of these set against the other vendors. Facts only; the decision is not made here."""
    from sqlalchemy import text

    row, problem = _resolve_vendor(vendor)
    if problem:
        return problem
    vid = int(row["vendor_id"])
    stats = _vendor_stats()
    me, avg = stats[vid], _benchmark(stats)
    ranked = sorted(stats, key=lambda k: stats[k]["revenue_inr"], reverse=True)
    with engine().connect() as con:
        products = [
            clean_row(dict(r))
            for r in con.execute(
                text(
                    """SELECT p.item, count(o.order_id) FILTER (WHERE o.status <> 'Cancelled') AS orders,
                              coalesce(sum(o.amount_inr) FILTER (WHERE o.status <> 'Cancelled'), 0) AS revenue_inr,
                              count(f.refund_id) FILTER (WHERE f.status <> 'Rejected') AS refunds,
                              (SELECT round(avg(x.rating), 1) FROM product_reviews x WHERE x.item = p.item) AS rating_avg
                       FROM products p LEFT JOIN orders o ON o.item = p.item
                       LEFT JOIN refunds f ON f.order_id = o.order_id
                       WHERE p.vendor_id = :v GROUP BY p.item ORDER BY revenue_inr DESC"""
                ),
                {"v": vid},
            ).mappings()
        ]
        buyers = [
            clean_row(dict(r))
            for r in con.execute(
                text(
                    """SELECT o.customer_id, count(*) AS orders, sum(o.amount_inr) AS spent_inr,
                              count(f.refund_id) FILTER (WHERE f.status <> 'Rejected') AS refunds
                       FROM orders o JOIN products p ON p.item = o.item
                       LEFT JOIN refunds f ON f.order_id = o.order_id
                       WHERE p.vendor_id = :v AND o.status <> 'Cancelled'
                       GROUP BY o.customer_id ORDER BY spent_inr DESC"""
                ),
                {"v": vid},
            ).mappings()
        ]
        reasons = [
            clean_row(dict(r))
            for r in con.execute(
                text(
                    """SELECT f.reason, count(*) AS n FROM refunds f JOIN orders o ON o.order_id = f.order_id
                       JOIN products p ON p.item = o.item WHERE p.vendor_id = :v AND f.reason IS NOT NULL AND f.reason <> ''
                       GROUP BY f.reason ORDER BY n DESC LIMIT 5"""
                ),
                {"v": vid},
            ).mappings()
        ]
    revenue = me["revenue_inr"] or 1
    top3 = sum(b["spent_inr"] for b in buyers[:3])
    trend = None
    if me["delivered_before"]:
        trend = round(100 * (me["delivered_recent"] - me["delivered_before"]) / me["delivered_before"], 1)
    signals = [
        {"measure": "refund_rate_pct", "value": me["refund_rate_pct"], "platform_avg": avg["refund_rate_pct"], "verdict": _verdict(me["refund_rate_pct"], avg["refund_rate_pct"], False)},
        {"measure": "rating_avg", "value": me["rating_avg"], "platform_avg": avg["rating_avg"], "verdict": _verdict(me["rating_avg"], avg["rating_avg"], True, 0.05)},
        {"measure": "cancel_rate_pct", "value": me["cancel_rate_pct"], "platform_avg": avg["cancel_rate_pct"], "verdict": _verdict(me["cancel_rate_pct"], avg["cancel_rate_pct"], False)},
        {"measure": "repeat_rate_pct", "value": me["repeat_rate_pct"], "platform_avg": avg["repeat_rate_pct"], "verdict": _verdict(me["repeat_rate_pct"], avg["repeat_rate_pct"], True)},
        {"measure": "revenue_inr", "value": me["revenue_inr"], "platform_avg": avg["revenue_inr"], "verdict": _verdict(me["revenue_inr"], avg["revenue_inr"], True)},
    ]
    return {
        "found": True,
        "vendor": {k: row[k] for k in ("name", "city", "state", "email", "phone", "since_year", "specialty")},
        "totals": {k: me[k] for k in ("products", "orders", "delivered", "cancelled", "customers", "repeat_customers", "revenue_inr", "revenue_share_pct", "refunded_orders", "refunded_inr", "refund_rate_pct", "cancel_rate_pct", "repeat_rate_pct", "rating_avg", "review_count", "low_rated_products")},
        "revenue_rank": f"{ranked.index(vid) + 1} of {len(stats)}",
        "trend": {"delivered_last_90_days": me["delivered_recent"], "delivered_previous_90_days": me["delivered_before"], "change_pct": trend},
        "customer_concentration": {"top3_share_of_vendor_revenue_pct": round(100 * top3 / revenue, 1), "customers_with_2plus_refunds": sum(1 for b in buyers if b["refunds"] >= 2)},
        "top_products": products[:3],
        "weakest_products": sorted((p for p in products if p["rating_avg"] is not None), key=lambda p: p["rating_avg"])[:3],
        "products_never_sold": sum(1 for p in products if not p["orders"]),
        "refund_reasons": reasons,
        "platform_average": avg,
        "signals": signals,
        "not_available": ["profit margin or cost", "delivery time or late deliveries", "contract terms", "complaints other than refunds and reviews"],
    }


def compare_vendors() -> dict:
    """Every vendor side by side, best revenue first, with the platform average."""
    stats = _vendor_stats()
    names = {int(r["vendor_id"]): r["name"] for r in fetch(select(table("vendors").c.vendor_id, table("vendors").c.name))}
    keys = ("products", "orders", "customers", "revenue_inr", "revenue_share_pct", "refund_rate_pct", "cancel_rate_pct", "repeat_rate_pct", "rating_avg", "review_count", "low_rated_products")
    rows = [{"vendor": names[k], **{c: s[c] for c in keys}} for k, s in sorted(stats.items(), key=lambda kv: kv[1]["revenue_inr"], reverse=True)]
    return {"found": True, "vendors": rows, "platform_average": _benchmark(stats)}
