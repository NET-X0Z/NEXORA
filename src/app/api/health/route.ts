import { NextResponse } from "next/server";

export function GET() {
  return NextResponse.json({ name: "NEXORA", status: "ok", version: "0.1.0" }, {
    headers: { "Cache-Control": "no-store" }
  });
}
