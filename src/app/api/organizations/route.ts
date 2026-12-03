import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { SupabaseClient } from "@supabase/supabase-js";

function isSameOriginJson(request: Request) {
  const origin = request.headers.get("origin");
  const contentType = request.headers.get("content-type") ?? "";
  return origin === new URL(request.url).origin && contentType.toLowerCase().startsWith("application/json");
}

export async function POST(request: Request) {
  if (!isSameOriginJson(request)) {
    return NextResponse.json({ error: "Request origin atau content type tidak diizinkan." }, { status: 403 });
  }

  const supabase = await createClient() as unknown as SupabaseClient;
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) {
    return NextResponse.json({ error: "Sesi login tidak valid. Silakan login ulang." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Format request tidak valid." }, { status: 400 });
  }

  if (!body || typeof body !== "object" || !("name" in body) || !("slug" in body)) {
    return NextResponse.json({ error: "Nama dan slug wajib diisi." }, { status: 400 });
  }

  const { name, slug } = body as { name: unknown; slug: unknown };
  if (
    typeof name !== "string" ||
    typeof slug !== "string" ||
    name.trim().length < 2 ||
    name.trim().length > 80 ||
    !/^[a-z0-9-]{2,60}$/.test(slug)
  ) {
    return NextResponse.json({ error: "Nama atau slug tidak valid." }, { status: 400 });
  }

  const { data: organizationId, error } = await supabase.rpc(
    "create_organization_for_current_user",
    { p_name: name.trim(), p_slug: slug.toLowerCase() }
  );

  if (error || !organizationId) {
    const duplicate = error?.code === "23505";
    return NextResponse.json(
      { error: duplicate ? "Slug sudah digunakan. Ganti nama organisasi." : "Organisasi gagal dibuat. Periksa nama dan slug, lalu coba lagi." },
      { status: duplicate ? 409 : 400 }
    );
  }

  return NextResponse.json({ id: organizationId }, { status: 201 },);
}
