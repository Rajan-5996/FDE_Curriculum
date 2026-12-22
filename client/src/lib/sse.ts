export type SseEvent = { event: string; data: unknown };

/** Read a Server-Sent Events body as it arrives: one item per `event:` / `data:` message. Comment lines (heartbeats) are skipped. */
export async function* readEvents(
  body: ReadableStream<Uint8Array>,
): AsyncGenerator<SseEvent> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, "\n");
      let end: number;
      while ((end = buffer.indexOf("\n\n")) !== -1) {
        const message = buffer.slice(0, end);
        buffer = buffer.slice(end + 2);
        let event = "message";
        const data: string[] = [];
        for (const line of message.split("\n")) {
          if (line.startsWith("event:")) event = line.slice(6).trim();
          else if (line.startsWith("data:"))
            data.push(line.slice(5).trimStart());
        }
        if (!data.length) continue;
        try {
          yield { event, data: JSON.parse(data.join("\n")) };
        } catch {
          // a malformed message is skipped rather than ending the chat
        }
      }
    }
  } finally {
    reader.releaseLock();
  }
}
