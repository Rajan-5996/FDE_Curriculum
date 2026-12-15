---
name: escalation
description: Raise a support ticket for complaints and hand over to a human. Use when a customer is unhappy, asks for a person or manager, or the issue cannot be solved by the agent.
compatibility: Python 3.10+ with sqlalchemy and langchain-core; needs DATABASE_URL
metadata:
  include_tools: "create_ticket"
---

# Escalation

## Steps
1. Acknowledge the problem in one sentence. Do not argue or blame.
2. For a complaint with no detail, ask once what happened.
3. Call `create_ticket(ticket_type, summary)`, where `ticket_type` is `complaint` or `human_agent`.
   The system pauses this call until the customer confirms it, so do not tell the customer a ticket exists
   before the tool returns.
4. Give the customer the `ticket_id`. If the result says the request was not approved (the customer cancelled), say no ticket was
   raised and that they can ask again any time; do not retry.

## Priority
Pass `priority="high"` for a wrong charge, repeated failures or a second complaint. Otherwise leave the default.

## Rules
- Do not promise compensation, refunds or a callback time.
- If the customer asks for a human, do not try to talk them out of it.
- One ticket per issue. If `existing` is true, share that ticket ID.
