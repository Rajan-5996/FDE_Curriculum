"""Data access for the health feature: probes the Bifrost gateway."""

import httpx

from module_10.config import BIFROST_URL


async def gateway_is_up(timeout: float = 2.0) -> bool:
    """True when the gateway answers at all (any non-5xx response)."""
    try:
        async with httpx.AsyncClient(timeout=timeout) as client:
            response = await client.get(f"{BIFROST_URL}/health")
        return response.status_code < 500
    except httpx.HTTPError:
        return False
