import { isAdmin } from "@/lib/admin-session";
import { resumeChatStream } from "@/lib/chat-run";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!(await isAdmin())) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  return resumeChatStream(req, id, "adminChatFlow");
}
