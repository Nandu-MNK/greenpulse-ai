import { NextResponse, type NextRequest } from "next/server";
import crypto from "crypto";
import type { ApiErrorEnvelope } from "@/lib/domain/schemas";

const buckets = new Map<string, { count: number; resetAt: number }>();

export function makeRequestId(): string {
  return `req_${crypto.randomBytes(6).toString("hex")}`;
}

export function apiError(
  status: number,
  code: string,
  message: string,
  requestId: string,
  details?: unknown
): NextResponse<ApiErrorEnvelope> {
  return NextResponse.json(
    {
      error: {
        code,
        message,
        ...(details !== undefined ? { details } : {}),
        requestId,
      },
    },
    { status, headers: { "X-Request-Id": requestId } }
  );
}

export function checkRateLimit(req: NextRequest): { allowed: boolean; remaining: number; resetAt: number } {
  const max = Number(process.env.RATE_LIMIT_MAX_REQUESTS || 60);
  const windowMs = Number(process.env.RATE_LIMIT_WINDOW_MS || 60_000);
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "local-client";

  const now = Date.now();
  const entry = buckets.get(ip);
  if (!entry || now > entry.resetAt) {
    const fresh = { count: 1, resetAt: now + windowMs };
    buckets.set(ip, fresh);
    return { allowed: true, remaining: max - 1, resetAt: fresh.resetAt };
  }
  if (entry.count >= max) {
    return { allowed: false, remaining: 0, resetAt: entry.resetAt };
  }
  entry.count += 1;
  return { allowed: true, remaining: max - entry.count, resetAt: entry.resetAt };
}

export function validateImageUpload(params: {
  mimeType: string;
  sizeBytes: number;
  filename: string;
}): { ok: true } | { ok: false; reason: string } {
  const allowedMimes = new Set(["image/jpeg", "image/png", "image/webp"]);
  const allowedExt = new Set([".jpg", ".jpeg", ".png", ".webp"]);
  const maxBytes = Number(process.env.UPLOAD_MAX_BYTES || 5 * 1024 * 1024);

  if (!allowedMimes.has(params.mimeType)) {
    return { ok: false, reason: "Unsupported MIME type. Allowlisted: image/jpeg, image/png, image/webp." };
  }
  const lower = params.filename.toLowerCase();
  const hasValidExt = Array.from(allowedExt).some((ext) => lower.endsWith(ext));
  if (!hasValidExt) {
    return { ok: false, reason: "Invalid file extension. Use .jpg, .jpeg, .png, or .webp." };
  }
  if (params.sizeBytes <= 0 || params.sizeBytes > maxBytes) {
    return { ok: false, reason: `File size exceeds limit (${Math.round(maxBytes / (1024 * 1024))} MB max).` };
  }
  return { ok: true };
}

export function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 80);
}
