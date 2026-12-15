"""Graph state shared by the three nodes."""

from langgraph.graph import MessagesState


class AgentState(MessagesState):
    """`messages` (from MessagesState) holds the conversation; the rest is set along the way."""

    customer_id: str
    user_message: str
    intent: str
    intent_confidence: float
    intent_scores: dict[str, float]
    skill: str
    skill_prompt: str
    tools: list[str]
    reply: str
    output: dict
    usage: dict
    summary: str
