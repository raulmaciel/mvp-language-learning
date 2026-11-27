"use client";
import { useState, type FormEvent } from "react";
import Link from "next/link";

export default function Register() {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage("");
    const form = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/auth/sign-up/email", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: form.get("name"), email: form.get("email"), password: form.get("password") }) });
      if (!response.ok) throw new Error("Não foi possível criar a conta. Confira os dados.");
      setMessage("Confira seu email para verificar a conta. Depois, entre para começar.");
    } catch (cause) { setMessage(cause instanceof Error ? cause.message : "Tente novamente."); }
    finally { setBusy(false); }
  }
  return <main className="shell"><Link href="/">← Início</Link><section className="card"><h1>Criar conta</h1><form onSubmit={submit}><label htmlFor="name">Nome</label><input id="name" name="name" required/><label htmlFor="email">Email</label><input id="email" name="email" type="email" autoComplete="email" required/><label htmlFor="password">Senha</label><input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required/><div className="actions"><button disabled={busy}>Criar conta</button></div></form>{message && <p role="status" className="status">{message}</p>}<p>Já tem conta? <Link href="/login">Entre</Link>.</p></section></main>;
}
