"""Business logic for the health feature."""

from module_10.agent.inference import models
from module_10.api.health import health_repo
from module_10.api.health.health_schema import HealthResponse

SERVICE_NAME = "agent"


async def get_health() -> HealthResponse:
    up = await health_repo.gateway_is_up()
    return HealthResponse(
        status="ok" if up and models.ready else "degraded",
        service=SERVICE_NAME,
        gateway="up" if up else "down",
        models="loaded" if models.ready else "not_loaded",
    )
