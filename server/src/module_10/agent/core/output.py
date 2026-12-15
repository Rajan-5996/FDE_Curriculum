from typing import Literal

from pydantic import BaseModel, Field

Status = Literal[
    "answered",
    "needs_more_info",
    "refund_eligible",
    "refund_refused",
    "ticket_created",
    "declined",
    "needs_human",
]


class WorkerOutput(BaseModel):
    """The final answer to the customer. Always finish by returning this."""

    reply: str = Field(
        description="The message shown to the customer: short, polite, in the customer's language."
    )
    status: Status = Field(
        description=(
            "answered: a question was answered or a lookup was reported. "
            "needs_more_info: you asked the customer for something, such as an order number. "
            "refund_eligible: the eligibility check said the order can be refunded. "
            "refund_refused: the order cannot be refunded or a refund already exists. "
            "ticket_created: a support ticket was raised. "
            "declined: the request is out of scope or was refused. "
            "needs_human: you could not finish and a person must follow up."
        )
    )
    order_id: str | None = Field(
        default=None, description="The order the answer is about, if there is one."
    )
    ticket_id: str | None = Field(
        default=None, description="The ticket id returned by the ticket tool, if one was raised."
    )
    amount_inr: float | None = Field(
        default=None, description="The refund or order amount in rupees, if it was reported."
    )


class Usage(BaseModel):
    input_tokens: int = 0
    cached_tokens: int = 0
    output_tokens: int = 0
