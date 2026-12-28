import { type ModelCallStreamPart, WorkflowAgent } from "@ai-sdk/workflow";
import { convertToModelMessages, isStepCount, type UIMessage } from "ai";
import { getWritable } from "workflow";
import { AGENT_MODEL, shoppingInstructions } from "@/lib/agent";
import { RUN_FAILED_MESSAGE } from "@/lib/chat-errors";
import { endChatStream } from "@/lib/chat-stream";
import { shoppingTools } from "@/lib/tools";

export async function chatFlow(messages: UIMessage[]) {
  "use workflow";

  const agent = new WorkflowAgent({
    model: AGENT_MODEL,
    instructions: shoppingInstructions,
    tools: shoppingTools,
    // Tools don't read the conversation, so don't store it with every step.
    includeMessagesInToolExecution: false,
    stopWhen: isStepCount(15),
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
