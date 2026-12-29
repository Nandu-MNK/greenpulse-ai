import { NextResponse, type NextRequest } from "next/server";
import { CreatePlotSchema } from "@/lib/domain/schemas";
import { createPlot, listPlots } from "@/lib/db/repository";
import { apiError, checkRateLimit, makeRequestId } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const requestId = makeRequestId();
  try {
    const plots = await listPlots();
    return NextResponse.json(
      { plots, count: plots.length, requestId },
      { headers: { "X-Request-Id": requestId } }
    );
  } catch (err) {
    return apiError(500, "INTERNAL_ERROR", (err as Error).message || "Failed to fetch plots.", requestId);
  }
}

export async function POST(req: NextRequest) {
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

  const parsed = CreatePlotSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      422,
      "VALIDATION_ERROR",
      "Farm plot payload failed validation.",
      requestId,
      parsed.error.flatten()
    );
  }

  try {
    const plot = await createPlot(parsed.data);
    return NextResponse.json(
      { plot, requestId },
      { status: 201, headers: { "X-Request-Id": requestId } }
    );
  } catch (err) {
    return apiError(500, "INTERNAL_ERROR", (err as Error).message || "Failed to create farm plot.", requestId);
  }
}
