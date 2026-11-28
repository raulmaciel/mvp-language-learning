"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

export default function PrivacyPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function grant(scope: "export" | "delete") {
    const response = await fetch("/api/v1/me/privacy/reauth", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password, scope }) });
    if (!response.ok) throw new Error("Não foi possível confirmar a senha.");
    return (await response.json() as { grant: string }).grant;
  }
  async function download(event: FormEvent) {
    event.preventDefault(); setBusy(true); setMessage("");
    try {
      const token = await grant("export");
      const response = await fetch("/api/v1/me/privacy/export", { headers: { "X-Privacy-Grant": token }, cache: "no-store" });
      if (!response.ok) throw new Error("Não foi possível exportar os dados.");
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a"); link.href = url; link.download = "meus-dados.json"; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      setMessage("Exportação iniciada.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Falha na exportação."); }
    finally { setBusy(false); setPassword(""); }
  }
  async function remove() {
    if (!window.confirm("Excluir sua conta e todos os dados de estudo? Esta ação não pode ser desfeita.")) return;
    setBusy(true); setMessage("");
    try {
      const token = await grant("delete");
      const response = await fetch("/api/v1/me/account", { method: "DELETE", headers: { "X-Privacy-Grant": token } });
      if (!response.ok) throw new Error("Não foi possível excluir a conta.");
      router.replace("/login?deleted=1");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Falha na exclusão."); }
    finally { setBusy(false); setPassword(""); }
  }
  return <main><h1>Privacidade</h1><p>Baixe uma cópia JSON dos seus dados ou exclua sua conta. Confirme sua senha para cada ação.</p><form onSubmit={download}><label htmlFor="privacy-password">Senha atual</label><input id="privacy-password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required maxLength={128} /><button type="submit" disabled={busy}>Baixar meus dados</button></form><button type="button" disabled={busy || !password} onClick={remove}>Excluir minha conta</button><p role="status" aria-live="polite">{message}</p></main>;
}
