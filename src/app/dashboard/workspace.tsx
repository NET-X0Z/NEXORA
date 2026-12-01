"use client";
import { useCallback,useEffect,useMemo,useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import type { Tables } from "@/types/database";
import type { SupabaseClient } from "@supabase/supabase-js";
import TeamOrchestrator from "./team-orchestrator";

type Org=Pick<Tables<"organizations">,"id"|"name"|"slug">;
type Agent=Pick<Tables<"agents">,"id"|"name"|"role_title"|"instructions"|"status"|"provider"|"model">;
type Project=Pick<Tables<"projects">,"id"|"name"|"description">;
type Task=Pick<Tables<"tasks">,"id"|"title"|"description"|"status"|"priority">;
type Workflow=Pick<Tables<"workflows">,"id"|"name"|"enabled">;
type Tab="overview"|"organizations"|"agents"|"projects"|"automations";
const nav:Array<{id:Tab;label:string}>=[{id:"overview",label:"Overview"},{id:"organizations",label:"Organizations"},{id:"agents",label:"AI Workforce"},{id:"projects",label:"Projects & Tasks"},{id:"automations",label:"Automations"}];
const slugify=(s:string)=>s.toLowerCase().trim().normalize("NFKD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,55);

export default function Workspace({email,userId}:{email:string;userId:string}){
 const db=useMemo(()=>createClient() as unknown as SupabaseClient,[]);
 const [tab,setTab]=useState<Tab>("overview"),[orgs,setOrgs]=useState<Org[]>([]),[orgId,setOrgId]=useState("");
 const [agents,setAgents]=useState<Agent[]>([]),[projects,setProjects]=useState<Project[]>([]),[tasks,setTasks]=useState<Task[]>([]),[flows,setFlows]=useState<Workflow[]>([]);
 const [busy,setBusy]=useState(false),[notice,setNotice]=useState("");
 const [orgName,setOrgName]=useState(""),[agentName,setAgentName]=useState(""),[agentRole,setAgentRole]=useState("Research Assistant"),[instructions,setInstructions]=useState("Bantu tim menyelesaikan tugas secara terstruktur. Jelaskan asumsi dan keterbatasan.");
 const [projectName,setProjectName]=useState(""),[taskTitle,setTaskTitle]=useState(""),[taskDesc,setTaskDesc]=useState(""),[flowName,setFlowName]=useState("");

 const loadOrgs=useCallback(async()=>{
  const m=await db.from("organization_members").select("organization_id").eq("user_id",userId);
  if(m.error) throw m.error;
  const ids=(m.data??[]).map(x=>x.organization_id);
  if(!ids.length){setOrgs([]);setOrgId("");return;}
  const r=await db.from("organizations").select("id,name,slug").in("id",ids).order("created_at");
  if(r.error) throw r.error;
  const rows=(r.data??[]) as Org[];setOrgs(rows);setOrgId(old=>rows.some(x=>x.id===old)?old:(rows[0]?.id??""));
 },[db,userId]);
 const loadData=useCallback(async(id:string)=>{
  if(!id){setAgents([]);setProjects([]);setTasks([]);setFlows([]);return;}
  const [a,p,t,w]=await Promise.all([
   db.from("agents").select("id,name,role_title,instructions,status,provider,model").eq("organization_id",id).order("created_at",{ascending:false}),
   db.from("projects").select("id,name,description").eq("organization_id",id).order("created_at",{ascending:false}),
   db.from("tasks").select("id,title,description,status,priority").eq("organization_id",id).order("created_at",{ascending:false}),
   db.from("workflows").select("id,name,enabled").eq("organization_id",id).order("created_at",{ascending:false})
  ]);
  if(a.error)throw a.error;if(p.error)throw p.error;if(t.error)throw t.error;if(w.error)throw w.error;
  setAgents((a.data??[]) as Agent[]);setProjects((p.data??[]) as Project[]);setTasks((t.data??[]) as Task[]);setFlows((w.data??[]) as Workflow[]);
 },[db]);
 useEffect(()=>{loadOrgs().catch(e=>setNotice(e instanceof Error?e.message:"Gagal memuat organisasi."));},[loadOrgs]);
 useEffect(()=>{loadData(orgId).catch(e=>setNotice(e instanceof Error?e.message:"Gagal memuat data organisasi."));},[loadData,orgId]);

 async function action(work:()=>Promise<void>,success:string){
  setBusy(true);setNotice("");try{await work();setNotice(success);}catch(e){setNotice(e instanceof Error?e.message:"Operasi gagal.");}finally{setBusy(false);}
 }
 async function addOrg(e:React.FormEvent<HTMLFormElement>){e.preventDefault();await action(async()=>{
  const slug=slugify(orgName);if(slug.length<2)throw new Error("Nama organisasi tidak valid.");
  const r=await fetch("/api/organizations",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:orgName,slug})});
  const d=await r.json() as {error?:string};if(!r.ok)throw new Error(d.error??"Gagal membuat organisasi.");
  setOrgName("");await loadOrgs();
 },"Organisasi dibuat. Kamu otomatis menjadi owner.");}
 async function addAgent(e:React.FormEvent<HTMLFormElement>){e.preventDefault();if(!orgId)return;await action(async()=>{
  const r=await db.from("agents").insert({organization_id:orgId,name:agentName.trim(),role_title:agentRole.trim(),instructions:instructions.trim(),provider:"mock",model:"mock-v1",status:"active",created_by:userId});
  if(r.error)throw r.error;setAgentName("");await loadData(orgId);
 },"AI employee dibuat menggunakan provider simulasi.");}
 async function addProject(e:React.FormEvent<HTMLFormElement>){e.preventDefault();if(!orgId)return;await action(async()=>{
  const r=await db.from("projects").insert({organization_id:orgId,name:projectName.trim(),description:"",created_by:userId});
  if(r.error)throw r.error;setProjectName("");await loadData(orgId);
 },"Project berhasil dibuat.");}
 async function addTask(e:React.FormEvent<HTMLFormElement>){e.preventDefault();if(!orgId)return;await action(async()=>{
  const r=await db.from("tasks").insert({organization_id:orgId,title:taskTitle.trim(),description:taskDesc.trim(),created_by:userId});
  if(r.error)throw r.error;setTaskTitle("");setTaskDesc("");await loadData(orgId);
 },"Task berhasil dibuat.");}
 async function addFlow(e:React.FormEvent<HTMLFormElement>){e.preventDefault();if(!orgId)return;await action(async()=>{
  const r=await db.from("workflows").insert({organization_id:orgId,name:flowName.trim(),definition:{steps:[],mode:"manual"},enabled:false,created_by:userId});
  if(r.error)throw r.error;setFlowName("");await loadData(orgId);
 },"Workflow draft dibuat. Tidak ada aksi otomatis yang dijalankan.");}
 async function runAgent(id:string){const input=window.prompt("Masukkan instruksi untuk simulasi agent:");if(!input?.trim())return;await action(async()=>{
  const r=await fetch("/api/agents/run",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({agentId:id,input})});
  const d=await r.json() as {error?:string;output?:string};if(!r.ok)throw new Error(d.error??"Agent gagal dijalankan.");setNotice(d.output??"Simulasi selesai.");await loadData(orgId);
 },"Simulasi agent selesai.");}
 async function setTask(id:string,status:Tables<"tasks">["status"]){await action(async()=>{const r=await db.from("tasks").update({status}).eq("id",id);if(r.error)throw r.error;await loadData(orgId);},"Status task diperbarui.");}
 async function toggleFlow(f:Workflow){await action(async()=>{const r=await db.from("workflows").update({enabled:!f.enabled}).eq("id",f.id);if(r.error)throw r.error;await loadData(orgId);},f.enabled?"Workflow dinonaktifkan.":"Workflow diaktifkan sebagai draft; belum mengeksekusi aksi otomatis.");}

 return <main className="workspace-shell">
  <aside className="workspace-sidebar"><Link className="brand" href="/">NEXORA<span>.</span></Link><p className="sidebar-label">WORKSPACE</p><nav className="workspace-nav">{nav.map(n=><button key={n.id} className={tab===n.id?"nav-item active":"nav-item"} onClick={()=>setTab(n.id)}>{n.label}</button>)}</nav><div className="sidebar-bottom"><span className="user-dot">{email.slice(0,1).toUpperCase()}</span><div><strong>{email}</strong><small>Personal account</small></div></div></aside>
  <section className="workspace-main"><header className="workspace-topbar"><div><span className="eyebrow">NEXORA COMMAND CENTER</span><h1>{nav.find(n=>n.id===tab)?.label}</h1></div><form action="/auth/signout" method="post"><button className="outline-button">Keluar</button></form></header>
  {notice&&<div className="notice" role="status">{notice}</div>}
  {tab!=="organizations"&&orgs.length>0&&<div className="org-switcher"><label htmlFor="org-switch">Organisasi aktif</label><select id="org-switch" value={orgId} onChange={e=>setOrgId(e.target.value)}>{orgs.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select></div>}
  {tab==="overview"&&<><div className="welcome-panel"><div><span className="eyebrow">DIGITAL ORGANIZATION</span><h2>{orgs.find(o=>o.id===orgId)?.name??"Bangun organisasi pertamamu"}</h2><p>Kelola AI employees, projects, tasks, dan workflow dari satu command center.</p></div><button className="primary" onClick={()=>setTab("organizations")}>+ Organisasi</button></div><div className="metric-grid">{[["AI EMPLOYEES",agents.length],["PROJECTS",projects.length],["TASKS",tasks.length],["WORKFLOWS",flows.length]].map(x=><article className="metric-card" key={x[0]}><span>{x[0]}</span><strong>{x[1]}</strong><small>Dalam organisasi aktif</small></article>)}</div><div className="content-grid"><section className="panel"><span className="eyebrow">RECENT WORK</span><h3>Task terbaru</h3>{tasks.slice(0,5).map(t=><div className="list-row" key={t.id}><div><strong>{t.title}</strong><small>{t.description||"Tanpa deskripsi"}</small></div><span className="status-pill">{t.status}</span></div>)}{!tasks.length&&<p className="empty-state">Belum ada task.</p>}</section><section className="panel"><span className="eyebrow">YOUR TEAM</span><h3>AI Workforce</h3>{agents.slice(0,5).map(a=><div className="list-row" key={a.id}><div><strong>{a.name}</strong><small>{a.role_title}</small></div><span className="status-pill">{a.status}</span></div>)}{!agents.length&&<p className="empty-state">Belum ada AI employee.</p>}</section></div></>}
  {tab==="organizations"&&<div className="content-grid"><section className="panel"><span className="eyebrow">TENANT MANAGEMENT</span><h3>Buat organisasi</h3><p className="panel-copy">Data setiap organisasi dipisahkan. Pembuat menjadi owner secara otomatis.</p><form className="stack-form" onSubmit={addOrg}><label>Nama organisasi<input required minLength={2} maxLength={80} value={orgName} onChange={e=>setOrgName(e.target.value)} placeholder="Contoh: Acme Digital"/></label><label>Slug otomatis<output>{slugify(orgName)||"nama-organisasi"}</output></label><button className="primary" disabled={busy}>{busy?"Membuat...":"Buat organisasi"}</button></form></section><section className="panel"><span className="eyebrow">MEMBERSHIPS</span><h3>Organisasi saya</h3>{orgs.map(o=><button className={orgId===o.id?"org-card selected":"org-card"} key={o.id} onClick={()=>setOrgId(o.id)}><strong>{o.name}</strong><small>/{o.slug}</small></button>)}{!orgs.length&&<p className="empty-state">Belum bergabung dengan organisasi.</p>}</section></div>}
  {tab==="agents"&&<><section className="panel form-panel"><span className="eyebrow">AGENT STUDIO</span><h3>Tambah AI employee</h3><p className="panel-copy">Prototype ini menggunakan mock provider dan tidak memanggil API AI berbayar.</p><form className="stack-form two-col-form" onSubmit={addAgent}><label>Nama agent<input required minLength={2} maxLength={80} value={agentName} onChange={e=>setAgentName(e.target.value)} placeholder="Nova"/></label><label>Jabatan<input required maxLength={80} value={agentRole} onChange={e=>setAgentRole(e.target.value)}/></label><label className="wide-field">Instruksi<textarea rows={3} maxLength={2000} value={instructions} onChange={e=>setInstructions(e.target.value)}/></label><button className="primary" disabled={busy||!orgId}>Buat AI employee</button></form></section><TeamOrchestrator organizationId={orgId} activeAgentCount={agents.filter(a=>a.status==="active").length}/><div className="entity-grid">{agents.map(a=><article className="panel entity-card" key={a.id}><span className="status-pill">{a.status}</span><h3>{a.name}</h3><p>{a.role_title}</p><small>{a.provider} · {a.model}</small><button className="outline-button" disabled={busy||a.status!=="active"} onClick={()=>runAgent(a.id)}>Jalankan simulasi</button></article>)}{!agents.length&&<p className="empty-state">Belum ada agent.</p>}</div></>}
  {tab==="projects"&&<><div className="content-grid"><section className="panel"><span className="eyebrow">PROJECT MANAGEMENT</span><h3>Buat project</h3><form className="stack-form" onSubmit={addProject}><label>Nama project<input required minLength={2} maxLength={120} value={projectName} onChange={e=>setProjectName(e.target.value)} placeholder="Website redesign"/></label><button className="primary" disabled={busy||!orgId}>Tambah project</button></form></section><section className="panel"><span className="eyebrow">TASK ENGINE</span><h3>Buat task</h3><form className="stack-form" onSubmit={addTask}><label>Judul pekerjaan<input required minLength={2} maxLength={180} value={taskTitle} onChange={e=>setTaskTitle(e.target.value)} placeholder="Susun rencana peluncuran"/></label><label>Deskripsi<textarea rows={3} maxLength={5000} value={taskDesc} onChange={e=>setTaskDesc(e.target.value)}/></label><button className="primary" disabled={busy||!orgId}>Buat task</button></form></section></div><section className="panel section-panel"><span className="eyebrow">PROJECTS</span><h3>Daftar project</h3>{projects.map(p=><div className="list-row" key={p.id}><strong>{p.name}</strong><span className="status-pill">project</span></div>)}{!projects.length&&<p className="empty-state">Belum ada project.</p>}</section><section className="panel section-panel"><span className="eyebrow">TASK BOARD</span><h3>Daftar task</h3>{tasks.map(t=><div className="task-row" key={t.id}><div><strong>{t.title}</strong><small>{t.description||"Tanpa deskripsi"}</small></div><select aria-label={"Status "+t.title} value={t.status} disabled={busy} onChange={e=>setTask(t.id,e.target.value as Tables<"tasks">["status"])}>{["pending","assigned","running","review","completed","failed","cancelled","waiting_approval"].map(s=><option key={s} value={s}>{s}</option>)}</select></div>)}{!tasks.length&&<p className="empty-state">Belum ada task.</p>}</section></>}
  {tab==="automations"&&<><section className="panel form-panel"><span className="eyebrow">AUTOMATION STUDIO</span><h3>Buat workflow</h3><p className="panel-copy">Workflow disimpan sebagai draft. Trigger dan aksi eksternal belum dijalankan otomatis.</p><form className="stack-form" onSubmit={addFlow}><label>Nama workflow<input required minLength={2} maxLength={120} value={flowName} onChange={e=>setFlowName(e.target.value)} placeholder="Review task baru"/></label><button className="primary" disabled={busy||!orgId}>Buat workflow draft</button></form></section><section className="panel section-panel"><span className="eyebrow">WORKFLOW LIBRARY</span><h3>Workflow organisasi</h3>{flows.map(f=><div className="list-row" key={f.id}><div><strong>{f.name}</strong><small>Manual draft · tidak ada aksi eksternal</small></div><button className="outline-button" disabled={busy} onClick={()=>toggleFlow(f)}>{f.enabled?"Nonaktifkan":"Aktifkan draft"}</button></div>)}{!flows.length&&<p className="empty-state">Belum ada workflow.</p>}</section></>}
  {!orgId&&tab!=="organizations"&&<section className="empty-org"><h3>Mulai dari organisasi pertama</h3><p>Buat organisasi untuk mengaktifkan modul kerja.</p><button className="primary" onClick={()=>setTab("organizations")}>Buat organisasi</button></section>}
  <footer className="workspace-footer"><span>NEXORA · MVP 0.2.0</span><span>ORGANIZATION DATA ISOLATION · RLS ENABLED</span></footer>
  </section>
 </main>;
}
