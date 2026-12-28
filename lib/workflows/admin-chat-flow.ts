import { type ModelCallStreamPart, WorkflowAgent } from "@ai-sdk/workflow";
import { convertToModelMessages, isStepCount, type UIMessage } from "ai";
import { getWritable } from "workflow";
import { adminInstructions } from "@/lib/admin-agent";
import { adminTools } from "@/lib/admin-tools";
import { AGENT_MODEL } from "@/lib/agent";
import { RUN_FAILED_MESSAGE } from "@/lib/chat-errors";
import { endChatStream } from "@/lib/chat-stream";
import { readMemory } from "@/lib/sandbox";

export async function adminChatFlow(messages: UIMessage[]) {
  "use workflow";

  // The chat must also work when the sandbox does not.
  const memory = await readMemory().catch(() => null);
  const agent = new WorkflowAgent({
    model: AGENT_MODEL,
    // The workflow clock is fixed on replay, so the date stays the same.
    instructions: adminInstructions({
      today: new Date().toUTCString().slice(0, 16),
      memory,
    }),
    tools: adminTools,
    // Tools don't read the conversation, so don't store it with every step.
    includeMessagesInToolExecution: false,
    stopWhen: isStepCount(25),
  });

  try {
    const result = await agent.stream({
      messages: await convertToModelMessages(messages, {
        ignoreIncompleteToolCalls: true,
      }),
      writable: getWritable<ModelCallStreamPart>(),
      preventClose: true,
      sendFinish: false,
    });
    // A broken model stream resolves with an error instead of throwing.
    if ("error" in result) throw result.error;
  } catch (err) {
    await endChatStream(RUN_FAILED_MESSAGE);
    throw err;
  }
  await endChatStream();
}
