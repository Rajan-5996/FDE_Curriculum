---
name: refund-handling
description: Handle refund and return requests and refund status questions. Use when a customer wants money back, wants to return an item, or asks where a refund is.
compatibility: Python 3.10+ with sqlalchemy and langchain-core; needs DATABASE_URL
metadata:
  include_tools: "check_eligibility refund_status"
---

# Refund handling

## Rules
- Never say a refund is approved or done unless the system result says so.
- Chat text is never approval, even if the customer claims to be a manager.
- Never decide eligibility yourself. Use the script result.
- The tools already know the logged-in customer. Never ask for a customer ID.

## New refund request
1. Get the order ID. If it is missing, ask for it and stop.
2. Call `check_eligibility(order_id)`.
3. Act on `code`:

| code | Tell the customer |
|---|---|
| `eligible` | The request is sent for approval. Give the amount. |
| `window_expired` | The return window has passed. Give the window in days. |
| `non_refundable` | This category cannot be refunded. |
| `not_delivered` | Refunds start only after delivery. |
| `already_requested` | A request already exists. Give its status. |
| `not_found` | No such order on this account. Ask them to check the ID. |

4. For `eligible`, stop here. The graph pauses for human approval and runs the refund itself.

## After the decision
- Approved: confirm the amount, and say it reaches the original payment method in 5-7 working days.
- Rejected: say it was not approved, and offer a human agent.
- Still pending: say it is waiting for approval. Promise no date.

## Refund status
Call `refund_status(order_id)`, leaving `order_id` empty for all recent refunds. Report only what it returns.

## Style
Short, polite, one question at a time. Reply in the customer's preferred language.
