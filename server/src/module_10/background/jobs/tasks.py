"""Celery tasks. `update_all_memories` is run by beat and fans out one `update_customer_memory` per customer."""

import asyncio
import logging

from celery import shared_task

from module_10.background.core.llm import gateway_llm
from module_10.background.graph import build_memory_graph
from module_10.background.jobs import repo
from module_10.event_loop import selector_loop

log = logging.getLogger(__name__)


@shared_task(name="module_10.background.jobs.tasks.update_all_memories")
def update_all_memories() -> int:
    customers = repo.customers_with_new_messages()
    for customer_id in customers:
        update_customer_memory.delay(customer_id)
    log.info("queued memory update for %d customers", len(customers))
    return len(customers)


@shared_task(
    name="module_10.background.jobs.tasks.update_customer_memory",
    autoretry_for=(Exception,),
    retry_backoff=True,
    retry_backoff_max=600,
    max_retries=3,
    soft_time_limit=300,
    time_limit=330,
)
def update_customer_memory(customer_id: str) -> bool:
    conversation = repo.load_new_conversation(customer_id)
    if not conversation.strip():
        return False
    state = {"customer_id": customer_id, "conversation": conversation, "profile": repo.load_profile(customer_id)}
    # psycopg cannot run on the Windows default event loop, so use the same loop as the API.
    with asyncio.Runner(loop_factory=selector_loop) as runner:
        result = runner.run(build_memory_graph(gateway_llm()).ainvoke(state))
    repo.save_profile(customer_id, result["new_profile"])
    return True
