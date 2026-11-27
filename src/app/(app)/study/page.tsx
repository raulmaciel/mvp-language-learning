"use client";
import { useEffect, useState, type MouseEvent } from "react";
import { useRouter } from "next/navigation";

type Suggestion = { activityKind: "writing" | "reading" | "listening" | "speaking" | "review"; skill: "writing" | "reading" | "listening" | "speaking"; estimatedMinutes: number; reason: string; instructions?: string; materialId?: string };
type Session = { id: string; state: "active" | "interrupted" | "completed"; actualSeconds: number; startedAt: string };
type Window = { id: string; label: string; durationMinutes: number };

export default function StudyPage() {
  const router = useRouter();
  const [windows, setWindows] = useState<Window[]>([]);
  const [windowId, setWindowId] = useState("");
  const [minutes, setMinutes] = useState(5);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [session, setSession] = useState<Session | null>(null);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [draft, setDraft] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { void fetch("/api/v1/me/profile", { cache: "no-store" }).then((response) => { if (response.status === 401 || response.status === 403) router.replace("/login"); else if (response.status === 404) router.replace("/profile"); }); void fetch("/api/v1/me/windows", { cache: "no-store" }).then(async (response) => { if (response.ok) setWindows(await response.json()); }); }, [router]);
  async function suggest() {
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/v1/me/suggestions", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(windowId ? { windowId } : { durationMinutes: minutes }) });
      if (!response.ok) throw new Error("Salve seu perfil para receber sugestões.");
      setSuggestions(await response.json());
    } catch (error) { setMessage(error instanceof Error ? error.message : "Falha ao sugerir."); }
    finally { setBusy(false); }
  }
  async function start(suggestion: Suggestion, event: MouseEvent<HTMLButtonElement>) {
    setBusy(true); setMessage("");
    const response = await fetch("/api/v1/me/sessions", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ activityKind: suggestion.activityKind, skill: suggestion.skill, estimatedMinutes: suggestion.estimatedMinutes, ...(windowId ? { windowId } : {}), ...(suggestion.materialId ? { materialId: suggestion.materialId } : {}) }) });
    if (response.ok) { setSession(await response.json()); setStartedAt(event.timeStamp); setMessage("Sessão em andamento"); }
    else setMessage("Não foi possível iniciar a sessão.");
    setBusy(false);
  }
  async function change(state: "completed" | "interrupted", event: MouseEvent<HTMLButtonElement>) {
    if (!session) return;
    setBusy(true);
    const actualSeconds = session.actualSeconds + (startedAt === null ? 0 : Math.max(0, Math.floor((event.timeStamp - startedAt) / 1000)));
    const response = await fetch(`/api/v1/me/sessions/${session.id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ state, actualSeconds }) });
    if (response.ok) { setSession(await response.json()); setStartedAt(null); setMessage(state === "completed" ? "Sessão concluída" : "Sessão interrompida"); }
    else setMessage("Não foi possível atualizar a sessão.");
    setBusy(false);
  }
  async function resume(event: MouseEvent<HTMLButtonElement>) {
    if (!session) return;
    setBusy(true);
    const response = await fetch(`/api/v1/me/sessions/${session.id}/resume`, { method: "POST" });
    if (response.ok) { setSession(await response.json()); setStartedAt(event.timeStamp); setMessage("Sessão em andamento"); }
    else setMessage("Não foi possível retomar a sessão.");
    setBusy(false);
  }
  return <main><h1>Estudar agora</h1><p className="muted">Diga quanto tempo você tem. Sem áudio ou microfone, a sugestão começa pela escrita.</p><section className="card"><h2>Tempo disponível</h2><label htmlFor="window">Janela salva</label><select id="window" value={windowId} onChange={(event) => setWindowId(event.target.value)}><option value="">Sessão espontânea</option>{windows.map((window) => <option key={window.id} value={window.id}>{window.label} · {window.durationMinutes} min</option>)}</select>{!windowId && <><label htmlFor="minutes">Minutos disponíveis</label><input id="minutes" type="number" min="1" max="180" value={minutes} onChange={(event) => setMinutes(Number(event.target.value))}/></>}<div className="actions"><button disabled={busy || Boolean(session && session.state !== "completed")} onClick={() => void suggest()}>Sugerir atividade</button></div></section>{suggestions.map((suggestion, index) => <section className="card" key={`${suggestion.activityKind}-${index}`}><h2>{suggestion.activityKind === "writing" ? "Escrita" : suggestion.activityKind}</h2><p>{suggestion.reason}</p><p>{suggestion.instructions}</p><p>{suggestion.estimatedMinutes} min</p><button disabled={busy || Boolean(session && session.state !== "completed")} onClick={(event) => void start(suggestion, event)}>Começar escrita</button></section>)}{session && <section className="card"><h2>Sua sessão</h2><p>{session.state === "active" ? "Sessão em andamento" : session.state === "interrupted" ? "Sessão interrompida" : "Sessão concluída"}</p><p>Tempo registrado: {session.actualSeconds} segundos</p>{session.state !== "completed" && <><label htmlFor="draft">Sua escrita</label><textarea id="draft" value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Escreva suas frases aqui"/><p className="muted">O rascunho fica apenas nesta página nesta etapa.</p></>}{session.state === "active" && <div className="actions"><button disabled={busy} onClick={(event) => void change("interrupted", event)}>Interromper</button><button disabled={busy} onClick={(event) => void change("completed", event)}>Concluir</button></div>}{session.state === "interrupted" && <button disabled={busy} onClick={(event) => void resume(event)}>Retomar</button>}</section>}{message && <p role="status" className="status">{message}</p>}</main>;
}
