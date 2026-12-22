from fastapi import HTTPException, Request
from starlette.concurrency import run_in_threadpool

from module_10.api.customer import customer_service
from module_10.api.customer.customer_schema import Overview


async def get_overview(request: Request) -> Overview:
    result = await run_in_threadpool(customer_service.overview, request.state.user.customer_id)
    if result is None:
        raise HTTPException(status_code=404, detail="No customer record for this login")
    return result
