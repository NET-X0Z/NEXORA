import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
type RpcClient={rpc:(name:string,args:Record<string,string>)=>Promise<{data:string|null;error:{message:string}|null}>};
export async function POST(request:Request){
 const supabase=await createClient();const {data,error:authError}=await supabase.auth.getClaims();
 if(authError||!data?.claims?.sub)return NextResponse.json({error:"Login diperlukan."},{status:401});
 let body:unknown;try{body=await request.json();}catch{return NextResponse.json({error:"Format request tidak valid."},{status:400});}
 if(!body||typeof body!=="object"||!("name" in body)||!("slug" in body))return NextResponse.json({error:"Nama dan slug wajib diisi."},{status:400});
 const {name,slug}=body as {name:unknown;slug:unknown};
 if(typeof name!=="string"||typeof slug!=="string"||name.trim().length<2||name.trim().length>80||!/^[a-z0-9-]{2,60}$/.test(slug))return NextResponse.json({error:"Nama atau slug tidak valid."},{status:400});
 const rpc=supabase as unknown as RpcClient;const result=await rpc.rpc("create_organization_safe",{p_name:name,p_slug:slug});
 if(result.error){const duplicate=result.error.message.toLowerCase().includes("duplicate");return NextResponse.json({error:duplicate?"Slug sudah digunakan. Ganti nama organisasi.":result.error.message},{status:duplicate?409:400});}
 return NextResponse.json({id:result.data},{status:201});
}
