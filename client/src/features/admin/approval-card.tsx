"use client";

import { useState } from "react";
import { ActionSummary } from "@/features/approvals/action-summary";
import { DecisionButtons } from "@/features/approvals/decision-buttons";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { CheckIcon, ClockIcon, CrossIcon } from "@/components/ui/icons";
import type { ChatResponse, PendingAction } from "@/lib/types";

type Props = {
  customerId: string;
  threadId: string;
  waiting: string;
  actions: PendingAction[];
};

/** One refund waiting for an admin. After a decision it shows the outcome and what the agent replied. */
export function ApprovalCard({
  customerId,
  threadId,
  waiting,
  actions,
}: Props) {
  const [outcome, setOutcome] = useState<{
    decision: "approve" | "reject";
    reply: ChatResponse["reply"];
  } | null>(null);

  return (
    <Card className="animate-rise overflow-hidden">
      <div className="grid gap-5 p-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start sm:gap-8 sm:p-6">
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <Badge tone="neutral" className="font-mono">
              {customerId}
            </Badge>
            <span className="inline-flex items-center gap-1.5 text-xs text-faint">
              <ClockIcon /> {waiting}
            </span>
          </div>
          {actions.map((action, i) => (
            <ActionSummary key={i} action={action} />
          ))}
        </div>

        <div className="sm:w-64 sm:border-l sm:border-line sm:pl-8">
          {outcome ? (
            <div className="space-y-2" role="status">
              <Badge
                tone={outcome.decision === "approve" ? "success" : "danger"}
              >
                {outcome.decision === "approve" ? <CheckIcon /> : <CrossIcon />}
                {outcome.decision === "approve" ? "Approved" : "Rejected"}
              </Badge>
              <p className="text-[0.8125rem] leading-relaxed text-pretty text-subtle">
                {outcome.reply}
              </p>
            </div>
          ) : (
            <DecisionButtons
              threadId={threadId}
              customerId={customerId}
              approveLabel="Approve"
              rejectLabel="Reject"
              askReason
              onDone={(result, decision) =>
                setOutcome({ decision, reply: result.reply })
              }
            />
          )}
        </div>
      </div>
    </Card>
  );
}
