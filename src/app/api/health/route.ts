import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json(
    { status: "ok", service: "nexora-security-lab", version: "1.0.0" },
    { headers: { "Cache-Control": "no-store" } }
  );
}
