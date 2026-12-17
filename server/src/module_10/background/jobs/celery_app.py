"""Celery app and beat schedule for the background memory graph.

    uv run celery -A module_10.background.jobs.celery_app worker --loglevel=info --pool=solo   # Windows needs solo
    uv run celery -A module_10.background.jobs.celery_app beat --loglevel=info

Run exactly one beat process; run as many workers as you like.
"""

from celery import Celery
from celery.schedules import crontab

from module_10.config import REDIS_URL

app = Celery("module_10", broker=REDIS_URL, backend=REDIS_URL, include=["module_10.background.jobs.tasks"])

app.conf.update(
    task_serializer="json",
    result_serializer="json",
    accept_content=["json"],
    timezone="UTC",
    enable_utc=True,
    result_expires=3600,
    task_acks_late=True,
    task_reject_on_worker_lost=True,
    worker_prefetch_multiplier=1,
    broker_connection_retry_on_startup=True,
    beat_schedule={
        "update-customer-memory": {
            "task": "module_10.background.jobs.tasks.update_all_memories",
            "schedule": crontab(minute="*/5"),
            "options": {"expires": 300},
        },
    },
)
