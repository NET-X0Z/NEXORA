"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

export default function RegisterPage() {
  const [name,setName]=useState(""); const [email,setEmail]=useState("");
  const [password,setPassword]=useState(""); const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(false);
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage("");
    try {
      const supabase=createClient();
      const {data,error}=await supabase.auth.signUp({email,password,options:{data:{display_name:name},emailRedirectTo:`${window.location.origin}/auth/confirm`}});
      if(error) throw error;
      setMessage(data.session?"Akun berhasil dibuat. Silakan masuk.":"Pendaftaran berhasil. Periksa email untuk verifikasi jika diwajibkan.");
    } catch(error) { setMessage(error instanceof Error?error.message:"Pendaftaran gagal."); }
    finally { setBusy(false); }
  }
  return <main className="auth-shell"><form className="auth-card" onSubmit={submit}>
    <Link className="brand" href="/">NEXORA<span>.</span></Link><p className="eyebrow">CREATE YOUR ACCOUNT</p>
    <h1>Mulai membangun.</h1>
    <label>Nama tampilan<input required minLength={2} maxLength={80} value={name} onChange={e=>setName(e.target.value)}/></label>
    <label>Email<input type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)}/></label>
    <label>Password<input type="password" autoComplete="new-password" minLength={8} required value={password} onChange={e=>setPassword(e.target.value)}/></label>
    {message&&<p className="form-message" role="status">{message}</p>}
    <button className="primary full" disabled={busy}>{busy?"Membuat akun...":"Buat akun"}</button>
    <p className="auth-foot">Sudah punya akun? <Link href="/login">Masuk</Link></p>
  </form></main>;
}
