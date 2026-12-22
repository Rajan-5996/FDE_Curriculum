from module_10.api.admin import admin_controller
from module_10.api.admin.admin_schema import AdminOverview
from module_10.api.admin.lineage_schema import AdminVendor, CustomerLineage, VendorLineage
from module_10.auth.guards import require_admin
from module_10.lib.route import Route, RouteModule

admin_routes = RouteModule(
    prefix="/admin",
    tags=["admin"],
    routes=[
        Route(
            method="GET",
            path="/overview",
            controller=admin_controller.get_overview,
            response_model=AdminOverview,
            summary="Every customer's refunds, tickets and activity, for admins",
            middleware=[require_admin],
        ),
        Route(
            method="GET",
            path="/customers/{customer_id}",
            controller=admin_controller.get_customer,
            response_model=CustomerLineage,
            summary="One customer's lineage: orders, products, vendors, refunds and tickets",
            middleware=[require_admin],
        ),
        Route(
            method="GET",
            path="/vendors",
            controller=admin_controller.get_vendors,
            response_model=list[AdminVendor],
            summary="Every vendor with its products, customers, sales and refund figures",
            middleware=[require_admin],
        ),
        Route(
            method="GET",
            path="/vendors/{vendor_id}",
            controller=admin_controller.get_vendor,
            response_model=VendorLineage,
            summary="One vendor's lineage: products, the customers who bought them, orders and refunds",
            middleware=[require_admin],
        ),
    ],
)
