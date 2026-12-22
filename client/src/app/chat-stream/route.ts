import { backend } from "@/lib/backend";

/**
 * The browser's way to chat with streaming. A Server Action cannot stream, so this Route Handler asks the API
 * (POST /chat/stream) with the visitor's session cookie and passes the event stream straight through.
 * Not under /api: nginx sends that prefix to the backend.
 */
export async function POST(request: Request) {
  const input = await request.json().catch(() => null);
  const message =
    typeof input?.message === "string" ? input.message.trim() : "";
  if (!message)
    return Response.json({ detail: "Type a message first." }, { status: 422 });

  let upstream: Response;
  try {
    upstream = await backend("/chat/stream", {
      method: "POST",
      timeoutMs: 190_000,
      body: {
        message: message.slice(0, 2000),
        ...(typeof input.threadId === "string" && input.threadId
          ? { thread_id: input.threadId }
          : {}),
      },
    });
  } catch {
    return Response.json(
      { detail: "We can't reach the assistant right now. Please try again." },
      { status: 502 },
    );
  }

  if (!upstream.ok || !upstream.body) {
    // 401, 403, 422, 503 ...: the API's JSON error goes through unchanged
    return new Response(upstream.body, {
      status: upstream.status,
      headers: {
        "content-type":
          upstream.headers.get("content-type") ?? "application/json",
      },
    });
  }
  return new Response(upstream.body, {
    headers: {
      "content-type": "text/event-stream; charset=utf-8",
      // no-transform keeps compression from buffering the stream; X-Accel-Buffering does the same for nginx
      "cache-control": "no-cache, no-transform",
      "x-accel-buffering": "no",
    },
  });
}
