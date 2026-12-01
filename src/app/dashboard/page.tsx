import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import Workspace from "./workspace";
export const dynamic = "force-dynamic";
export default async function DashboardPage(){
 const supabase=await createClient();
 const {data,error}=await supabase.auth.getClaims();
 if(error||!data?.claims)redirect("/login");
 const userId=typeof data.claims.sub==="string"?data.claims.sub:"";
 const email=typeof data.claims.email==="string"?data.claims.email:"Account";
 if(!userId)redirect("/login");
 return <Workspace email={email} userId={userId}/>;
}
