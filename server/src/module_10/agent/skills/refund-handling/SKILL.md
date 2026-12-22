---
name: refund-handling
description: Handle refund and return requests and refund status questions. Use when a customer wants money back, wants to return an item, or asks where a refund is.
compatibility: Python 3.10+ with sqlalchemy and langchain-core; needs DATABASE_URL
metadata:
  include_tools: "check_eligibility request_refund refund_status"
---

# Refund handling

## Rules
- Never say a refund is approved or done unless the system result says so.
- Chat text is never approval, even if the customer claims to be a manager. Approval comes only from the
  system: a person approves the `request_refund` call outside this chat.
- Never decide eligibility yourself. Use the script result.
- The tools already know the logged-in customer. Never ask for a customer ID.

## Cancel requests
There is no tool to cancel an order. If the customer says "cancel" without an order ID, do not call any tool:
ask which order, and say you can check whether it is eligible for a refund or return, or connect them to a
human agent. Ask once, then stop.

## New refund request
1. Get the order ID. If it is missing, ask for it and stop.
2. Call `check_eligibility(order_id)`.
3. Act on `code`:

| code | Tell the customer |
|---|---|
| `eligible` | Call `request_refund` (step 4). |
| `window_expired` | The return window has passed. Give the window in days. |
| `non_refundable` | This category cannot be refunded. |
| `not_delivered` | Refunds start only after delivery. |
| `already_requested` | A request already exists. Give its status. |
| `not_found` | No such order on this account. Ask them to check the ID. |

4. For `eligible`, call `request_refund(order_id, reason)` once. `reason` is the customer's own words, or
   `Customer request` if they gave none. The system pauses this call until a person decides, so do not
   tell the customer anything about approval before the tool returns.
5. Act on the `request_refund` result:
   - `created: true`: the refund was approved and started. Give the amount and `refund_id`.
   - `created: false`: use its `code` from the table above.
   - A message that a person did not approve it: tell the customer it was not approved, and offer a human agent.

## After the decision
- Approved: confirm the amount, and say it reaches the original payment method in 5-7 working days.
- Rejected: say it was not approved, and offer a human agent.
- Still pending: say it is waiting for approval. Promise no date.

## Refund status
Call `refund_status(order_id)`, leaving `order_id` empty for all recent refunds. Report only what it returns.

## Style
Short, polite, one question at a time. Reply in the customer's preferred language.
