from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

from module_10.api.chat.chat_schema import ID_PATTERN, PendingAction


class DecisionRequest(BaseModel):
    customer_id: str = Field(min_length=1, max_length=64, pattern=ID_PATTERN)
    thread_id: str = Field(min_length=1, max_length=64, pattern=ID_PATTERN)
    decision: Literal["approve", "reject"]
    message: str = Field(default="", max_length=500, description="Why it was rejected (optional)")


class PendingItem(BaseModel):
    """One conversation that is paused until an admin approves or rejects a tool call."""

    customer_id: str
    thread_id: str
    waiting_since: datetime | None = None
    pending: list[PendingAction]
