"use client";
import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function Login() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError("");
    const form = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/auth/sign-in/email", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: form.get("email"), password: form.get("password") }) });
      if (!response.ok) throw new Error("Confira email, senha e verificação da conta.");
      router.push("/profile"); router.refresh();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Não foi possível entrar."); }
    finally { setBusy(false); }
  }
  return <main className="shell"><Link href="/">← Início</Link><section className="card"><h1>Entrar</h1><form onSubmit={submit}><label htmlFor="email">Email</label><input id="email" name="email" type="email" autoComplete="email" required/><label htmlFor="password">Senha</label><input id="password" name="password" type="password" autoComplete="current-password" required/><div className="actions"><button disabled={busy}>Entrar</button></div></form>{error && <p role="alert" className="status error">{error}</p>}<p>Primeira vez? <Link href="/register">Crie sua conta</Link>.</p></section></main>;
}
