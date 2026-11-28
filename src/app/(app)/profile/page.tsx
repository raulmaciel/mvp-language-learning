"use client";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

type Window = { id: string; label: string; durationMinutes: number; recurrence: "none" | "daily" | "weekdays" | "weekly"; weekdays: number[]; localStartTime?: string; context?: string; capabilities: typeof capabilities };
const capabilities = { canListen: false, canSpeak: false, canRead: true, canWrite: true };

export default function ProfilePage() {
  const router = useRouter();
  const [level, setLevel] = useState("beginner");
  const [goals, setGoals] = useState("");
  const [interests, setInterests] = useState("");
  const [timezone, setTimezone] = useState("America/Sao_Paulo");
  const [windows, setWindows] = useState<Window[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    async function load() {
      const response = await fetch("/api/v1/me/profile", { cache: "no-store" });
      if (response.status === 401 || response.status === 403) { router.replace("/login"); return; }
      if (response.ok) { const profile = await response.json(); setLevel(profile.level); setGoals(profile.goals); setInterests(profile.interests.join(", ")); setTimezone(profile.timezone); }
      const found = await fetch("/api/v1/me/windows", { cache: "no-store" });
      if (found.ok) setWindows(await found.json());
    }
    void load();
  }, [router]);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/v1/me/profile", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ level, goals, interests: interests.split(",").map((s) => s.trim()).filter(Boolean), timezone }) });
      if (!response.ok) throw new Error("Confira os dados do perfil.");
      setMessage("Perfil salvo");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Falha ao salvar."); }
    finally { setBusy(false); }
  }
  async function addWindow(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage("");
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const response = await fetch("/api/v1/me/windows", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ label: form.get("label"), durationMinutes: Number(form.get("duration")), recurrence: "none", capabilities }) });
    if (response.ok) { const data = await response.json(); setWindows((current) => [...current, data]); setMessage("Janela adicionada"); formElement.reset(); }
    else setMessage("Não foi possível adicionar a janela.");
    setBusy(false);
  }
  async function removeWindow(id: string) {
    const response = await fetch(`/api/v1/me/windows/${id}`, { method: "DELETE" });
    if (response.ok) setWindows((current) => current.filter((window) => window.id !== id));
    else setMessage("Não foi possível excluir a janela.");
  }
  async function changeWindowDuration(entry: Window, durationMinutes: number) {
    setBusy(true); setMessage("");
    const response = await fetch(`/api/v1/me/windows/${entry.id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ label: entry.label, durationMinutes, recurrence: entry.recurrence, weekdays: entry.weekdays, ...(entry.localStartTime ? { localStartTime: entry.localStartTime } : {}), ...(entry.context ? { context: entry.context } : {}), capabilities: entry.capabilities }) });
    if (response.ok) { const updated = await response.json() as Window; setWindows((current) => current.map((window) => window.id === entry.id ? updated : window)); setMessage("Janela atualizada"); }
    else setMessage("Não foi possível atualizar a janela.");
    setBusy(false);
  }
  return <main><h1>Seu perfil</h1><p className="muted">Comece com seus objetivos e interesses. Você pode alterá-los depois.</p><section className="card"><h2>Aprendizado</h2><form onSubmit={save}><label htmlFor="level">Nível de inglês</label><select id="level" value={level} onChange={(event) => setLevel(event.target.value)}><option value="beginner">Iniciante</option><option value="elementary">Elementar</option><option value="intermediate">Intermediário</option><option value="advanced">Avançado</option></select><label htmlFor="goals">Objetivo</label><textarea id="goals" value={goals} onChange={(event) => setGoals(event.target.value)} maxLength={500} required/><label htmlFor="interests">Interesses</label><input id="interests" value={interests} onChange={(event) => setInterests(event.target.value)} placeholder="música, viagens" required/><p className="muted">Separe os interesses por vírgulas.</p><label htmlFor="timezone">Fuso horário</label><input id="timezone" value={timezone} onChange={(event) => setTimezone(event.target.value)} required/><div className="actions"><button disabled={busy}>Salvar perfil</button></div></form>{message && <p role="status" className="status">{message}</p>}</section><section className="card"><h2>Janelas de estudo</h2><form onSubmit={addWindow}><label htmlFor="label">Nome da janela</label><input id="label" name="label" placeholder="Pausa do almoço" required/><label htmlFor="duration">Duração em minutos</label><input id="duration" name="duration" type="number" min="1" max="180" required/><button disabled={busy}>Adicionar janela</button></form>{windows.length === 0 ? <p className="muted">Nenhuma janela salva. Você ainda pode estudar por alguns minutos espontaneamente.</p> : <ul>{windows.map((window) => <li key={window.id}>{window.label} · <form onSubmit={(event) => { event.preventDefault(); void changeWindowDuration(window, Number(new FormData(event.currentTarget).get("duration"))); }}><label htmlFor={`window-${window.id}`}>Duração em minutos</label><input id={`window-${window.id}`} name="duration" type="number" min="1" max="180" defaultValue={window.durationMinutes} required/><button disabled={busy}>Atualizar janela</button></form><button type="button" onClick={() => void removeWindow(window.id)}>Excluir</button></li>)}</ul>}</section></main>;
}
