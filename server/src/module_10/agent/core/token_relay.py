"""Turn the agent's model tokens into the few events the chat UI needs.

The worker runs a deep agent inside a graph node, and a graph does not pass a nested graph's tokens up on its
own. So the worker reads the agent's token stream, runs each chunk through `TokenRelay.feed()` and writes the
resulting events to the graph's custom stream (see `api/chat/chat_stream.py`, which relays them as SSE):

- ("delta",  {"text"})        the next piece of the model's own words
- ("status", {"tool","label"}) the model started a tool call
- ("reset",  {})              the text shown so far came before a tool call, so it was not the reply

Tool results and the conversation summary never pass through here.
"""

from typing import Any

from langchain_core.messages import AIMessageChunk

from module_10.agent.core.output import text_of

# What the customer sees while a tool runs, keyed by the tool's name after the gateway prefix.
TOOL_LABELS = {
    "check_eligibility": "Checking if the order can be refunded",
    "request_refund": "Preparing your refund request",
    "refund_status": "Looking up your refunds",
    "order_status": "Looking up your orders",
    "search_policy": "Reading the refund policy",
    "create_ticket": "Preparing a support ticket",
    "vendor_details": "Looking up the vendor",
    "vendor_products": "Looking up the vendor's products",
    "product_reviews": "Reading the reviews",
    "vendor_scorecard": "Reviewing the vendor's performance",
    "compare_vendors": "Comparing the vendors",
}


def label_for(tool: str) -> str:
    return TOOL_LABELS.get(tool.rsplit("-", 1)[-1], "Working on it")


class TokenRelay:
    def __init__(self) -> None:
        self._shown_for: str | None = None  # id of the model message whose text is on screen

    def feed(self, chunk: Any) -> list[tuple[str, dict]]:
        if not isinstance(chunk, AIMessageChunk):
            return []
        events: list[tuple[str, dict]] = []
        for call in chunk.tool_call_chunks or []:
            if call.get("name"):
                if self._shown_for == chunk.id:
                    self._shown_for = None
                    events.append(("reset", {}))
                events.append(("status", {"tool": call["name"], "label": label_for(call["name"])}))
        if text := text_of(chunk.content):
            self._shown_for = chunk.id
            events.append(("delta", {"text": text}))
        return events
