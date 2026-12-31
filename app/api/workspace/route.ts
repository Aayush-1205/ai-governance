import { connection } from "next/server";
import { handle, ok } from "@/lib/api/http";
import { getWorkspace } from "@/lib/governance/queries";

export async function GET() {
  await connection();
  return handle(async () => ok(await getWorkspace()));
}
