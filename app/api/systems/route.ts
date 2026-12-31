import { connection, type NextRequest } from "next/server";
import { handle, ok, queryObject, readJson } from "@/src/lib/api/http";
import { getWorkspaceContext } from "@/src/lib/auth/context";
import { db } from "@/src/lib/db";
import { writeAudit } from "@/src/lib/governance/audit";
import { CreateAiSystemSchema, SystemListQuerySchema } from "@/src/lib/schemas";

export async function GET(request: NextRequest) {
  await connection();

  return handle(async () => {
    const { search, ...filters } = SystemListQuerySchema.parse(
      queryObject(request.nextUrl.searchParams),
    );
    const { organizationId } = await getWorkspaceContext();

    const systems = await db.aiSystem.findMany({
      where: {
        ...filters,
        organizationId,
        isDeleted: false,
        ...(search && {
          OR: [
            { name: { contains: search, mode: "insensitive" } },
            { department: { contains: search, mode: "insensitive" } },
          ],
        }),
      },
      orderBy: { createdAt: "desc" },
      include: { owner: { select: { id: true, name: true } } },
    });

    return ok(systems);
  });
}

export async function POST(request: NextRequest) {
  return handle(async () => {
    const body = CreateAiSystemSchema.parse(await readJson(request));
    const context = await getWorkspaceContext();

    const system = await db.$transaction(async (tx) => {
      const created = await tx.aiSystem.create({
        data: {
          ...body,
          organizationId: context.organizationId,
          ownerId: context.actorId,
          status: "PENDING_ASSESSMENT",
        },
      });
      await writeAudit(tx, context, {
        entityType: "AI_SYSTEM",
        entityId: created.id,
        action: "CREATED",
        metadata: { name: created.name, systemType: created.systemType },
      });
      return created;
    });

    return ok(system, 201);
  });
}
