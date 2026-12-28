import type { ModelCallStreamPart } from "@ai-sdk/workflow";
import { getWritable } from "workflow";

// The agent ends its stream without an error part when a model call fails,
// so each flow closes the stream itself.
export async function endChatStream(errorText?: string) {
  "use step";
  const writable = getWritable<ModelCallStreamPart>();
  if (errorText) {
    const writer = writable.getWriter();
    try {
      await writer.write({ type: "error", error: errorText });
    } finally {
      writer.releaseLock();
    }
  }
  await writable.close();
}
