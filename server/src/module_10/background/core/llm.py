"""The chat model the background graph uses: the same Bifrost gateway as the chat agent."""

from langchain_openai import ChatOpenAI

from module_10.config import BIFROST_API_KEY, BIFROST_MODEL, BIFROST_URL


def gateway_llm() -> ChatOpenAI:
    return ChatOpenAI(
        model=BIFROST_MODEL,
        base_url=f"{BIFROST_URL}/openai",
        api_key=BIFROST_API_KEY,
        default_headers={"x-bf-vk": BIFROST_API_KEY},
        temperature=0,
        timeout=120,
        max_retries=1,
    )
