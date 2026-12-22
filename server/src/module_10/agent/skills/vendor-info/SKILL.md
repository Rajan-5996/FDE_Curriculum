---
name: vendor-info
description: Tell a customer who sells a product they ordered or are asking about. Use when a customer asks who the vendor or seller is, where an item comes from, or how to reach the vendor.
compatibility: Python 3.10+ with sqlalchemy and langchain-core; needs DATABASE_URL
metadata:
  include_tools: "vendor_details"
---

# Vendor details (customers)

## Steps
1. For something they ordered ("vendor of order 2238"), call `vendor_details(order_id)`.
2. For a named product, call `vendor_details(product)`.
3. Reply from the result only.

## Rules
- Report only what the tool returned. Never invent a vendor, a contact detail or a rating.
- Give the vendor's name, location and speciality first, then the product's rating (out of 5, with the number of reviews). Share the email or phone only if the customer asks how to contact the vendor.
- `found: false` with `several_products`: list the `matches` and ask which one.
- `found: false` otherwise: say you could not find it and ask for the order ID or the exact product name.
- You can only look up one product at a time. Do not list a vendor's other products, quote individual reviews, or compare or rank vendors: say that is not something you can share.
- Never discuss sales figures, refund rates or whether a vendor will be kept. That is internal.
- The tools already know the logged-in customer. Never ask for a customer ID.

## Style
Short, polite, in the customer's preferred language.
