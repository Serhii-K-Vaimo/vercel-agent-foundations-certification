"use client";

import { useChat } from "@ai-sdk/react";
import { WorkflowChatTransport } from "@ai-sdk/workflow/client";
import { safeValidateUIMessages, type UIMessage } from "ai";
import { useEffect, useMemo } from "react";
import { RUN_FAILED_MESSAGE } from "@/lib/chat-errors";

interface Options {
  api: string;
  storageKey: string;
}

// Storage can be blocked or full. The chat must then still work, only without resume.
const storage = {
  get(key: string) {
    try {
      return sessionStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key: string, value: string) {
    try {
      sessionStorage.setItem(key, value);
    } catch {}
  },
  remove(key: string) {
    try {
      sessionStorage.removeItem(key);
    } catch {}
  },
};

async function loadMessages<M extends UIMessage>(key: string): Promise<M[]> {
  try {
    const messages: unknown = JSON.parse(storage.get(key) ?? "[]");
    const result = await safeValidateUIMessages<M>({ messages });
    return result.success ? result.data : [];
  } catch {
    return [];
  }
}

export function useDurableChat<M extends UIMessage>({
  api,
  storageKey,
}: Options) {
  const messagesKey = `${storageKey}:messages`;
  const runKey = `${storageKey}:run`;

  const transport = useMemo(
    () =>
      Object.assign(
        // The default transport rejects the reset-step parts of a workflow stream.
        new WorkflowChatTransport<M>({
          api,
          onChatSendMessage: (response) => {
            const runId = response.headers.get("x-workflow-run-id");
            if (runId) storage.set(runKey, runId);
          },
          prepareReconnectToStreamRequest: ({ api: fallback, ...rest }) => {
            const runId = storage.get(runKey);
            return {
              ...rest,
              api: runId
                ? `${api}/${encodeURIComponent(runId)}/stream`
                : fallback,
            };
          },
        }),
        // The server replays the whole reply, so the chat must drop the partial one.
        { resumeStreamIsReplay: true },
      ),
    [api, runKey],
  );

  const chat = useChat<M>({
    transport,
    onError: (err) => {
      // The run is over or gone, so there is nothing left to reconnect to.
      if (
        err.message === RUN_FAILED_MESSAGE ||
        err.message.startsWith("Failed to fetch chat: 404")
      ) {
        storage.remove(runKey);
      }
    },
  });
  const { messages, status, setMessages, resumeStream } = chat;

  useEffect(() => {
    let cancelled = false;
    void loadMessages<M>(messagesKey).then((saved) => {
      if (cancelled || saved.length === 0) return;
      setMessages(saved);
      // Without a saved run this gets a 404, and the chat offers a retry.
      if (saved.at(-1)?.role === "user") void resumeStream();
    });
    return () => {
      cancelled = true;
    };
  }, [messagesKey, resumeStream, setMessages]);

  useEffect(() => {
    if (messages.length === 0 || status === "streaming") return;
    if (status === "ready" && messages.at(-1)?.role === "assistant") {
      storage.set(messagesKey, JSON.stringify(messages));
      storage.remove(runKey);
      return;
    }
    // Resuming replays the whole reply, so a partial one is never saved.
    const lastUser = messages.findLastIndex((m) => m.role === "user");
    storage.set(
      messagesKey,
      JSON.stringify(messages.slice(0, lastUser + 1)),
    );
  }, [messages, messagesKey, runKey, status]);

  const send = (text: string) => {
    // A run left over from a failed reply must not answer the new message.
    storage.remove(runKey);
    return chat.sendMessage({ text });
  };

  const retry = () => {
    if (!storage.get(runKey)) return chat.regenerate();
    setMessages((current) =>
      current.slice(0, current.findLastIndex((m) => m.role === "user") + 1),
    );
    return resumeStream();
  };

  useEffect(() => {
    if (status !== "error") return;
    const reconnect = () => {
      if (storage.get(runKey)) void retry();
    };
    window.addEventListener("online", reconnect);
    return () => window.removeEventListener("online", reconnect);
  });

  const reset = () => {
    storage.remove(messagesKey);
    storage.remove(runKey);
    setMessages([]);
    chat.clearError();
  };

  return {
    messages,
    status,
    isBusy: status === "submitted" || status === "streaming",
    send,
    retry,
    reset,
  };
}
