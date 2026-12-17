"""State of the background memory graph. One run handles one customer."""

from typing import TypedDict


class MemoryState(TypedDict, total=False):
    # input
    customer_id: str
    conversation: str  # the customer's new messages, already de-duplicated, as plain text
    profile: dict  # the profile saved so far ({} for a first run)
    # set by the nodes
    passages: list[str]  # rag: earlier facts and episodes related to the conversation
    summary: str  # summariser: short summary of the conversation
    # output
    new_profile: dict  # profile node: the updated profile
