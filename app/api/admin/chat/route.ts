import { isAdmin } from "@/lib/admin-session";
import { chatStreamResponse, parseMessages, startChatRun } from "@/lib/chat-run";
import { adminChatFlow } from "@/lib/workflows/admin-chat-flow";

export async function POST(req: Request) {
  if (!(await isAdmin())) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  const messages = await parseMessages(req);
  if (!messages) {
    return Response.json({ error: "Invalid messages" }, { status: 400 });
  }
  return chatStreamResponse(
    await startChatRun(adminChatFlow, messages, "admin-chat"),
  );
}
