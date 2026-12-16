"""Celery app and beat schedule for the background memory graph.

    uv run celery -A module_10.background.celery_app worker --loglevel=info --pool=solo   # Windows needs solo
    uv run celery -A module_10.background.celery_app beat --loglevel=info

Run exactly one beat process; run as many workers as you like.
"""

from celery import Celery

from module_10.config import MEMORY_UPDATE_MINUTES, REDIS_URL

app = Celery("module_10", broker=REDIS_URL, backend=REDIS_URL, include=["module_10.background.tasks"])

app.conf.update(
    task_serializer="json",
    result_serializer="json",
    accept_content=["json"],
    timezone="UTC",
    enable_utc=True,
    result_expires=3600,
    task_acks_late=True,  # a task lost with a crashed worker is redelivered (runs are safe to repeat)
    task_reject_on_worker_lost=True,
    worker_prefetch_multiplier=1,  # runs are long LLM calls: do not let one worker hoard them
    broker_connection_retry_on_startup=True,
    beat_schedule={
        "update-customer-memory": {
            "task": "module_10.background.tasks.update_all_memories",
            "schedule": MEMORY_UPDATE_MINUTES * 60.0,
            "options": {"expires": MEMORY_UPDATE_MINUTES * 60},  # a missed run is not worth running late
        },
    },
)
