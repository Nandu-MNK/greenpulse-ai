import { NextResponse, type NextRequest } from "next/server";
import { AdvisoryRequestSchema } from "@/lib/domain/schemas";
import { runAdvisoryPipeline } from "@/lib/ai/pipeline";
import {
  createAdvisoryRecord,
  findSessionByIdempotencyKey,
  listSessions,
} from "@/lib/db/repository";
import { apiError, checkRateLimit, makeRequestId } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const requestId = makeRequestId();
  try {
    const limitParam = Number(req.nextUrl.searchParams.get("limit") || "25");
    const limit = Number.isFinite(limitParam) ? Math.min(100, Math.max(1, limitParam)) : 25;
    const items = await listSessions(limit);
    return NextResponse.json(
      { items, count: items.length, requestId },
      { headers: { "X-Request-Id": requestId } }
    );
  } catch (err) {
    return apiError(500, "INTERNAL_ERROR", (err as Error).message || "Failed to list advisories", requestId);
  }
}

export async function POST(req: NextRequest) {
  const requestId = makeRequestId();

  const rl = checkRateLimit(req);
  if (!rl.allowed) {
    return apiError(429, "RATE_LIMITED", "Too many advisory requests. Please wait a moment and retry.", requestId);
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return apiError(400, "INVALID_JSON", "Request body must be valid JSON.", requestId);
  }

  const headerIdem = req.headers.get("idempotency-key")?.trim();
  const parsed = AdvisoryRequestSchema.safeParse({
    ...(typeof body === "object" && body !== null ? body : {}),
    ...(headerIdem ? { idempotencyKey: headerIdem } : {}),
  });

  if (!parsed.success) {
    return apiError(
      422,
      "VALIDATION_ERROR",
      "Advisory request failed schema validation.",
      requestId,
      parsed.error.flatten()
    );
  }

  const input = parsed.data;

  try {
    // Idempotency replay protection
    if (input.idempotencyKey) {
      const existing = await findSessionByIdempotencyKey(input.idempotencyKey);
      if (existing) {
        return NextResponse.json(
          {
            sessionId: existing.session.id,
            status: existing.session.status,
            idempotentReplay: true,
            detail: existing,
            requestId,
          },
          { status: 200, headers: { "X-Request-Id": requestId, "X-Idempotent-Replay": "true" } }
        );
      }
    }

    // Run full 5-stage AI advisory & guardrail pipeline
    const pipeline = await runAdvisoryPipeline(input);

    // Persist session, recommendation, plot & audit log
    const detail = await createAdvisoryRecord({
      requestId,
      input,
      weather: pipeline.weather,
      soil: pipeline.soil,
      market: pipeline.market,
      advisory: pipeline.advisory,
      telemetry: pipeline.telemetry,
    });

    return NextResponse.json(
      {
        sessionId: detail.session.id,
        status: detail.session.status,
        idempotentReplay: false,
        detail,
        telemetry: pipeline.telemetry,
        requestId,
      },
      { status: 201, headers: { "X-Request-Id": requestId } }
    );
  } catch (err) {
    return apiError(
      500,
      "PIPELINE_ERROR",
      (err as Error).message || "Failed to generate crop advisory.",
      requestId
    );
  }
}
