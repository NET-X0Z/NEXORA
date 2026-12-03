import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { runMockAgent } from "@/modules/ai-providers/mock";

export const dynamic = "force-dynamic";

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
  const { data: auth, error } = await supabase.auth.getClaims();
  const userId = typeof auth?.claims?.sub === "string" ? auth.claims.sub : "";
  if (error || !userId) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request tidak valid." }, { status: 400 });
  }

  if (!body || typeof body !== "object" || !("agentId" in body) || !("input" in body)) {
    return NextResponse.json({ error: "Agent dan input wajib diisi." }, { status: 400 });
  }

  const { agentId, input } = body as { agentId: unknown; input: unknown };
  if (
    typeof agentId !== "string" ||
    agentId.length > 64 ||
    typeof input !== "string" ||
    !input.trim() ||
    input.length > 8000
  ) {
    return NextResponse.json({ error: "Agent atau input tidak valid." }, { status: 400 });
  }

  const { data: agent, error: agentError } = await supabase
    .from("agents")
    .select("id,organization_id,name,instructions,status")
    .eq("id", agentId)
    .eq("status", "active")
    .maybeSingle();

  if (agentError || !agent) {
    return NextResponse.json({ error: "Agent tidak ditemukan atau tidak aktif pada organisasi yang dapat kamu akses." }, { status: 404 });
  }

  const { data: run, error: insertError } = await supabase
    .from("agent_runs")
    .insert({
      organization_id: agent.organization_id,
      created_by: userId,
      agent_id: agent.id,
      status: "running",
      input: { text: input.slice(0, 8000) },
      started_at: new Date().toISOString()
    })
    .select("id")
    .single();

  if (insertError || !run) {
    return NextResponse.json({ error: "Run tidak dapat dibuat." }, { status: 400 });
  }

  try {
    const output = await runMockAgent({ instruction: agent.instructions, input });
    const update = await supabase
      .from("agent_runs")
      .update({
        status: "succeeded",
        output: { text: output.output, provider: output.provider, model: output.model },
        finished_at: new Date().toISOString()
      })
      .eq("id", run.id);

    if (update.error) throw update.error;

    const audit = await supabase.rpc("append_audit_log", {
      p_organization_id: agent.organization_id,
      p_action: "agent.mock_run.completed",
      p_resource_type: "agent_run",
      p_resource_id: run.id,
      p_metadata: { agent_id: agent.id, provider: output.provider, model: output.model }
    });

    if (audit.error) throw audit.error;

    return NextResponse.json({
      runId: run.id,
      output: output.output,
      provider: output.provider,
      model: output.model
    });
  } catch {
    await supabase
      .from("agent_runs")
      .update({ status: "failed", error_message: "Agent run failed.", finished_at: new Date().toISOString() })
      .eq("id", run.id);

    return NextResponse.json({ error: "Agent run gagal diproses." }, { status: 500 });
  }
}
