import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { analyzeTask, createTaskPlan } from "@/modules/orchestration/pipeline";
import { runIntelligentPipeline } from "@/modules/orchestration/intelligence";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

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

  const researchAgent = agents.find((agent) => /research|riset|analyst|analisis/i.test(agent.role_title + " " + agent.name)) ?? agents[0];
  const executorAgent = agents.find((agent) => agent.id !== researchAgent.id && /executor|writer|content|creator|penulis|pembuat/i.test(agent.role_title + " " + agent.name))
    ?? agents.find((agent) => agent.id !== researchAgent.id)!;
  const reviewerAgent = agents.find((agent) =>
    agent.id !== researchAgent.id && agent.id !== executorAgent.id &&
    /review|cek|quality|qa|audit|checker/i.test(agent.role_title + " " + agent.name)
  ) ?? agents.find((agent) => agent.id !== researchAgent.id && agent.id !== executorAgent.id) ?? executorAgent;

  const uniqueAssignments = [...new Map([researchAgent, executorAgent, reviewerAgent].map((agent) => [agent.id, agent])).values()];
  const { error: assignmentError } = await supabase.from("task_assignments").insert(
    uniqueAssignments.map((agent) => ({ task_id: task.id, agent_id: agent.id }))
  );
  if (assignmentError) {
    await supabase.from("tasks").update({ status: "failed" }).eq("id", task.id);
    return NextResponse.json({ error: "Gagal menyimpan penugasan agent." }, { status: 400 });
  }

  let intelligence: Awaited<ReturnType<typeof runIntelligentPipeline>>;
  try {
    intelligence = await runIntelligentPipeline({
      task: requestText,
      analysis,
      researcher: researchAgent,
      executor: executorAgent,
      reviewer: reviewerAgent
    });
  } catch (error) {
    await supabase.from("tasks").update({ status: "failed" }).eq("id", task.id);
    const message = error instanceof Error ? error.message : "Penyedia AI gagal memproses tugas.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
  const { researchOutput, executionOutput, review } = intelligence;
  const outputs: Record<string, string> = { research: researchOutput, execute: executionOutput, review: review.output };
  const stages = [
    { id: "research", title: "Researcher", agent: researchAgent, input: requestText },
    { id: "execute", title: "Executor", agent: executorAgent, input: "Analisis dan rencana:\n" + JSON.stringify({ analysis, plan }) + "\n\nHasil Researcher:\n" + researchOutput },
    { id: "review", title: "Reviewer", agent: reviewerAgent, input: "Draf Executor:\n" + executionOutput + "\n\nKriteria evaluasi:\n" + analysis.acceptanceCriteria.join("\n") }
  ];

  const completed: Array<{ id: string; title: string; agentName: string; runId: string; output: string }> = [];
  let failure: string | null = null;

  const { error: initialMessageError } = await supabase.from("agent_messages").insert({
    organization_id: organizationId,
    task_id: task.id,
    sender_agent_id: null,
    recipient_agent_id: researchAgent.id,
    content: "Task baru. Tahap Analyzer: " + analysis.category + ". Tujuan: " + analysis.objective
  });
  if (initialMessageError) failure = "Gagal membuat pesan awal.";

  for (const stage of stages) {
    if (failure) break;
    const { data: run, error: runError } = await supabase.from("agent_runs").insert({
      organization_id: organizationId,
      task_id: task.id,
      agent_id: stage.agent.id,
      status: "running",
      input: {
        stage: stage.id,
        role: stage.title,
        text: stage.input.slice(0, 8000),
        sequence: completed.length + 1,
        total_stages: stages.length,
        execution_mode: intelligence.provider === "mock" ? "local-rule-based-simulation" : "model-backed"
      },
      started_at: new Date().toISOString()
    }).select("id").single();

    if (runError || !run) {
      failure = "Gagal memulai tahap " + stage.title + ".";
      break;
    }

    const output = outputs[stage.id];
    const { error: updateRunError } = await supabase.from("agent_runs").update({
      status: "succeeded",
      output: {
        text: output,
        provider: intelligence.provider,
        model: intelligence.model,
        stage: stage.id,
        sequence: completed.length + 1,
        revision_count: stage.id === "execute" ? intelligence.revisionCount : 0,
        execution_mode: intelligence.provider === "mock" ? "local-rule-based-simulation" : "model-backed"
      },
      finished_at: new Date().toISOString()
    }).eq("id", run.id);

    if (updateRunError) {
      await supabase.from("agent_runs").update({
        status: "failed",
        error_message: "Gagal menyimpan output tahap.",
        finished_at: new Date().toISOString()
      }).eq("id", run.id);
      failure = "Gagal menyimpan hasil tahap " + stage.title + ".";
      break;
    }

    completed.push({ id: stage.id, title: stage.title, agentName: stage.agent.name, runId: run.id, output });
    const nextStage = stages[completed.length];
    if (nextStage) {
      const { error: handoffError } = await supabase.from("agent_messages").insert({
        organization_id: organizationId,
        task_id: task.id,
        sender_agent_id: stage.agent.id,
        recipient_agent_id: nextStage.agent.id,
        content: "HANDOFF " + stage.title + " → " + nextStage.title + "\n" + output.slice(0, 5500)
      });
      if (handoffError) { failure = "Gagal menyimpan pesan handoff."; break; }
    }
  }

  const allStagesCompleted = !failure && completed.length === stages.length;
  const evaluated = allStagesCompleted && review.passed;
  const status = failure ? "failed" : evaluated ? "completed" : "review";
  const finalOutput = [
    "NEXORA — STRUCTURED TEAM ORCHESTRATION",
    "",
    "Status: " + (evaluated ? "LULUS PEMERIKSAAN" : failure ? "GAGAL DIPROSES" : "PERLU DITINJAU"),
    "Kategori: " + analysis.category,
    "Task ID: " + task.id,
    "Agent run tersimpan: " + completed.length + "/" + stages.length,
    "Skor pemeriksaan aturan: " + review.score + "/100",
    "",
    "1. ANALYZER",
    "Tujuan: " + analysis.objective,
    "Keluaran yang dibutuhkan: " + analysis.deliverables.join("; "),
    ...(analysis.video ? ["Durasi target: " + analysis.video.durationSeconds + " detik", "Jumlah adegan target: " + analysis.video.sceneCount] : []),
    "",
    "2. PLANNER",
    ...plan.steps.map((step, index) => (index + 1) + ". " + step.role + ": " + step.goal + " — Output: " + step.output),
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
    "Keputusan: " + (evaluated ? "LULUS PEMERIKSAAN" : failure ? "GAGAL DIPROSES" : "PERLU DITINJAU"),
    "Skor pemeriksaan aturan: " + review.score + "/100",
    "",
    "RIWAYAT AGENT RUN",
    ...completed.map((item, index) => (index + 1) + ". " + item.title + " — " + item.agentName + " — Run ID: " + item.runId),
    "",
    "Mode eksekusi: " + (intelligence.provider === "mock" ? "simulasi lokal berbasis aturan; belum menggunakan model AI." : "model AI melalui provider OpenAI-compatible; riset web dan aksi eksternal tidak diaktifkan."),
    "Provider: " + intelligence.provider + " | Model: " + intelligence.model,
    "Revisi otomatis: " + intelligence.revisionCount + " kali (maksimal 1 kali per tugas).",
    "Batasan: keluaran model tetap perlu diperiksa manusia; bukan validasi fakta oleh ahli.",
    ...(failure ? ["Kegagalan proses: " + failure] : [])
  ].join("\n").slice(0, 18000);

  const { error: taskUpdateError } = await supabase.from("tasks").update({
    status,
    updated_at: new Date().toISOString(),
    description: (requestText + "\n\n--- HASIL ORKESTRASI ---\n" + finalOutput).slice(0, 12000)
  }).eq("id", task.id);

  await supabase.from("audit_logs").insert({
    organization_id: organizationId,
    actor_id: userId,
    action: evaluated ? "orchestration.structured.completed" : "orchestration.structured.review_required",
    resource_type: "task",
    resource_id: task.id,
    metadata: {
      provider: intelligence.provider,
      engine: intelligence.model,
      category: analysis.category,
      agent_count: uniqueAssignments.length,
      completed_stages: completed.length,
      review_score: review.score,
      evaluation_passed: evaluated,
      task_update_failed: Boolean(taskUpdateError)
    }
  });

  return NextResponse.json({
    taskId: task.id,
    status: taskUpdateError ? "persistence_warning" : status,
    provider: intelligence.provider,
    engine: intelligence.model,
    evaluation: evaluated ? "passed" : "review_required",
    reviewScore: review.score,
    completedStages: completed.length,
    totalStages: stages.length,
    output: finalOutput,
    ...(taskUpdateError ? { warning: "Hasil berjalan, tetapi pembaruan ringkasan task gagal disimpan." } : {})
  }, { status: allStagesCompleted ? 200 : 500 });
}
