import crypto from "crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { apiError, checkRateLimit, makeRequestId, sanitizeFilename, validateImageUpload } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PresignSchema = z.object({
  filename: z.string().min(1).max(200),
  mimeType: z.string().min(3).max(80),
  sizeBytes: z.number().int().positive(),
});

export async function POST(req: NextRequest) {
  const requestId = makeRequestId();
  const rl = checkRateLimit(req);
  if (!rl.allowed) {
    return apiError(429, "RATE_LIMITED", "Rate limit exceeded.", requestId);
  }

  const contentType = req.headers.get("content-type") || "";

  // Support both JSON presign ticket AND multipart/form-data validation
  if (contentType.includes("multipart/form-data")) {
    try {
      const formData = await req.formData();
      const file = formData.get("file");
      if (!file || !(file instanceof File)) {
        return apiError(400, "MISSING_FILE", "Expected multipart field 'file'.", requestId);
      }
      const check = validateImageUpload({
        mimeType: file.type,
        sizeBytes: file.size,
        filename: file.name,
      });
      if (!check.ok) {
        return apiError(422, "INVALID_UPLOAD", check.reason, requestId);
      }
      const id = `img_${crypto.randomBytes(6).toString("hex")}`;
      const safeName = sanitizeFilename(file.name);
      return NextResponse.json(
        {
          id,
          url: `/uploads/${id}_${safeName}`,
          filename: safeName,
          mimeType: file.type,
          sizeBytes: file.size,
          status: "accepted_local",
          requestId,
        },
        { status: 201, headers: { "X-Request-Id": requestId } }
      );
    } catch {
      return apiError(400, "MULTIPART_ERROR", "Unable to parse multipart upload.", requestId);
    }
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return apiError(400, "INVALID_JSON", "Request body must be valid JSON.", requestId);
  }

  const parsed = PresignSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(422, "VALIDATION_ERROR", "Invalid upload metadata.", requestId, parsed.error.flatten());
  }

  const check = validateImageUpload(parsed.data);
  if (!check.ok) {
    return apiError(422, "INVALID_UPLOAD", check.reason, requestId);
  }

  const id = `img_${crypto.randomBytes(6).toString("hex")}`;
  const safeName = sanitizeFilename(parsed.data.filename);
  const expiresAt = new Date(Date.now() + 10 * 60_000).toISOString();

  return NextResponse.json(
    {
      uploadId: id,
      assetUrl: `/uploads/${id}_${safeName}`,
      presignedPutUrl: `/api/uploads/presign`,
      method: "POST",
      maxBytes: Number(process.env.UPLOAD_MAX_BYTES || 5 * 1024 * 1024),
      allowedMimeTypes: ["image/jpeg", "image/png", "image/webp"],
      expiresAt,
      requestId,
    },
    { status: 200, headers: { "X-Request-Id": requestId } }
  );
}
