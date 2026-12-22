"use client";

import { useSyncExternalStore } from "react";

/**
 * Which side panels are open, shared between the main sidebar and the chat-history overlay so they
 * never compete for room: opening the chat history folds the main sidebar, and opening the main
 * sidebar closes the chat history. Lives in the browser only and resets on a full reload.
 */
let chatsOpen = false;
const listeners = new Set<() => void>();

let slot: HTMLElement | null = null;

/** Ref callback for the element in the app frame where the big-screen chat history column is drawn. */
export function setChatSlot(el: HTMLElement | null) {
  slot = el;
  listeners.forEach((fn) => fn());
}

export const panels = {
  setChats(open: boolean) {
    if (open === chatsOpen) return;
    chatsOpen = open;
    listeners.forEach((fn) => fn());
  },
};

export function useChatsOpen() {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => chatsOpen,
    () => false,
  );
}

/** The frame's chat history slot, or null until the frame has mounted. */
export function useChatSlot() {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => slot,
    () => null,
  );
}
