"""HTTP handlers for the health feature."""

from module_10.api.health import health_service
from module_10.api.health.health_schema import HealthResponse


async def get_health() -> HealthResponse:
    return await health_service.get_health()
