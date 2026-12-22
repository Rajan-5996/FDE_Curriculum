from sqlalchemy import select
from sqlalchemy.orm import Session

from module_10.api.customer.customer_schema import ProductOut, ReviewOut, VendorOut
from module_10.db.models import Product, ProductReview, Vendor


def products_for(db: Session, items: set[str]) -> list[ProductOut]:
    """Vendor, star average and reviews (newest first) for each named product. Names with no catalogue row are skipped."""
    if not items:
        return []
    products = db.scalars(select(Product).where(Product.item.in_(items)).order_by(Product.item)).all()
    vendors = {
        v.vendor_id: v
        for v in db.scalars(select(Vendor).where(Vendor.vendor_id.in_({p.vendor_id for p in products if p.vendor_id}))).all()
    }
    reviews: dict[str, list[ProductReview]] = {}
    for r in db.scalars(
        select(ProductReview)
        .where(ProductReview.item.in_(items))
        .order_by(ProductReview.reviewed_on.desc(), ProductReview.review_id.desc())
    ).all():
        reviews.setdefault(r.item, []).append(r)

    out = []
    for p in products:
        rs = reviews.get(p.item, [])
        v = vendors.get(p.vendor_id) if p.vendor_id else None
        out.append(
            ProductOut(
                item=p.item,
                category=p.category,
                image_url=p.image_url,
                vendor=VendorOut(
                    vendor_id=v.vendor_id, name=v.name, city=v.city, state=v.state, email=v.email,
                    phone=v.phone, since_year=v.since_year, specialty=v.specialty,
                )
                if v
                else None,
                rating_avg=round(sum(r.rating for r in rs) / len(rs), 1) if rs else None,
                review_count=len(rs),
                reviews=[
                    ReviewOut(review_id=r.review_id, reviewer=r.reviewer, rating=r.rating, comment=r.comment, reviewed_on=r.reviewed_on)
                    for r in rs
                ],
            )
        )
    return out
