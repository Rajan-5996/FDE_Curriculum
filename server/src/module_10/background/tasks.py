"""Celery tasks. `update_all_memories` is run by beat and fans out one `update_customer_memory` per customer."""

import asyncio
import logging

from celery import shared_task
from langchain_openai import ChatOpenAI

from module_10.background.graph import build_memory_graph
from module_10.config import BIFROST_API_KEY, BIFROST_MODEL, BIFROST_URL
from module_10.event_loop import selector_loop

log = logging.getLogger(__name__)


def _llm() -> ChatOpenAI:
    return ChatOpenAI(
        model=BIFROST_MODEL,
        base_url=f"{BIFROST_URL}/openai",
        api_key=BIFROST_API_KEY,
        default_headers={"x-bf-vk": BIFROST_API_KEY},
        temperature=0,
        timeout=120,
        max_retries=1,
    )


def customers_with_new_messages() -> list[str]:
    """TODO: ids of customers who chatted since their profile was last updated."""
    return []


def load_new_conversation(customer_id: str) -> str:
    """TODO: the customer's new messages as plain text, already de-duplicated."""
    return ""


def load_profile(customer_id: str) -> dict:
    """TODO: the saved profile, {} for a first run."""
    return {}


def save_profile(customer_id: str, profile: dict) -> None:
    """TODO: save the profile and the time of this run."""


@shared_task(name="module_10.background.tasks.update_all_memories")
def update_all_memories() -> int:
    customers = customers_with_new_messages()
    for customer_id in customers:
        update_customer_memory.delay(customer_id)
    log.info("queued memory update for %d customers", len(customers))
    return len(customers)


@shared_task(
    name="module_10.background.tasks.update_customer_memory",
    autoretry_for=(Exception,),
    retry_backoff=True,
    retry_backoff_max=600,
    max_retries=3,
    soft_time_limit=300,
    time_limit=330,
)
def update_customer_memory(customer_id: str) -> bool:
    conversation = load_new_conversation(customer_id)
    if not conversation.strip():
        return False
    state = {"customer_id": customer_id, "conversation": conversation, "profile": load_profile(customer_id)}
    # psycopg cannot run on the Windows default event loop, so use the same loop as the API.
    with asyncio.Runner(loop_factory=selector_loop) as runner:
        result = runner.run(build_memory_graph(_llm()).ainvoke(state))
    save_profile(customer_id, result["new_profile"])
    return True
