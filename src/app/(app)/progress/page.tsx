"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";

type Progress = { totalSeconds: number; secondsBySkill: Record<"reading" | "listening" | "speaking" | "writing", number>; completedActivities: number; dueReviews: number; itemsInStudy: number; daily: Array<{ date: string; seconds: number }>; weekly: Array<{ week: string; seconds: number }>; reviews: { scheduled: number; manual: number } };
type Goals = { targetMinutesWeek: number; targetSessionsWeek: number };
type Session = { id: string; skill: string; state: string; actualSeconds: number; startedAt: string };
type Page<T> = { items: T[]; nextCursor?: string };
const localDate = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const minutes = (seconds: number) => `${Math.round(seconds / 60)} min`;

export default function ProgressPage() {
  const [from, setFrom] = useState(() => localDate(new Date(Date.now() - 6 * 86_400_000)));
  const [to, setTo] = useState(() => localDate(new Date()));
  const [progress, setProgress] = useState<Progress | null>(null);
  const [goals, setGoals] = useState<Goals>({ targetMinutesWeek: 0, targetSessionsWeek: 0 });
  const [goalsLoaded, setGoalsLoaded] = useState(false);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [cursor, setCursor] = useState<string>();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const goalsRequestStarted = useRef(false);
  const loadProgress = useCallback(async () => {
    const response = await fetch(`/api/v1/me/progress?from=${from}&to=${to}`, { cache: "no-store" });
    if (response.ok) setProgress(await response.json()); else setMessage("Confira o intervalo de datas.");
  }, [from, to]);
  const loadSessions = useCallback(async (next?: string) => {
    const response = await fetch(`/api/v1/me/sessions?limit=20${next ? `&cursor=${encodeURIComponent(next)}` : ""}`, { cache: "no-store" });
    if (!response.ok) return;
    const page = await response.json() as Page<Session>;
    setSessions((current) => next ? [...current, ...page.items] : page.items);
    setCursor(page.nextCursor);
  }, []);
  useEffect(() => {
    async function load() { await loadProgress(); }
    void load();
  }, [loadProgress]);
  useEffect(() => {
    async function load() { await loadSessions(); }
    void load();
  }, [loadSessions]);
  useEffect(() => {
    if (goalsRequestStarted.current) return;
    goalsRequestStarted.current = true;
    async function loadGoals() {
      try {
        const response = await fetch("/api/v1/me/goals", { cache: "no-store" });
        if (response.ok) setGoals(await response.json()); else setMessage("Não foi possível carregar as metas.");
      } catch { setMessage("Falha de rede ao carregar as metas."); }
      finally { setGoalsLoaded(true); }
    }
    void loadGoals();
  }, []);
  async function saveGoals() {
    setBusy(true); setMessage("");
    const response = await fetch("/api/v1/me/goals", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(goals) });
    if (response.ok) { setGoals(await response.json()); setMessage("Metas atualizadas"); }
    else setMessage("Não foi possível salvar as metas.");
    setBusy(false);
  }
  return <main><h1>Seu progresso</h1><p className="muted">Veja o tempo registrado e ajuste suas metas conforme sua rotina. Pausas fazem parte do aprendizado.</p>
    <section className="card"><h2>Período</h2><label htmlFor="progress-from">De</label><input id="progress-from" type="date" value={from} onChange={(event) => setFrom(event.target.value)}/><label htmlFor="progress-to">Até</label><input id="progress-to" type="date" value={to} onChange={(event) => setTo(event.target.value)}/>{progress && <><p>Tempo total: {minutes(progress.totalSeconds)}</p><p>Atividades concluídas: {progress.completedActivities}</p><p>Itens em estudo: {progress.itemsInStudy} · Revisões pendentes: {progress.dueReviews}</p><p>Revisões no período: {progress.reviews.scheduled} agendadas, {progress.reviews.manual} manuais</p><h3>Tempo por habilidade</h3><ul>{Object.entries(progress.secondsBySkill).map(([skill, seconds]) => <li key={skill}>{skill}: {minutes(seconds)}</li>)}</ul><h3>Por dia</h3>{progress.daily.length === 0 ? <p className="muted">Ainda não há tempo registrado neste período. Você pode começar quando quiser.</p> : <ul>{progress.daily.map((entry) => <li key={entry.date}>{entry.date}: {minutes(entry.seconds)}</li>)}</ul>}<h3>Por semana</h3><ul>{progress.weekly.map((entry) => <li key={entry.week}>Semana de {entry.week}: {minutes(entry.seconds)}</li>)}</ul></>}</section>
    <section className="card"><h2>Metas flexíveis</h2><label htmlFor="goal-minutes">Minutos por semana</label><input id="goal-minutes" type="number" min="0" max="10080" value={goals.targetMinutesWeek} disabled={!goalsLoaded} onChange={(event) => setGoals((current) => ({ ...current, targetMinutesWeek: Number(event.target.value) }))}/><label htmlFor="goal-sessions">Sessões por semana</label><input id="goal-sessions" type="number" min="0" max="100" value={goals.targetSessionsWeek} disabled={!goalsLoaded} onChange={(event) => setGoals((current) => ({ ...current, targetSessionsWeek: Number(event.target.value) }))}/><button disabled={busy || !goalsLoaded} onClick={() => void saveGoals()}>Salvar metas</button><p><Link href="/profile">Ajustar perfil e janelas de estudo</Link></p></section>
    <section className="card"><h2>Histórico de sessões</h2>{sessions.length === 0 ? <p className="muted">Nenhuma sessão registrada ainda.</p> : <ul>{sessions.map((session) => <li key={session.id}>{new Date(session.startedAt).toLocaleString("pt-BR")} · {session.skill} · {session.state} · {minutes(session.actualSeconds)}</li>)}</ul>}{cursor && <button onClick={() => void loadSessions(cursor)}>Mais sessões</button>}</section>
    {message && <p role="status" className="status">{message}</p>}
  </main>;
}
