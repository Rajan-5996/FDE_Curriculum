from fastapi import HTTPException
from starlette.concurrency import run_in_threadpool

from module_10.api.admin import admin_service, lineage_service
from module_10.api.admin.lineage_schema import AdminVendor, CustomerLineage, VendorLineage
from module_10.api.admin.admin_schema import AdminOverview


async def get_overview() -> AdminOverview:
    return await run_in_threadpool(admin_service.overview)


async def get_customer(customer_id: str) -> CustomerLineage:
    found = await run_in_threadpool(lineage_service.customer_lineage, customer_id)
    if found is None:
        raise HTTPException(status_code=404, detail="No such customer")
    return found


async def get_vendors() -> list[AdminVendor]:
    return await run_in_threadpool(lineage_service.vendors)


async def get_vendor(vendor_id: int) -> VendorLineage:
    found = await run_in_threadpool(lineage_service.vendor_lineage, vendor_id)
    if found is None:
        raise HTTPException(status_code=404, detail="No such vendor")
    return found
