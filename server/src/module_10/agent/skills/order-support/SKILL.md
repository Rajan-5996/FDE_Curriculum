---
name: order-support
description: Answer order tracking and delivery questions. Use when a customer asks where an order is, whether it shipped or was delivered, or wants their recent orders.
compatibility: Python 3.10+ with sqlalchemy and langchain-core; needs DATABASE_URL
metadata:
  include_tools: "order_status"
---

# Order support

## Steps
1. With an order ID, call `order_status(order_id)`.
2. Without one, call `order_status()` to list the latest 5 orders, then ask which one.
3. Reply from the result only.

## Status meanings

| status | Say |
|---|---|
| `Delivered` | It was delivered, with the date. |
| `Shipped` | It is on the way. Give no delivery date, as none is stored. |
| `Cancelled` | The order was cancelled. |

## Rules
- Never invent tracking numbers, courier names or dates.
- `found: false` means no such order on this account. Do not say whether it belongs to someone else.
- If the customer says a delivered item never arrived, offer a human agent.
