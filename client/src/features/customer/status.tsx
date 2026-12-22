import { Badge } from "@/components/ui/badge";

type Tone = "neutral" | "accent" | "success" | "warning" | "danger";

const ORDER: Record<string, Tone> = {
  Delivered: "success",
  Shipped: "accent",
  Cancelled: "neutral",
};
const REFUND: Record<string, Tone> = {
  Completed: "success",
  Processing: "accent",
  "Pending approval": "warning",
  Rejected: "danger",
};

export const OrderStatus = ({ status }: { status: string }) => (
  <Badge tone={ORDER[status] ?? "neutral"}>{status}</Badge>
);
export const RefundStatus = ({ status }: { status: string }) => (
  <Badge tone={REFUND[status] ?? "neutral"}>{status}</Badge>
);
export const Priority = ({ priority }: { priority: string }) => (
  <Badge tone={priority === "high" ? "danger" : "neutral"}>{priority}</Badge>
);
export const TICKET_TYPE: Record<string, string> = {
  complaint: "Complaint",
  human_agent: "Human agent",
};
