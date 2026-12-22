/** What the assistant did for the customer, in plain words. Unknown tools fall back to their name. */
const LABELS: Record<string, string> = {
  order_status: "Looked up your orders",
  check_eligibility: "Checked refund eligibility",
  request_refund: "Requested a refund",
  refund_status: "Checked your refund status",
  search_policy: "Searched the return policy",
  create_ticket: "Raised a support ticket",
  vendor_details: "Looked up the vendor",
};

export function activityLabel(tool: string): string {
  const name = tool.includes("-") ? tool.split("-").pop()! : tool;
  return LABELS[name] ?? name.replace(/_/g, " ");
}

/** The same events in the admin's voice: what the assistant did for a customer. */
const ADMIN_LABELS: Record<string, string> = {
  order_status: "Looked up their orders",
  check_eligibility: "Checked refund eligibility",
  request_refund: "Requested a refund",
  refund_status: "Checked their refund status",
  search_policy: "Searched the return policy",
  create_ticket: "Raised a support ticket",
  vendor_details: "Looked up a vendor",
  vendor_scorecard: "Reviewed a vendor's performance",
  compare_vendors: "Compared the vendors",
  vendor_products: "Looked up a vendor's products",
  product_reviews: "Read product reviews",
};

export function adminActivityLabel(tool: string): string {
  const name = tool.includes("-") ? tool.split("-").pop()! : tool;
  return ADMIN_LABELS[name] ?? name.replace(/_/g, " ");
}
