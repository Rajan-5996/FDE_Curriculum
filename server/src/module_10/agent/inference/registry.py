"""Global model registry. Laya is loaded once, when the app lifespan starts, and shared.

    @asynccontextmanager
    async def lifespan(app):
        async with load_models():
            yield
"""

import asyncio
import logging
import time
from contextlib import asynccontextmanager

from module_10.agent.config import load_intent_config
from module_10.agent.inference.laya import LayaModel

logger = logging.getLogger(__name__)


class Models:
    """Holds the loaded models. Nodes read them from the module-level `models`."""

    laya: LayaModel | None = None

    @property
    def ready(self) -> bool:
        return self.laya is not None

    def require_laya(self) -> LayaModel:
        if self.laya is None:
            raise RuntimeError("Laya is not loaded: run inside load_models()")
        return self.laya


models = Models()


def _timed(name: str, build):
    started = time.perf_counter()
    model = build()
    logger.info("%s loaded in %.1fs", name, time.perf_counter() - started)
    return model


@asynccontextmanager
async def load_models():
    """Load Laya in a worker thread and release it on exit."""
    intent_config = load_intent_config()
    models.laya = await asyncio.to_thread(_timed, "laya", lambda: LayaModel(intent_config))
    try:
        yield models
    finally:
        models.laya = None
