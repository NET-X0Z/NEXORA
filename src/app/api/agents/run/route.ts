import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { runMockAgent } from "@/modules/ai-providers/mock";
export const dynamic="force-dynamic";
export async function POST(request:Request){
 const supabase=await createClient() as unknown as SupabaseClient;const {data:auth,error}=await supabase.auth.getClaims();const userId=typeof auth?.claims?.sub==="string"?auth.claims.sub:"";
 if(error||!userId)return NextResponse.json({error:"Authentication required."},{status:401});
 let body:unknown;try{body=await request.json();}catch{return NextResponse.json({error:"Request tidak valid."},{status:400});}
 if(!body||typeof body!=="object"||!("agentId" in body)||!("input" in body))return NextResponse.json({error:"Agent dan input wajib diisi."},{status:400});
 const {agentId,input}=body as {agentId:unknown;input:unknown};
 if(typeof agentId!=="string"||typeof input!=="string"||!input.trim()||input.length>8000)return NextResponse.json({error:"Agent atau input tidak valid."},{status:400});
 const {data:agent,error:agentError}=await supabase.from("agents").select("id,organization_id,name,instructions,status").eq("id",agentId).eq("status","active").maybeSingle();
 if(agentError||!agent)return NextResponse.json({error:"Agent tidak ditemukan atau tidak aktif pada organisasi yang dapat kamu akses."},{status:404});
 const {data:run,error:insertError}=await supabase.from("agent_runs").insert({organization_id:agent.organization_id,agent_id:agent.id,status:"running",input:{text:input.slice(0,8000)},started_at:new Date().toISOString()}).select("id").single();
 if(insertError||!run)return NextResponse.json({error:insertError?.message??"Gagal membuat run."},{status:400});
 try{
  const output=await runMockAgent({instruction:agent.instructions,input});
  const update=await supabase.from("agent_runs").update({status:"succeeded",output:{text:output.output,provider:output.provider,model:output.model},finished_at:new Date().toISOString()}).eq("id",run.id);
  if(update.error)throw update.error;
  await supabase.from("audit_logs").insert({organization_id:agent.organization_id,actor_id:userId,action:"agent.mock_run.completed",resource_type:"agent_run",resource_id:run.id,metadata:{agent_id:agent.id,provider:output.provider,model:output.model}});
  return NextResponse.json({runId:run.id,output:output.output,provider:output.provider,model:output.model});
 }catch(e){const message=e instanceof Error?e.message:"Agent run failed.";await supabase.from("agent_runs").update({status:"failed",error_message:message,finished_at:new Date().toISOString()}).eq("id",run.id);return NextResponse.json({error:message},{status:500});}
}
