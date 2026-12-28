import { createModelCallToUIChunkTransform } from "@ai-sdk/workflow";
import {
  createUIMessageStreamResponse,
  safeValidateUIMessages,
  type UIMessage,
} from "ai";
import type { Run } from "workflow/api";
import { RUN_FAILED_MESSAGE } from "./chat-errors";

export async function parseMessages(req: Request): Promise<UIMessage[] | null> {
  const body = await req.json().catch(() => null);
  const result = await safeValidateUIMessages({ messages: body?.messages });
  if (!result.success) return null;

  const messages = result.data;
  // Only the server may set system instructions.
  if (messages.some((m) => m.role === "system")) return null;
  const last = messages.at(-1);
  // The ID becomes the run's idempotency key, so it can't be empty.
  if (last?.role !== "user" || !last.id) return null;
  return messages;
}

export function chatStreamResponse(run: Run<unknown>, uiStartIndex = 0) {
  return createUIMessageStreamResponse({
    stream: run.getReadable({ startIndex: 0 }).pipeThrough(
      createModelCallToUIChunkTransform({
        uiStartIndex,
        onError: () => RUN_FAILED_MESSAGE,
      }),
    ),
    headers: { "x-workflow-run-id": run.runId },
  });
}
