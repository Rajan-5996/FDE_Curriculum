"""Chat node: calls the model through the Bifrost gateway."""

from langchain_core.messages import SystemMessage
from langchain_openai import ChatOpenAI
from langgraph.graph import MessagesState

from module_10.agent.system_prompt import SYSTEM_PROMPT
from module_10.config import BIFROST_API_KEY, BIFROST_MODEL, BIFROST_URL


def get_llm() -> ChatOpenAI:
    """Chat model that talks to Bifrost's OpenAI-compatible endpoint."""
    return ChatOpenAI(
        model=BIFROST_MODEL,
        base_url=f"{BIFROST_URL}/openai",
        api_key=BIFROST_API_KEY,
        default_headers={"x-bf-vk": BIFROST_API_KEY},
    )


def chat(state: MessagesState) -> dict:
    """Call the model with the conversation so far and append its reply."""
    reply = get_llm().invoke([SystemMessage(SYSTEM_PROMPT), *state["messages"]])
    return {"messages": [reply]}
