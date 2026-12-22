from typing import Literal

from pydantic import BaseModel, Field

from module_10.agent.core.output import ImageRef, Status, Usage

ID_PATTERN = r"^[A-Za-z0-9_-]+$"

ChatStatus = Status | Literal["pending_approval"]


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=2000)
    thread_id: str | None = Field(default=None, min_length=1, max_length=64, pattern=ID_PATTERN)


class PendingAction(BaseModel):
    """A tool call that is paused until a person approves, edits or rejects it."""

    tool: str
    args: dict = {}
    description: str = ""
    approver: str = ""  


class ChatResponse(BaseModel):
    thread_id: str
    reply: str
    intent: str
    intent_confidence: float
    skill: str
    tools: list[str]
    status: ChatStatus
    order_id: str | None = None
    ticket_id: str | None = None
    amount_inr: float | None = None
    usage: Usage
    images: list[ImageRef] = []  # product pictures from the tools' results, for the UI to show with the reply
    pending_approval: list[PendingAction] = []
