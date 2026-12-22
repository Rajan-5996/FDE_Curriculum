/**
 * Shows streamed text the way chat apps do: a few characters per frame, speeding up when there is a backlog,
 * so a burst of tokens (or a whole reply that arrives at once) never appears as a jump.
 */
export function createTyper(onText: (text: string) => void) {
  const reduceMotion =
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let target = "";
  let shown = 0;
  let closed = false;
  let frame = 0;
  let wake: (() => void) | null = null;

  const show = (to: number) => {
    shown = to;
    onText(target.slice(0, shown));
  };

  function tick() {
    frame = 0;
    const backlog = target.length - shown;
    if (backlog > 0)
      show(
        Math.min(
          target.length,
          shown +
            (reduceMotion ? backlog : Math.max(2, Math.ceil(backlog / 12))),
        ),
      );
    if (shown < target.length) frame = requestAnimationFrame(tick);
    else if (closed) wake?.();
  }

  function schedule() {
    // A hidden tab runs no animation frames: show everything at once instead of waiting for it to come back.
    if (document.hidden) show(target.length);
    if (shown < target.length || closed) {
      if (!frame) frame = requestAnimationFrame(tick);
    }
  }

  return {
    /** The next piece of text from the stream. */
    push(text: string) {
      target += text;
      schedule();
    },
    /** The reply is known in full (the last event): change the text to it, keeping what is already shown. */
    set(full: string) {
      let same = 0;
      while (
        same < full.length &&
        same < target.length &&
        full[same] === target[same]
      )
        same++;
      target = full;
      if (shown > same) show(same);
      schedule();
    },
    /** Resolves once everything received has been shown. */
    finish(): Promise<void> {
      return new Promise((resolve) => {
        wake = resolve;
        closed = true;
        schedule();
        if (shown >= target.length) resolve();
      });
    },
    stop() {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
    },
  };
}
