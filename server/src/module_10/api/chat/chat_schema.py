from pydantic import BaseModel, Field

from module_10.agent.core.output import Status, Usage

ID_PATTERN = r"^[A-Za-z0-9_-]+$"


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=2000)
    customer_id: str = Field(min_length=1, max_length=64, pattern=ID_PATTERN)
    thread_id: str | None = Field(default=None, min_length=1, max_length=64, pattern=ID_PATTERN)


class ChatResponse(BaseModel):
    thread_id: str
    reply: str
    intent: str
    intent_confidence: float
    skill: str
    tools: list[str]
    status: Status
    order_id: str | None = None
    ticket_id: str | None = None
    amount_inr: float | None = None
    usage: Usage
