import json
from typing import Any, Literal

from langchain_core.messages import AIMessage, BaseMessage, ToolMessage
from pydantic import BaseModel

Status = Literal[
    "answered",
    "needs_more_info",
    "refund_eligible",
    "refund_refused",
    "ticket_created",
    "declined",
    "needs_human",
]


class ImageRef(BaseModel):
    """A product picture the answer is about: taken from the tools' results, never written by the model."""

    item: str
    image_url: str
    order_id: str | None = None


MAX_IMAGES = 6


class WorkerOutput(BaseModel):
    """What the API reports about a finished turn. The reply is the model's own plain text (so it can stream);
    the rest is read from the tool results by `outcome_from`, not asked of the model."""

    reply: str
    status: Status
    order_id: str | None = None
    ticket_id: str | None = None
    amount_inr: float | None = None
    images: list[ImageRef] = []


class Usage(BaseModel):
    input_tokens: int = 0
    cached_tokens: int = 0
    output_tokens: int = 0


def text_of(content: Any) -> str:
    """The text of a message body: a plain string, or the text blocks of a list body."""
    if isinstance(content, str):
        return content
    if isinstance(content, list):
        return "".join(
            b if isinstance(b, str) else b.get("text", "") for b in content if isinstance(b, (str, dict))
        )
    return ""


def _tool_data(message: ToolMessage) -> dict:
    """A tool's JSON result as a dict ({} when it was not JSON, such as an error or a refusal message)."""
    try:
        data = json.loads(text_of(message.content))
    except ValueError:
        return {}
    return data if isinstance(data, dict) else {}


def _images(data: dict, order_id: str | None) -> list[ImageRef]:
    """Pictures in one tool result: on the result itself, or on each order, refund or product it lists."""
    found = []
    for row in [data, *(data.get("orders") or []), *(data.get("refunds") or []), *(data.get("products") or [])]:
        if isinstance(row, dict) and row.get("image_url") and row.get("item"):
            found.append(ImageRef(item=row["item"], image_url=row["image_url"], order_id=row.get("order_id") or order_id))
    return found


def outcome_from(messages: list[BaseMessage], reply: str, intent: str) -> WorkerOutput:
    """Work out status, order, ticket and amount of a turn from the tools the agent called and their results."""
    calls = {c["id"]: c for m in messages if isinstance(m, AIMessage) for c in m.tool_calls}
    status: Status | None = None
    order_id = ticket_id = amount = None
    used_tool = False
    images: dict[str, ImageRef] = {}  # one picture per product, in the order the tools returned them
    for m in messages:
        if not isinstance(m, ToolMessage):
            continue
        used_tool = True
        name = (calls.get(m.tool_call_id) or {}).get("name", m.name or "").rsplit("-", 1)[-1]
        args = (calls.get(m.tool_call_id) or {}).get("args", {})
        data = _tool_data(m)
        for image in _images(data, args.get("order_id")):
            images.setdefault(image.item, image)
        order_id = data.get("order_id") or args.get("order_id") or order_id
        amount = data.get("amount_inr", amount)
        if name == "create_ticket" and data.get("ticket_id"):
            ticket_id, status = data["ticket_id"], "ticket_created"
        elif name == "check_eligibility" and status != "ticket_created":
            status = "refund_eligible" if data.get("code") == "eligible" else "refund_refused"
        elif name == "request_refund" and status != "ticket_created":
            status = "refund_eligible" if data.get("created") else "refund_refused"
    if not reply.strip():
        return WorkerOutput(reply=reply, status="needs_human", order_id=order_id)
    shown = list(images.values())[:MAX_IMAGES]
    if status is None:
        asks = reply.rstrip().endswith("?") and not used_tool  # after a lookup, a closing "anything else?" is not a question
        status = "declined" if intent == "out_of_scope" else "needs_more_info" if asks else "answered"
    return WorkerOutput(
        reply=reply, status=status, order_id=order_id, ticket_id=ticket_id,
        amount_inr=float(amount) if isinstance(amount, (int, float)) else None, images=shown,
    )
