import { getRun, start } from "workflow/api";
import { HookConflictError } from "workflow/errors";
import { chatStreamResponse, parseMessages } from "@/lib/chat-run";
import { chatFlow } from "@/lib/workflows/chat-flow";

export async function POST(req: Request) {
  const messages = await parseMessages(req);
  if (!messages) {
    return Response.json({ error: "Invalid messages" }, { status: 400 });
  }

  let run;
  try {
    run = await start(chatFlow, [messages], {
      hook: { token: `shop-chat:${messages[messages.length - 1].id}` },
    });
  } catch (err) {
    // The same message was sent twice, so join the run that is already working on it.
    if (!HookConflictError.is(err) || !err.conflictingRunId) throw err;
    run = getRun(err.conflictingRunId);
  }
  return chatStreamResponse(run);
}
