from starlette.concurrency import run_in_threadpool

from module_10.api.admin import admin_service
from module_10.api.admin.admin_schema import AdminOverview


async def get_overview() -> AdminOverview:
    return await run_in_threadpool(admin_service.overview)
