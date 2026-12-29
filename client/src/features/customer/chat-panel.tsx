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
import { ChatImages } from "@/features/customer/chat-images";
import { Markdown } from "@/features/customer/markdown";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ClockIcon, SendIcon, SparkIcon } from "@/components/ui/icons";
import { cn } from "@/lib/cn";
import { readEvents } from "@/lib/sse";
import { createTyper } from "@/lib/typer";
import type {
  ChatImage,
  ChatResponse,
  PendingAction,
  ThreadMessage,
} from "@/lib/types";

type Message = {
  id: number;
  from: "you" | "assistant";
  text: string;
  images?: ChatImage[];
  error?: boolean;
  trace?: Trace;
};

/** What the stream did for one reply, in milliseconds since the message was sent. Not saved with the chat. */
type Trace = {
  steps: { at: number; label: string }[];
  total: number;
};

const now = () => performance.now();

// The panel is rebuilt from the saved chat after a reply (router.refresh), and timings are not saved there.
// They are kept here for as long as the tab is open; a full page reload clears them.
const traces = new Map<string, Trace>();
const traceKey = (threadId: string | undefined, reply: string) =>
  `${threadId}\n${reply}`;
const seconds = (ms: number) => `${(ms / 1000).toFixed(1)}s`;

function TraceView({ trace }: { trace: Trace }) {
  return (
    <div className="mt-2 border-t border-line pt-2 text-xs text-subtle tabular-nums">
      <p className="font-medium">Total {seconds(trace.total)}</p>
      <ol className="mt-1 space-y-0.5">
        {trace.steps.map((s, i) => (
          <li key={i} className="flex gap-2">
            <span className="w-12 shrink-0 text-right">{seconds(s.at)}</span>
            <span className="min-w-0 break-words">{s.label}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Counts up while a reply is on its way. */
function Elapsed() {
  const [ms, setMs] = useState(0);
  useEffect(() => {
    const start = performance.now();
    const timer = setInterval(() => setMs(performance.now() - start), 100);
    return () => clearInterval(timer);
  }, []);
  return (
    <span className="ml-1.5 text-xs text-subtle tabular-nums">
      {seconds(ms)}
    </span>
  );
}

export type ChatMode = "user" | "admin";

/** What each kind of login sees on an empty chat: the intro, the box hint and a few questions to start with. */
const COPY: Record<
  ChatMode,
  { title: string; intro: string; hint: string; suggestions: string[] }
> = {
  user: {
    title: "How can I help today?",
    intro:
      "Ask about an order or a refund, or raise a request. I'll ask you to confirm anything that changes your account.",
    hint: "Ask about an order, a refund or our policy…",
    suggestions: SUGGESTIONS(),
  },
  admin: {
    title: "Vendor analysis",
    intro:
      "Ask me to review a vendor or compare them. I use the sales, customer, refund and rating data and tell you what I would decide. I can't change anything.",
    hint: "Ask about a vendor, e.g. should we remove one…",
    suggestions: [
      "Compare all our vendors",
      "Should we kick out Urban Thread Co.?",
      "Review Kaveri Weaves: keep or remove?",
      "Which vendor has the highest refund rate?",
    ],
  },
};

function SUGGESTIONS() {
  return [
    "Show me my recent orders",
    "What is the status of my refunds?",
    "Is my last order eligible for a refund?",
    "What is your refund policy?",
  ];
}

/** One conversation. With no props it is a blank new chat; the chat page passes a saved one to reopen it. */
export function ChatPanel({
  threadId: initialThreadId,
  initialMessages = [],
  initialPending = null,
  mode = "user",
}: {
  threadId?: string;
  title?: string;
  initialMessages?: ThreadMessage[];
  initialPending?: PendingAction[] | null;
  mode?: ChatMode;
}) {
  const copy = COPY[mode];
  const router = useRouter();
  const [messages, setMessages] = useState<Message[]>(() =>
    initialMessages.map((m, i) => ({
      id: i + 1,
      from: m.role === "user" ? "you" : "assistant",
      text: m.content,
      images: m.images,
      trace:
        m.role === "user"
          ? undefined
          : traces.get(traceKey(initialThreadId, m.content)),
    })),
  );
  const [draft, setDraft] = useState("");
  const [threadId, setThreadId] = useState(initialThreadId);
  const [busy, setBusy] = useState(false);
  const [typingId, setTypingId] = useState<number | null>(null); // the reply being typed
  const [status, setStatus] = useState<string | null>(null); // what the agent is doing, e.g. a tool call
  const [waiting, setWaiting] = useState<PendingAction[] | null>(
    initialPending,
  );
  const nextId = useRef(initialMessages.length + 1);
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
    setStatus(null);

    // The assistant's bubble appears with its first words and is filled in as they stream.
    const live: {
      id: number | null;
      typer: ReturnType<typeof createTyper> | null;
    } = { id: null, typer: null };
    const open = (): ReturnType<typeof createTyper> => {
      if (live.typer) return live.typer;
      const id = nextId.current++;
      setMessages((m) => [...m, { id, from: "assistant", text: "" }]);
      setTypingId(id);
      setStatus(null);
      const typer = createTyper((shown) =>
        setMessages((m) =>
          m.map((x) => (x.id === id ? { ...x, text: shown } : x)),
        ),
      );
      Object.assign(live, { id, typer });
      return typer;
    };
    const drop = () => {
      live.typer?.stop();
      const id = live.id;
      Object.assign(live, { id: null, typer: null });
      setTypingId(null);
      setMessages((m) => m.filter((x) => x.id !== id));
    };

    const started = now();
    const trace: Trace = { steps: [], total: 0 };
    const step = (label: string) =>
      trace.steps.push({ at: now() - started, label });
    let shownText = ""; // what is on screen now, kept so a discarded draft can still be listed
    let replyId: number | null = null;

    let final: ChatResponse | null = null;
    let failure: { status: number; detail: string } | null = null;
    try {
      const res = await fetch("/chat-stream", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ message, threadId }),
      });
      if (!res.ok || !res.body) {
        if (res.status === 401) return router.push("/login");
        const body = await res.json().catch(() => null);
        failure = {
          status: res.status,
          detail:
            typeof body?.detail === "string"
              ? body.detail
              : "The assistant couldn't answer. Please try again.",
        };
      } else {
        for await (const { event, data } of readEvents(res.body)) {
          const d = data as Record<string, never>;
          if (event === "meta") {
            step("Connected to the assistant");
            if (!threadId) {
              // A new chat has an id now: put it in the address bar (no reload) so it can be bookmarked and reopened.
              window.history.replaceState(null, "", `/chat/${d.thread_id}`);
            }
            setThreadId(d.thread_id);
          } else if (event === "status") {
            step(d.label);
            setStatus(d.label);
          } else if (event === "delta") {
            if (!shownText) step("First words arrived");
            shownText += d.text;
            open().push(d.text);
          } else if (event === "reset") {
            step(`Draft replaced: "${shownText}"`);
            shownText = "";
            drop();
          } else if (event === "done") {
            step("Answer complete");
            final = data as ChatResponse;
          } else if (event === "error") {
            step(`Failed: ${d.detail}`);
            failure = { status: d.status, detail: d.detail };
          }
        }
        if (!final && !failure)
          failure = { status: 502, detail: "The connection was lost." };
      }

      trace.total = now() - started; // the server's time, not the typing effect
      if (final) {
        const typer = open();
        replyId = live.id;
        typer.set(final.reply);
        await typer.finish();
        const pictures = final.images ?? [];
        if (pictures.length) {
          // The pictures appear under the reply once it has been typed out.
          setMessages((m) =>
            m.map((x) => (x.id === live.id ? { ...x, images: pictures } : x)),
          );
        }
        setThreadId(final.thread_id);
        setWaiting(
          final.status === "pending_approval" ? final.pending_approval : null,
        );
      }
      if (failure) {
        await live.typer?.finish();
        replyId = nextId.current;
        add(
          "assistant",
          failure.status === 409
            ? "The assistant is still working on your last message."
            : failure.detail,
          true,
        );
      }
      if (final) traces.set(traceKey(final.thread_id, final.reply), trace);
      if (replyId !== null) {
        const id = replyId;
        setMessages((m) => m.map((x) => (x.id === id ? { ...x, trace } : x)));
      }
    } catch {
      add(
        "assistant",
        "We can't reach the assistant right now. Please try again.",
        true,
      );
    } finally {
      live.typer?.stop();
      setTypingId(null);
      setStatus(null);
      setBusy(false);
    }
    router.refresh(); // the sessions sidebar and pending list pick up the change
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
    router.refresh();
  }

  const forYou = waiting?.every((a) => a.approver === "user") ?? false;

  return (
    <section className="flex h-full min-h-0 flex-col bg-canvas">
      <div
        ref={scroller}
        className="scroll-soft flex-1 space-y-5 overflow-y-auto px-5 pt-16 pb-6 *:mx-auto *:w-full *:max-w-3xl"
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
                {copy.title}
              </h2>
              <p className="text-sm text-pretty text-subtle">{copy.intro}</p>
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              {copy.suggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => void send(s)}
                  className="rounded-full border border-line-strong bg-surface px-3.5 py-2 text-[0.8125rem] text-fg transition-colors hover:border-accent hover:bg-accent/8"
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
                  <p className="whitespace-pre-wrap text-[0.9375rem] leading-relaxed">
                    {m.text}
                  </p>
                ) : (
                  <div className={cn(m.id === typingId && "stream-caret")}>
                    <Markdown text={m.text} />
                  </div>
                )}
                {m.from === "assistant" && m.images && m.id !== typingId && (
                  <ChatImages images={m.images} />
                )}
                {m.trace && <TraceView trace={m.trace} />}
              </div>
            </div>
          ))
        )}

        {busy && typingId === null && (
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
              {status && (
                <span className="ml-1.5 text-xs text-subtle">{status}…</span>
              )}
              <Elapsed />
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
        <div className="mx-auto flex max-w-3xl items-end gap-2 rounded-2xl border border-line-strong bg-surface p-2 transition-[border-color,box-shadow] focus-within:border-accent focus-within:shadow-[0_0_0_4px_color-mix(in_oklab,var(--accent)_16%,transparent)]">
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
            placeholder={copy.hint}
            className="max-h-36 min-h-10 flex-1 resize-none bg-transparent px-2.5 py-2 text-[0.9375rem] outline-none placeholder:text-faint [field-sizing:content]"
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
      </form>
    </section>
  );
}
