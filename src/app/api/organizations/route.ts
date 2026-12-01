import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { SupabaseClient } from "@supabase/supabase-js";

export async function POST(request: Request) {
  const supabase = await createClient() as unknown as SupabaseClient;

  // Validate the cookie-backed session with Supabase Auth and use its canonical user ID.
  const { data: authData, error: authError } = await supabase.auth.getUser();
  const userId = authData.user?.id;

  if (authError || !userId) {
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

  const { data: organization, error } = await supabase
    .from("organizations")
    .insert({ name: name.trim(), slug: slug.toLowerCase(), created_by: userId })
    .select("id")
    .single();

  if (error || !organization) {
    const duplicate = error?.code === "23505";
    return NextResponse.json(
      { error: duplicate ? "Slug sudah digunakan. Ganti nama organisasi." : error?.message ?? "Gagal membuat organisasi." },
      { status: duplicate ? 409 : 400 }
    );
  }

  // The database trigger atomically adds the creator as the organization owner.
  return NextResponse.json({ id: organization.id }, { status: 201 });
}
