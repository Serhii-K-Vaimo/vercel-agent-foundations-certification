import { chatStreamResponse, parseMessages, startChatRun } from "@/lib/chat-run";
import { chatFlow } from "@/lib/workflows/chat-flow";

export async function POST(req: Request) {
  const messages = await parseMessages(req);
  if (!messages) {
    return Response.json({ error: "Invalid messages" }, { status: 400 });
  }
  return chatStreamResponse(await startChatRun(chatFlow, messages, "shop-chat"));
}
