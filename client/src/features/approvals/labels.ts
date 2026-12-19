import type { PendingAction } from "@/lib/types";

const TOOL_LABELS: Record<string, string> = {
  "refund_agent-request_refund": "Refund request",
  "refund_agent-create_ticket": "Support ticket",
};

export function toolLabel(tool: string): string {
  return TOOL_LABELS[tool] ?? tool.replace(/^.*-/, "").replace(/_/g, " ");
}

/** The arguments of a paused call as readable "label: value" lines. */
export function describeAction(
  action: PendingAction,
): Array<[label: string, value: string]> {
  const a = action.args;
  const text = (v: unknown) =>
    v === undefined || v === null || v === "" ? undefined : String(v);
  const rows: Array<[string, string | undefined]> = action.tool.endsWith(
    "request_refund",
  )
    ? [
        ["Order", text(a.order_id) && `#${text(a.order_id)}`],
        ["Reason", text(a.reason)],
      ]
    : [
        ["Type", text(a.ticket_type)?.replace("_", " ")],
        ["Priority", text(a.priority)],
        ["Summary", text(a.summary)],
      ];
  return rows.filter((r): r is [string, string] => r[1] !== undefined);
}
