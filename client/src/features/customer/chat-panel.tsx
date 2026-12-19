"use client";

import { useRouter } from "next/navigation";
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { ActionSummary } from "@/features/approvals/action-summary";
import { DecisionButtons } from "@/features/approvals/decision-buttons";
import { sendMessage } from "@/features/customer/actions";
import { Markdown } from "@/features/customer/markdown";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  ClockIcon,
  PlusIcon,
  SendIcon,
  SparkIcon,
} from "@/components/ui/icons";
import { cn } from "@/lib/cn";
import type { ChatResponse, PendingAction } from "@/lib/types";

type Message = {
  id: number;
  from: "you" | "assistant";
  text: string;
  error?: boolean;
};

const SUGGESTIONS = [
  "Show me my recent orders",
  "What is the status of my refunds?",
  "Is my last order eligible for a refund?",
  "What is your refund policy?",
];

export function ChatPanel() {
  const router = useRouter();
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [threadId, setThreadId] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [waiting, setWaiting] = useState<PendingAction[] | null>(null);
  const nextId = useRef(1);
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scroller.current?.scrollTo({
      top: scroller.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages, busy, waiting]);

  const add = (from: Message["from"], text: string, error = false) =>
    setMessages((m) => [...m, { id: nextId.current++, from, text, error }]);

  async function send(text: string) {
    const message = text.trim();
    if (!message || busy) return;
    setDraft("");
    add("you", message);
    setBusy(true);
    const result = await sendMessage({ message, threadId });
    setBusy(false);

    if (!result.ok) {
      if (result.code === "unauthorized") return router.push("/login");
      return add("assistant", result.error, true);
    }
    setThreadId(result.data.thread_id);
    add("assistant", result.data.reply);
    setWaiting(
      result.data.status === "pending_approval"
        ? result.data.pending_approval
        : null,
    );
    router.refresh(); // the side panel lists what is waiting
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void send(draft);
  }
  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void send(draft);
    }
  }

  function decided(result: ChatResponse) {
    add("assistant", result.reply);
    setWaiting(null);
  }

  const forYou = waiting?.every((a) => a.approver === "user") ?? false;

  return (
    <Card className="flex h-[min(46rem,calc(100dvh-14rem))] min-h-[30rem] flex-col overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5">
        <div className="flex items-center gap-3">
          <span className="inline-flex size-9 items-center justify-center rounded-xl bg-accent/12 text-lg text-accent-strong">
            <SparkIcon />
          </span>
          <div className="leading-tight">
            <p className="text-[15px] font-semibold tracking-tight">
              Assistant
            </p>
            <p className="flex items-center gap-1.5 text-xs text-subtle">
              <span className="size-1.5 rounded-full bg-success" /> Online
            </p>
          </div>
        </div>
        {messages.length > 0 && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setMessages([]);
              setThreadId(undefined);
              setWaiting(null);
            }}
          >
            <PlusIcon /> New chat
          </Button>
        )}
      </div>

      <div
        ref={scroller}
        className="scroll-soft flex-1 space-y-5 overflow-y-auto px-5 py-6"
        aria-live="polite"
        aria-label="Conversation"
      >
        {messages.length === 0 ? (
          <div className="mx-auto flex h-full max-w-md flex-col items-center justify-center gap-6 text-center">
            <span className="inline-flex size-14 items-center justify-center rounded-2xl bg-accent/12 text-2xl text-accent-strong">
              <SparkIcon />
            </span>
            <div className="space-y-1.5">
              <h2 className="text-xl font-semibold tracking-tight">
                How can I help today?
              </h2>
              <p className="text-sm text-pretty text-subtle">
                Ask about an order or a refund, or raise a request. I&apos;ll
                ask you to confirm anything that changes your account.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => void send(s)}
                  className="rounded-full border border-line-strong bg-surface px-3.5 py-2 text-[13px] text-fg transition-colors hover:border-accent hover:bg-accent/8"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((m) => (
            <div
              key={m.id}
              className={cn(
                "flex animate-rise",
                m.from === "you" && "justify-end",
              )}
            >
              <div
                className={cn(
                  "max-w-[85%] rounded-2xl px-4 py-3 sm:max-w-[75%]",
                  m.from === "you"
                    ? "rounded-br-md bg-accent text-accent-fg"
                    : "rounded-bl-md border border-line bg-muted",
                  m.error && "border-danger/30 bg-danger/8 text-danger",
                )}
              >
                {m.from === "you" ? (
                  <p className="whitespace-pre-wrap text-[15px] leading-relaxed">
                    {m.text}
                  </p>
                ) : (
                  <Markdown text={m.text} />
                )}
              </div>
            </div>
          ))
        )}

        {busy && (
          <div
            className="flex"
            role="status"
            aria-label="The assistant is typing"
          >
            <div className="flex items-center gap-1.5 rounded-2xl rounded-bl-md border border-line bg-muted px-4 py-3.5">
              {[0, 150, 300].map((delay) => (
                <span
                  key={delay}
                  className="size-1.5 animate-pulse-soft rounded-full bg-faint"
                  style={{ animationDelay: `${delay}ms` }}
                />
              ))}
            </div>
          </div>
        )}

        {waiting && threadId && (
          <div className="animate-rise rounded-2xl border border-accent/30 bg-accent/6 p-4">
            <div className="mb-3 flex items-center justify-between gap-3">
              <Badge tone={forYou ? "accent" : "warning"}>
                <ClockIcon />{" "}
                {forYou ? "Needs your confirmation" : "Waiting for an admin"}
              </Badge>
            </div>
            <div className="space-y-4">
              {waiting.map((a, i) => (
                <ActionSummary key={i} action={a} />
              ))}
              {forYou ? (
                <DecisionButtons
                  threadId={threadId}
                  approveLabel="Confirm"
                  rejectLabel="Cancel"
                  onDone={decided}
                />
              ) : (
                <p className="text-sm text-pretty text-subtle">
                  An admin has to approve this before anything happens. It also
                  shows under &ldquo;Your requests&rdquo;.
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      <form
        onSubmit={onSubmit}
        className="border-t border-line bg-surface p-3 sm:p-4"
      >
        <div className="flex items-end gap-2 rounded-2xl border border-line-strong bg-surface p-2 transition-[border-color,box-shadow] focus-within:border-accent focus-within:shadow-[0_0_0_4px_color-mix(in_oklab,var(--accent)_16%,transparent)]">
          <label htmlFor="chat-input" className="sr-only">
            Message the assistant
          </label>
          <textarea
            id="chat-input"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={onKeyDown}
            rows={1}
            maxLength={2000}
            placeholder="Ask about an order, a refund or our policy…"
            className="max-h-36 min-h-10 flex-1 resize-none bg-transparent px-2.5 py-2 text-[15px] outline-none placeholder:text-faint [field-sizing:content]"
          />
          <Button
            type="submit"
            size="icon"
            disabled={!draft.trim() || busy}
            aria-label="Send message"
          >
            <SendIcon className="text-lg" />
          </Button>
        </div>
        <p className="mt-2 px-1 text-xs text-faint">
          Enter to send · Shift + Enter for a new line
        </p>
      </form>
    </Card>
  );
}
