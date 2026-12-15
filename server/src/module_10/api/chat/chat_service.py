import asyncio
import logging
import uuid
from typing import Any

from fastapi import HTTPException

from module_10.api.chat import chat_repo
from module_10.api.chat.chat_schema import ChatRequest, ChatResponse
from module_10.config import CHAT_TIMEOUT_SECONDS

logger = logging.getLogger(__name__)


async def chat(graph: Any, body: ChatRequest) -> ChatResponse:
    thread_id = body.thread_id or uuid.uuid4().hex
    thread_key = f"{body.customer_id}:{thread_id}"
    try:
        result = await asyncio.wait_for(
            chat_repo.run_graph(graph, body.message, body.customer_id, thread_key),
            timeout=CHAT_TIMEOUT_SECONDS,
        )
    except TimeoutError:
        raise HTTPException(status_code=504, detail="The agent took too long to answer")
    except Exception:
        logger.exception("agent run failed")
        raise HTTPException(status_code=502, detail="The agent could not complete the request")
    return ChatResponse(
        thread_id=thread_id,
        reply=result["reply"],
        intent=result["intent"],
        intent_confidence=result["intent_confidence"],
        skill=result["skill"],
        tools=result["tools"],
    )
