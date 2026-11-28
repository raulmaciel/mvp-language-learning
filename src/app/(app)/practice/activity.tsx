"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { readingQuestions } from "@/modules/practice/activities";

type Mode = "reading" | "listening" | "speaking";
type Material = { id: string; kind: string; title: string; description: string; url?: string; body?: string; transcript?: string; estimatedMinutes: number; sourceName: string; accessConditions: string; license: string; supportsShadowing: boolean };
type Personal = { id: string; externalUrl?: string; externalTitle?: string };
type Session = { id: string; state: string; actualSeconds: number };
type Page<T> = { items: T[] };
const titles = { reading: "Leitura", listening: "Escuta", speaking: "Fala e shadowing" };

export default function ActivityPage({ mode }: { mode: Mode }) {
  const [catalog, setCatalog] = useState<Material[]>([]);
  const [personal, setPersonal] = useState<Personal[]>([]);
  const [items, setItems] = useState<string[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [minutes, setMinutes] = useState(5);
  const [session, setSession] = useState<Session | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [readDone, setReadDone] = useState(false);
  const [comprehension, setComprehension] = useState(3);
  const [difficulty, setDifficulty] = useState(3);
  const [expression, setExpression] = useState("");
  const [meaning, setMeaning] = useState("");
  const [excerpt, setExcerpt] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recordingUrl, setRecordingUrl] = useState("");
  const startedAt = useRef<number | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const selected = catalog.find((entry) => entry.id === selectedId);
  const personalSelected = personal.find((entry) => entry.id === selectedId);
  const load = useCallback(async () => {
    const [catalogResponse, personalResponse, itemResponse] = await Promise.all([
      fetch("/api/v1/materials?limit=50", { cache: "no-store" }),
      fetch("/api/v1/me/materials?limit=50", { cache: "no-store" }),
      fetch("/api/v1/me/items?limit=20", { cache: "no-store" }),
    ]);
    if (catalogResponse.ok) {
      const page = await catalogResponse.json() as Page<Material>;
      setCatalog(page.items.filter((entry) => mode === "reading" ? ["short_text", "external"].includes(entry.kind) : mode === "listening" ? ["audio", "video", "external"].includes(entry.kind) : entry.supportsShadowing && ["audio", "video"].includes(entry.kind)));
    }
    if (personalResponse.ok && mode !== "speaking") setPersonal((await personalResponse.json() as Page<Personal>).items);
    if (itemResponse.ok && mode === "speaking") setItems((await itemResponse.json() as Page<{ expression: string }>).items.map((item) => item.expression));
  }, [mode]);
  useEffect(() => { async function initial() { await load(); } void initial(); }, [load]);
  useEffect(() => {
    if (!session || session.state !== "active") return;
    const timer = window.setInterval(() => { if (startedAt.current !== null) setElapsed(Math.floor((Date.now() - startedAt.current) / 1000)); }, 1000);
    return () => window.clearInterval(timer);
  }, [session]);
  useEffect(() => () => { stream.current?.getTracks().forEach((track) => track.stop()); if (recordingUrl) URL.revokeObjectURL(recordingUrl); }, [recordingUrl]);
  async function start() {
    setBusy(true); setMessage("");
    const response = await fetch("/api/v1/me/sessions", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ activityKind: mode, skill: mode, estimatedMinutes: minutes, ...(selected ? { materialId: selected.id } : {}), ...(personalSelected ? { learnerMaterialId: personalSelected.id } : {}) }) });
    if (response.ok) { setSession(await response.json()); startedAt.current = Date.now(); setElapsed(0); setReadDone(false); setMessage("Prática em andamento"); }
    else setMessage("Não foi possível iniciar. Confira o material e a duração.");
    setBusy(false);
  }
  async function finish() {
    if (!session) return;
    setBusy(true);
    const response = await fetch(`/api/v1/me/sessions/${session.id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ state: "completed", actualSeconds: Math.min(10800, elapsed), comprehension, difficulty }) });
    if (response.ok) { setSession(await response.json()); startedAt.current = null; setMessage("Prática registrada"); }
    else setMessage("Não foi possível registrar a prática. Tente novamente.");
    setBusy(false);
  }
  async function saveItem() {
    if (!expression.trim() || !meaning.trim()) return;
    setBusy(true);
    try {
      const response = await fetch("/api/v1/me/items", { method: "POST", headers: { "content-type": "application/json", "Idempotency-Key": crypto.randomUUID() }, body: JSON.stringify({ kind: expression.trim().includes(" ") ? "chunk" : "word", expression, meaning, ...(selected ? { materialId: selected.id } : {}), ...(personalSelected ? { learnerMaterialId: personalSelected.id } : {}), ...(excerpt ? { contextExcerpt: excerpt } : {}) }) });
      if (response.ok) { setExpression(""); setMeaning(""); setExcerpt(""); setMessage("Item salvo para revisão"); }
      else setMessage("Não foi possível salvar o item.");
    } catch { setMessage("Falha de rede ao salvar o item."); }
    finally { setBusy(false); }
  }
  async function startRecording() {
    try {
      const media = await navigator.mediaDevices.getUserMedia({ audio: true });
      const nextRecorder = new MediaRecorder(media), chunks: BlobPart[] = [];
      stream.current = media; recorder.current = nextRecorder;
      nextRecorder.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
      nextRecorder.onstop = () => { setRecordingUrl(URL.createObjectURL(new Blob(chunks, { type: nextRecorder.mimeType }))); media.getTracks().forEach((track) => track.stop()); stream.current = null; setRecording(false); };
      nextRecorder.start(); setRecording(true); setMessage("Gravação apenas neste dispositivo");
    } catch { setMessage("Microfone indisponível. Você pode ouvir e repetir sem gravar."); }
  }
  const remaining = minutes - elapsed / 60;
  return <main><h1>{titles[mode]}</h1><p className="muted">Escolha um material, pratique no seu ritmo e registre o tempo. Fonte e condições de acesso aparecem junto ao material.</p>
    <section className="card"><h2>Material</h2><label htmlFor="practice-material">Escolher material</label><select id="practice-material" value={selectedId} disabled={Boolean(session?.state === "active")} onChange={(event) => setSelectedId(event.target.value)}><option value="">Sem material</option>{catalog.map((entry) => <option key={entry.id} value={entry.id}>{entry.title}</option>)}{mode !== "speaking" && personal.map((entry) => <option key={entry.id} value={entry.id}>{entry.externalTitle ?? "Link externo"}</option>)}</select>{!catalog.length && !personal.length && <p className="muted">Nenhum material disponível. <Link href="/content">Registre um link externo</Link> ou pratique sem material.</p>}{(selected || personalSelected) && <article><h3>{selected?.title ?? personalSelected?.externalTitle}</h3>{selected && <><p>{selected.description}</p><p>Fonte: {selected.sourceName} · Licença: {selected.license}</p><p>Acesso: {selected.accessConditions}</p>{selected.body && <p>{selected.body}</p>}{selected.transcript && mode !== "reading" && <details><summary>Transcrição do material</summary><p>{selected.transcript}</p></details>}</>}{(selected?.url || personalSelected?.externalUrl) && <p><a href={selected?.url ?? personalSelected?.externalUrl} target="_blank" rel="noopener noreferrer">Abrir material na origem</a></p>}{selected?.kind === "audio" && selected.url && <audio controls src={selected.url} aria-label="Ouvir material de referência"/>}</article>}</section>
    <section className="card"><h2>Registrar prática</h2><label htmlFor="practice-minutes">Duração prevista em minutos</label><input id="practice-minutes" type="number" min="1" max={selected?.estimatedMinutes ?? 180} value={minutes} onChange={(event) => setMinutes(Number(event.target.value))} disabled={Boolean(session?.state === "active")}/>{!session || session.state === "completed" ? <button disabled={busy || minutes < 1 || (selected ? minutes > selected.estimatedMinutes : false) || (mode === "speaking" && !selected)} onClick={() => void start()}>Começar prática</button> : <><p>Tempo decorrido: {elapsed} segundos</p>{mode === "reading" && <><button onClick={() => setReadDone(true)}>Terminei a leitura</button>{readDone && readingQuestions(remaining).length > 0 && <div><p>Perguntas opcionais para o tempo restante:</p>{readingQuestions(remaining).map((question) => <p key={question}>{question}</p>)}</div>}</>}{mode === "listening" && <p>Ouça novamente quantas vezes quiser usando os controles do material.</p>}{mode === "speaking" && <><p>Ouça o áudio de referência e repita quantas vezes quiser.</p>{items.length > 0 && <p>Sugestões opcionais: {items.join(", ")}</p>}{!recording ? <button onClick={() => void startRecording()}>Gravar minha voz neste dispositivo</button> : <button onClick={() => recorder.current?.stop()}>Parar gravação</button>}{recordingUrl && <audio controls src={recordingUrl} aria-label="Ouvir minha gravação"/>}</>}<label htmlFor="practice-comprehension">Compreensão (1 a 5)</label><input id="practice-comprehension" type="number" min="1" max="5" value={comprehension} onChange={(event) => setComprehension(Number(event.target.value))}/><label htmlFor="practice-difficulty">Dificuldade (1 a 5)</label><input id="practice-difficulty" type="number" min="1" max="5" value={difficulty} onChange={(event) => setDifficulty(Number(event.target.value))}/><button disabled={busy} onClick={() => void finish()}>Concluir prática</button></>}</section>
    {mode !== "speaking" && <section className="card"><h2>Salvar palavra ou chunk</h2><label htmlFor="practice-expression">Expressão</label><input id="practice-expression" value={expression} onChange={(event) => setExpression(event.target.value)}/><label htmlFor="practice-meaning">Significado</label><input id="practice-meaning" value={meaning} onChange={(event) => setMeaning(event.target.value)}/><label htmlFor="practice-excerpt">Trecho de contexto opcional</label><input id="practice-excerpt" value={excerpt} onChange={(event) => setExcerpt(event.target.value)}/><button disabled={busy} onClick={() => void saveItem()}>Salvar item</button></section>}
    {message && <p role="status" className="status">{message}</p>}
  </main>;
}
