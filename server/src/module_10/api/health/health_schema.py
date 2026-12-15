"""Response schema for the health feature."""

from typing import Literal

from pydantic import BaseModel


class HealthResponse(BaseModel):
    status: Literal["ok", "degraded"]
    service: str
    gateway: Literal["up", "down"]
    models: Literal["loaded", "not_loaded"]
