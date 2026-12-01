import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  analyzeTask,
  buildExecutionDraft,
  buildResearchBrief,
  createTaskPlan,
  reviewExecutionDraft
} from "@/modules/orchestration/pipeline";

export const dynamic = "force-dynamic";

const MAX_AGENTS = 3;
const MAX_INPUT = 4000;
type Agent = { id: string; name: string; role_title: string; instructions: string };

export async function POST(request: Request) {
  const supabase = await createClient() as unknown as SupabaseClient;
  const { data: auth, error: authError } = await supabase.auth.getClaims();
  const userId = typeof auth?.claims?.sub === "string" ? auth.claims.sub : "";

  if (authError || !userId) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  let body: unknown;
  try { body = await request.json(); }
  catch { return NextResponse.json({ error: "Request tidak valid." }, { status: 400 }); }

  if (!body || typeof body !== "object" || !("organizationId" in body) || !("input" in body)) {
    return NextResponse.json({ error: "Organisasi dan instruksi wajib diisi." }, { status: 400 });
  }

  const { organizationId, input } = body as { organizationId: unknown; input: unknown };
  if (
    typeof organizationId !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(organizationId) ||
    typeof input !== "string" || input.trim().length < 3 || input.length > MAX_INPUT
  ) {
    return NextResponse.json({ error: "Organisasi atau instruksi tidak valid (maksimal 4.000 karakter)." }, { status: 400 });
  }

  const { data: membership, error: membershipError } = await supabase
    .from("organization_members").select("role")
    .eq("organization_id", organizationId).eq("user_id", userId).maybeSingle();
  if (membershipError || !membership) {
    return NextResponse.json({ error: "Kamu bukan anggota organisasi ini." }, { status: 403 });
  }

  const { data: agentsData, error: agentsError } = await supabase
    .from("agents").select("id,name,role_title,instructions")
    .eq("organization_id", organizationId).eq("status", "active")
    .order("created_at", { ascending: true }).limit(MAX_AGENTS);
  const agents = (agentsData ?? []) as Agent[];
  if (agentsError) return NextResponse.json({ error: "Gagal memuat AI employee." }, { status: 500 });
  if (agents.length < 2) {
    return NextResponse.json({ error: "Minimal 2 AI employee berstatus active diperlukan." }, { status: 400 });
  }

  const requestText = input.trim();
  const analysis = analyzeTask(requestText);
  const plan = createTaskPlan(analysis);
  const title = requestText.replace(/\s+/g, " ").slice(0, 120);
  const { data: task, error: taskError } = await supabase.from("tasks").insert({
    organization_id: organizationId,
    title: title.length >= 2 ? title : "Kolaborasi AI team",
    description: requestText,
    status: "running",
    priority: "normal",
    created_by: userId
  }).select("id").single();

  if (taskError || !task) {
    return NextResponse.json({ error: taskError?.message ?? "Gagal membuat task." }, { status: 400 });
  }

  const { error: assignmentError } = await supabase.from("task_assignments").insert(
    agents.map((agent) => ({ task_id: task.id, agent_id: agent.id }))
  );
  if (assignmentError) {
    await supabase.from("tasks").update({ status: "failed" }).eq("id", task.id);
    return NextResponse.json({ error: "Gagal menyimpan penugasan agent." }, { status: 400 });
  }

  const researchAgent = agents.find((agent) => /research|riset|analyst|analisis/i.test(agent.role_title + " " + agent.name)) ?? agents[0];
  const reviewerAgent = [...agents].reverse().find((agent) => /review|cek|quality|qa|audit|checker/i.test(agent.role_title + " " + agent.name) && agent.id !== researchAgent.id)
    ?? [...agents].reverse().find((agent) => agent.id !== researchAgent.id)!;
  const executorAgent = agents.find((agent) => agent.id !== researchAgent.id && agent.id !== reviewerAgent.id) ?? null;

  const stages = [
    { id: "research", title: "Researcher", agent: researchAgent, input: requestText, output: buildResearchBrief(analysis) },
    ...(executorAgent ? [{ id: "execute", title: "Executor", agent: executorAgent, input: "", output: "" }] : []),
    { id: "review", title: "Reviewer", agent: reviewerAgent, input: "", output: "" }
  ];

  const researchOutput = stages[0].output;
  const executionOutput = buildExecutionDraft(analysis, researchOutput);
  const review = reviewExecutionDraft(analysis, executionOutput);
  const outputs: Record<string, string> = { research: researchOutput, execute: executionOutput, review: review.output };
  const completed: Array<{ id: string; title: string; agentName: string; runId: string; output: string }> = [];
  let failure: string | null = null;

  const { error: initialMessageError } = await supabase.from("agent_messages").insert({
    organization_id: organizationId, task_id: task.id, sender_agent_id: null,
    recipient_agent_id: researchAgent.id,
    content: `Task baru. Tahap Analyzer: ${analysis.category}. Tujuan: ${analysis.objective}`.slice(0, 6000)
  });
  if (initialMessageError) failure = "Gagal membuat pesan awal.";

  for (const stage of stages) {
    if (failure) break;
    const stageInput = stage.id === "research" ? requestText :
      stage.id === "execute" ? `Analisis dan rencana:\n${JSON.stringify({ analysis, plan })}\n\nHasil Researcher:\n${researchOutput}` :
      `Draf Executor:\n${executionOutput}\n\nKriteria evaluasi:\n${analysis.acceptanceCriteria.join("\n")}`;

    const { data: run, error: runError } = await supabase.from("agent_runs").insert({
      organization_id: organizationId, task_id: task.id, agent_id: stage.agent.id,
      status: "running",
      input: { stage: stage.id, text: stageInput.slice(0, 8000), sequence: completed.length + 1, total_stages: stages.length },
      started_at: new Date().toISOString()
    }).select("id").single();

    if (runError || !run) {
      failure = `Gagal memulai tahap ${stage.title}.`;
      break;
    }

    const output = outputs[stage.id];
    const { error: updateRunError } = await supabase.from("agent_runs").update({
      status: "succeeded",
      output: { text: output, provider: "mock", model: "structured-local-v1", stage: stage.id, sequence: completed.length + 1 },
      finished_at: new Date().toISOString()
    }).eq("id", run.id);

    if (updateRunError) {
      await supabase.from("agent_runs").update({ status: "failed", error_message: "Gagal menyimpan output tahap.", finished_at: new Date().toISOString() }).eq("id", run.id);
      failure = `Gagal menyimpan hasil tahap ${stage.title}.`;
      break;
    }

    completed.push({ id: stage.id, title: stage.title, agentName: stage.agent.name, runId: run.id, output });
    const nextStage = stages[completed.length];
    if (nextStage) {
      const { error: handoffError } = await supabase.from("agent_messages").insert({
        organization_id: organizationId, task_id: task.id, sender_agent_id: stage.agent.id,
        recipient_agent_id: nextStage.agent.id,
        content: `HANDOFF ${stage.title} → ${nextStage.title}\\n${output.slice(0, 5500)}`
      });
      if (handoffError) { failure = "Gagal menyimpan pesan handoff."; break; }
    }
  }

  const allStagesCompleted = !failure && completed.length === stages.length;
  const evaluated = allStagesCompleted && review.passed;
  const status = evaluated ? "completed" : "failed";
  const finalOutput = [
    "NEXORA — STRUCTURED TEAM ORCHESTRATION",
    "",
    `Status: ${evaluated ? "LULUS PEMERIKSAAN STRUKTUR" : "PERLU DITINJAU"}`,
    `Kategori: ${analysis.category}`,
    `Task ID: ${task.id}`,
    `Agent run tersimpan: ${completed.length}/${stages.length}`,
    `Skor pemeriksaan: ${review.score}/100`,
    "",
    "1. ANALYZER",
    `Tujuan: ${analysis.objective}`,
    `Keluaran yang dibutuhkan: ${analysis.deliverables.join("; ")}`,
    "",
    "2. PLANNER",
    ...plan.steps.map((step, index) => `${index + 1}. ${step.role}: ${step.goal} — Output: ${step.output}`),
    "",
    "3. RESEARCHER",
    researchOutput,
    "",
    "4. EXECUTOR — DRAF HASIL",
    executionOutput,
    "",
    "5. REVIEWER",
    review.output,
    "",
    "6. FINAL EVALUATOR",
    `Keputusan: ${evaluated ? "LULUS PEMERIKSAAN STRUKTUR" : "PERLU DITINJAU"}`,
    `Skor: ${review.score}/100`,
    "",
    "RIWAYAT AGENT RUN",
    ...completed.map((item, index) => `${index + 1}. ${item.title} — ${item.agentName} — Run ID: ${item.runId}`),
    "",
    "Batasan: seluruh keluaran dibuat oleh aturan simulasi lokal. Ini bukan respons model AI, bukan hasil riset web, dan bukan validasi fakta oleh ahli.",
    ...(failure ? [`Kegagalan proses: ${failure}`] : [])
  ].join("\\n").slice(0, 18000);

  await supabase.from("tasks").update({
    status, updated_at: new Date().toISOString(),
    description: `${requestText}\n\n--- HASIL ORKESTRASI ---\n${finalOutput.slice(0, 7000)}`
  }).eq("id", task.id);

  await supabase.from("audit_logs").insert({
    organization_id: organizationId, actor_id: userId,
    action: evaluated ? "orchestration.structured.completed" : "orchestration.structured.review_required",
    resource_type: "task", resource_id: task.id,
    metadata: { provider: "mock", engine: "structured-local-v1", category: analysis.category, agent_count: agents.length, completed_stages: completed.length, review_score: review.score, evaluation_passed: evaluated }
  });

  return NextResponse.json({
    taskId: task.id, status, provider: "mock", engine: "structured-local-v1",
    evaluation: evaluated ? "passed" : "review_required",
    reviewScore: review.score, completedStages: completed.length, totalStages: stages.length,
    output: finalOutput
  }, { status: allStagesCompleted ? 200 : 500 });
}
