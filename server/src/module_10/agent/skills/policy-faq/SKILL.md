---
name: policy-faq
description: Answer general questions about return and refund rules, windows, conditions and timelines. Use when the customer asks how something works and is not yet requesting a refund.
compatibility: Python 3.10+ with sqlalchemy and langchain-core; needs DATABASE_URL
metadata:
  include_tools: "search_policy"
---

# Policy questions

## Steps
1. Call `search_policy(query)` with the customer's question.
2. Answer using only `rules` and `faq` from the result.
3. If neither covers the question, say you are not sure and offer a human agent.

## Rules
- Do not guess windows, fees or timelines.
- A policy answer is not an eligibility decision. For a specific order, ask if they want to raise a refund request.
- Keep answers to two or three sentences.
