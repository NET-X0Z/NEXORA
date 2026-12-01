import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { runMockAgent } from "@/modules/ai-providers/mock";

export const dynamic = "force-dynamic";

const MAX_AGENTS = 3;
const MAX_INPUT = 4000;

export async function POST(request: Request) {
  const supabase = await createClient() as unknown as SupabaseClient;
  const { data: auth, error: authError } = await supabase.auth.getClaims();
  const userId = typeof auth?.claims?.sub === "string" ? auth.claims.sub : "";

  if (authError || !userId) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request tidak valid." }, { status: 400 });
  }

  if (!body || typeof body !== "object" || !("organizationId" in body) || !("input" in body)) {
    return NextResponse.json({ error: "Organisasi dan instruksi wajib diisi." }, { status: 400 });
  }

  const { organizationId, input } = body as { organizationId: unknown; input: unknown };
  if (
    typeof organizationId !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(organizationId) ||
    typeof input !== "string" ||
    input.trim().length < 3 ||
    input.length > MAX_INPUT
  ) {
    return NextResponse.json({ error: "Organisasi atau instruksi tidak valid (maksimal 4.000 karakter)." }, { status: 400 });
  }

  // Membership is checked explicitly; RLS remains enabled for every database operation.
  const { data: membership, error: membershipError } = await supabase
    .from("organization_members")
    .select("role")
    .eq("organization_id", organizationId)
    .eq("user_id", userId)
    .maybeSingle();

  if (membershipError || !membership) {
    return NextResponse.json({ error: "Kamu bukan anggota organisasi ini." }, { status: 403 });
  }

  const { data: agents, error: agentsError } = await supabase
    .from("agents")
    .select("id,name,role_title,instructions")
    .eq("organization_id", organizationId)
    .eq("status", "active")
    .order("created_at", { ascending: true })
    .limit(MAX_AGENTS);

  if (agentsError) {
    return NextResponse.json({ error: "Gagal memuat AI employee." }, { status: 500 });
  }
  if (!agents || agents.length < 2) {
    return NextResponse.json({ error: "Minimal 2 AI employee berstatus active diperlukan untuk kolaborasi." }, { status: 400 });
  }

  const requestText = input.trim();
  const title = requestText.replace(/\s+/g, " ").slice(0, 120);
  const { data: task, error: taskError } = await supabase
    .from("tasks")
    .insert({
      organization_id: organizationId,
      title: title.length >= 2 ? title : "Kolaborasi AI team",
      description: requestText,
      status: "running",
      priority: "normal",
      created_by: userId
    })
    .select("id")
    .single();

  if (taskError || !task) {
    return NextResponse.json({ error: taskError?.message ?? "Gagal membuat task kolaborasi." }, { status: 400 });
  }

  const { error: assignmentError } = await supabase.from("task_assignments").insert(
    agents.map((agent) => ({ task_id: task.id, agent_id: agent.id }))
  );

  if (assignmentError) {
    await supabase.from("tasks").update({ status: "failed" }).eq("id", task.id);
    return NextResponse.json({ error: "Gagal menyimpan penugasan agent." }, { status: 400 });
  }

  const results: Array<{ agentId: string; name: string; role: string; runId: string; output: string }> = [];
  let previousOutput = "";
  let failed = false;

  for (let index = 0; index < agents.length; index += 1) {
    const agent = agents[index];
    const nextAgent = agents[index + 1];

    const handoffContent = index === 0
      ? `Task baru diterima. Instruksi pengguna: ${requestText}`
      : `Handoff dari agent sebelumnya. Ringkasan hasil sebelumnya:\n${previousOutput.slice(0, 5000)}\n\nLanjutkan pekerjaan sesuai peranmu.`;

    const { error: messageError } = await supabase.from("agent_messages").insert({
      organization_id: organizationId,
      task_id: task.id,
      sender_agent_id: index === 0 ? null : agents[index - 1].id,
      recipient_agent_id: agent.id,
      content: handoffContent.slice(0, 6000)
    });

    if (messageError) {
      failed = true;
      break;
    }

    const runInput = index === 0
      ? requestText
      : `Permintaan awal: ${requestText}\n\nKonteks handoff:\n${previousOutput.slice(0, 4500)}`;

    const { data: run, error: runInsertError } = await supabase
      .from("agent_runs")
      .insert({
        organization_id: organizationId,
        task_id: task.id,
        agent_id: agent.id,
        status: "running",
        input: { text: runInput, sequence: index + 1, total_agents: agents.length },
        started_at: new Date().toISOString()
      })
      .select("id")
      .single();

    if (runInsertError || !run) {
      failed = true;
      break;
    }

    try {
      const response = await runMockAgent({
        instruction: `Peran: ${agent.role_title}. ${agent.instructions}`.slice(0, 2000),
        input: runInput,
        maxOutputCharacters: 3000
      });

      const { error: updateError } = await supabase
        .from("agent_runs")
        .update({
          status: "succeeded",
          output: { text: response.output, provider: response.provider, model: response.model, sequence: index + 1 },
          finished_at: new Date().toISOString()
        })
        .eq("id", run.id);

      if (updateError) throw updateError;

      results.push({
        agentId: agent.id,
        name: agent.name,
        role: agent.role_title,
        runId: run.id,
        output: response.output
      });
      previousOutput = response.output;

      if (nextAgent) {
        const { error: handoffError } = await supabase.from("agent_messages").insert({
          organization_id: organizationId,
          task_id: task.id,
          sender_agent_id: agent.id,
          recipient_agent_id: nextAgent.id,
          content: `Hasil kerja untuk agent berikutnya:\n${response.output}`.slice(0, 6000)
        });
        if (handoffError) {
          failed = true;
          break;
        }
      }
    } catch (error) {
      failed = true;
      await supabase.from("agent_runs").update({
        status: "failed",
        error_message: error instanceof Error ? error.message.slice(0, 1000) : "Agent run failed.",
        finished_at: new Date().toISOString()
      }).eq("id", run.id);
      break;
    }
  }

  const evaluated = !failed && results.length === agents.length && results.every((item) => item.output.trim().length > 0);
  const finalOutput = [
    "NEXORA — TEAM ORCHESTRATION (MOCK)",
    "",
    `Status evaluasi: ${evaluated ? "LULUS — seluruh langkah simulasi menghasilkan output." : "GAGAL/PARSIAL — periksa riwayat task dan agent run."}`,
    `Task ID: ${task.id}`,
    `Agent yang dijalankan: ${results.length}/${agents.length}`,
    "",
    ...results.map((item, index) => [
      `${index + 1}. ${item.name} — ${item.role}`,
      `Run ID: ${item.runId}`,
      item.output
    ].join("\n\n"))
  ].join("\n\n").slice(0, 12000);

  await supabase.from("tasks").update({
    status: evaluated ? "completed" : "failed",
    updated_at: new Date().toISOString()
  }).eq("id", task.id);

  await supabase.from("audit_logs").insert({
    organization_id: organizationId,
    actor_id: userId,
    action: evaluated ? "orchestration.mock.completed" : "orchestration.mock.failed",
    resource_type: "task",
    resource_id: task.id,
    metadata: {
      agent_count: agents.length,
      completed_count: results.length,
      provider: "mock",
      evaluation_passed: evaluated
    }
  });

  return NextResponse.json({
    taskId: task.id,
    status: evaluated ? "completed" : "failed",
    provider: "mock",
    evaluation: evaluated ? "passed" : "failed",
    completedAgents: results.length,
    totalAgents: agents.length,
    output: finalOutput
  }, { status: evaluated ? 200 : 500 });
}
