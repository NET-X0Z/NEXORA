import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 4096;
const MAX_TEXT_LENGTH = 500;

function jsonError(message: string, status: number) {
  return NextResponse.json({ ok: false, message }, {
    status,
    headers: { "Cache-Control": "no-store" }
  });
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin !== new URL(request.url).origin) {
    return jsonError("Origin tidak diizinkan.", 403);
  }

  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().startsWith("application/json")) {
    return jsonError("Content-Type harus application/json.", 415);
  }

  const declaredLength = Number(request.headers.get("content-length") ?? "0");
  if (declaredLength > MAX_BODY_BYTES) {
    return jsonError("Ukuran request terlalu besar.", 413);
  }

  let raw: string;
  try {
    raw = await request.text();
  } catch {
    return jsonError("Request tidak dapat dibaca.", 400);
  }

  if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) {
    return jsonError("Ukuran request terlalu besar.", 413);
  }

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return jsonError("JSON tidak valid.", 400);
  }

  if (!body || typeof body !== "object" || !("value" in body)) {
    return jsonError("Field value wajib diisi.", 400);
  }

  const value = (body as { value: unknown }).value;
  if (typeof value !== "string") {
    return jsonError("Field value harus berupa teks.", 400);
  }

  if (value.length > MAX_TEXT_LENGTH) {
    return jsonError("Teks melewati batas 500 karakter.", 422);
  }

  return NextResponse.json({
    ok: true,
    message: "Input diterima dan lolos validasi dasar.",
    length: value.length,
    stored: false,
    renderedAsHtml: false
  }, {
    headers: { "Cache-Control": "no-store" }
  });
}
