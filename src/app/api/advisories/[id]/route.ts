import { NextResponse, type NextRequest } from "next/server";
import { getSessionDetail } from "@/lib/db/repository";
import { apiError, makeRequestId } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const requestId = makeRequestId();
  try {
    const { id } = await context.params;
    if (!id || id.length < 3 || id.length > 100) {
      return apiError(400, "INVALID_ID", "Invalid advisory session id.", requestId);
    }
    const detail = await getSessionDetail(id);
    if (!detail) {
      return apiError(404, "NOT_FOUND", `Advisory session '${id}' was not found.`, requestId);
    }
    return NextResponse.json(
      { ...detail, requestId },
      { headers: { "X-Request-Id": requestId } }
    );
  } catch (err) {
    return apiError(500, "INTERNAL_ERROR", (err as Error).message || "Failed to fetch advisory.", requestId);
  }
}
