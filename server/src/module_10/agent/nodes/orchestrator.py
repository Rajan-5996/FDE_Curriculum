"""Orchestrator node: reads the customer message and sets the state. No model, no agent."""

from langchain_core.messages import HumanMessage
from langchain_core.runnables import RunnableConfig

from module_10.agent.core.state import AgentState


async def orchestrator(state: AgentState, config: RunnableConfig) -> dict:
    last_human = next((m for m in reversed(state["messages"]) if isinstance(m, HumanMessage)), None)
    if last_human is None:
        raise ValueError("no customer message in state")
    text = last_human.content if isinstance(last_human.content, str) else str(last_human.content)
    return {
        "user_message": text.strip(),
        "customer_id": (config.get("configurable") or {}).get("customer_id", ""),
        "role": (config.get("configurable") or {}).get("role", "user"),
        "intent": "",
        "intent_confidence": 0.0,
        "intent_scores": {},
        "skill": "",
        "skill_prompt": "",
        "tools": [],
        "reply": "",
        "output": {},
        "usage": {},
    }
