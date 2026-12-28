import { createModelCallToUIChunkTransform } from "@ai-sdk/workflow";
import {
  createUIMessageStreamResponse,
  safeValidateUIMessages,
  type UIMessage,
} from "ai";
import { getRun, type Run, start } from "workflow/api";
import { HookConflictError } from "workflow/errors";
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

export async function startChatRun(
  flow: (messages: UIMessage[]) => Promise<void>,
  messages: UIMessage[],
  tokenPrefix: string,
): Promise<Run<void>> {
  try {
    return await start(flow, [messages], {
      hook: { token: `${tokenPrefix}:${messages[messages.length - 1].id}` },
    });
  } catch (err) {
    // The same message was sent twice, so join the run that is already working on it.
    if (!HookConflictError.is(err) || !err.conflictingRunId) throw err;
    return getRun(err.conflictingRunId);
  }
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

export async function resumeChatStream(
  req: Request,
  runId: string,
  workflow: string,
) {
  const param = new URL(req.url).searchParams.get("startIndex") ?? "0";
  const startIndex = Number(param);
  if (!Number.isSafeInteger(startIndex) || startIndex < 0) {
    return Response.json({ error: "Invalid startIndex" }, { status: 400 });
  }

  const run = getRun(runId);
  // The run store throws on IDs with unsafe characters.
  // A run of the other agent must look like a missing one.
  if (
    !/^\w+$/.test(runId) ||
    !(await run.exists) ||
    !(await run.workflowName).endsWith(`//${workflow}`)
  ) {
    return Response.json({ error: "Chat not found" }, { status: 404 });
  }
  return chatStreamResponse(run, startIndex);
}
