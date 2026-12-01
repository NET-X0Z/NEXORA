"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const [email,setEmail]=useState("");
  const [password,setPassword]=useState("");
  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(false);

  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage("");
    try {
      const supabase=createClient();
      const {error}=await supabase.auth.signInWithPassword({email,password});
      if(error) throw error;
      window.location.assign("/dashboard");
    } catch(error) { setMessage(error instanceof Error?error.message:"Login gagal."); }
    finally { setBusy(false); }
  }

  return <main className="auth-shell"><form className="auth-card" onSubmit={submit}>
    <Link className="brand" href="/">NEXORA<span>.</span></Link>
    <p className="eyebrow">WELCOME BACK</p><h1>Masuk ke ruang kerja.</h1>
    <label>Email<input type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)}/></label>
    <label>Password<input type="password" autoComplete="current-password" required minLength={8} value={password} onChange={e=>setPassword(e.target.value)}/></label>
    {message&&<p className="form-message" role="alert">{message}</p>}
    <button className="primary full" disabled={busy}>{busy?"Memproses...":"Masuk"}</button>
    <p className="auth-foot">Belum punya akun? <Link href="/register">Daftar</Link></p>
  </form></main>;
}
