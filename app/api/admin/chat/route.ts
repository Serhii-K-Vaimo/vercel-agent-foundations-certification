import { isAdmin } from "@/lib/admin-session";

export async function POST() {
  if (!(await isAdmin())) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  return Response.json({ error: "Not implemented yet" }, { status: 501 });
}
