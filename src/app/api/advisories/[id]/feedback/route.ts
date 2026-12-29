import { NextResponse, type NextRequest } from "next/server";
import { FeedbackRequestSchema } from "@/lib/domain/schemas";
import { addFeedback } from "@/lib/db/repository";
import { apiError, checkRateLimit, makeRequestId } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const requestId = makeRequestId();
  const rl = checkRateLimit(req);
  if (!rl.allowed) {
    return apiError(429, "RATE_LIMITED", "Rate limit exceeded.", requestId);
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return apiError(400, "INVALID_JSON", "Request body must be valid JSON.", requestId);
  }

  const parsed = FeedbackRequestSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      422,
      "VALIDATION_ERROR",
      "Feedback payload failed validation.",
      requestId,
      parsed.error.flatten()
    );
  }

  try {
    const { id } = await context.params;
    const saved = await addFeedback(id, parsed.data);
    if (!saved) {
      return apiError(404, "NOT_FOUND", `Advisory session '${id}' not found.`, requestId);
    }
    return NextResponse.json(
      { feedback: saved, requestId },
      { status: 201, headers: { "X-Request-Id": requestId } }
    );
  } catch (err) {
    return apiError(500, "INTERNAL_ERROR", (err as Error).message || "Failed to save feedback.", requestId);
  }
}
