import { resumeChatStream } from "@/lib/chat-run";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return resumeChatStream(req, id, "chatFlow");
}
