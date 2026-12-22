"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { decide } from "@/features/approvals/actions";
import { Button } from "@/components/ui/button";
import { CheckIcon, CrossIcon } from "@/components/ui/icons";
import type { ChatResponse } from "@/lib/types";

type Props = {
  threadId: string;
  /** admins name the customer; customers leave it out */
  customerId?: string;
  approveLabel: string;
  rejectLabel: string;
  /** ask for a reason before rejecting (admins) */
  askReason?: boolean;
  onDone?: (result: ChatResponse, decision: "approve" | "reject") => void;
};

/** Approve and reject for one paused request. Used by the customer (tickets) and the admin (refunds). */
export function DecisionButtons({
  threadId,
  customerId,
  approveLabel,
  rejectLabel,
  askReason,
  onDone,
}: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState<"approve" | "reject" | null>(null);
  const [reasonOpen, setReasonOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function submit(decision: "approve" | "reject") {
    setBusy(decision);
    setError(null);
    const result = await decide({
      threadId,
      customerId,
      decision,
      message: decision === "reject" ? reason : undefined,
    });
    if (result.ok) {
      onDone?.(result.data, decision);
      router.refresh();
      return;
    }
    if (result.code === "unauthorized") {
      router.push("/login");
      return;
    }
    setError(result.error);
    setBusy(null);
    if (result.code === "busy") router.refresh();
  }

  return (
    <div className="space-y-3">
      {askReason && reasonOpen && (
        <div className="space-y-1.5">
          <label
            htmlFor={`reason-${threadId}`}
            className="block text-[0.8125rem] font-medium"
          >
            Reason for rejecting{" "}
            <span className="font-normal text-subtle">
              (optional, the customer may see it)
            </span>
          </label>
          <textarea
            id={`reason-${threadId}`}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={500}
            rows={2}
            autoFocus
            className="w-full resize-none rounded-xl border border-line-strong bg-surface px-3.5 py-2.5 text-sm outline-none transition-[border-color,box-shadow] focus:border-accent focus:shadow-[0_0_0_4px_color-mix(in_oklab,var(--accent)_18%,transparent)]"
            placeholder="For example: the item was already returned"
          />
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {askReason && !reasonOpen ? (
          <Button
            size="sm"
            variant="danger"
            onClick={() => setReasonOpen(true)}
            disabled={busy !== null}
          >
            <CrossIcon /> {rejectLabel}
          </Button>
        ) : (
          <Button
            size="sm"
            variant="danger"
            onClick={() => submit("reject")}
            loading={busy === "reject"}
            disabled={busy !== null}
          >
            <CrossIcon />{" "}
            {askReason ? `Confirm ${rejectLabel.toLowerCase()}` : rejectLabel}
          </Button>
        )}
        <Button
          size="sm"
          onClick={() => submit("approve")}
          loading={busy === "approve"}
          disabled={busy !== null}
        >
          <CheckIcon /> {approveLabel}
        </Button>
      </div>

      {error && (
        <p role="alert" className="text-[0.8125rem] text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
