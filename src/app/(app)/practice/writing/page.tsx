"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import AIHelp from "../ai-help";

type Version = { id: string; versionNumber: number; body: string; createdAt: string };
type Writing = { id: string; prompt?: string; topic?: string; versions: Version[] };
type Item = { id: string; expression: string };
type Page<T> = { items: T[]; nextCursor?: string };

export default function WritingPage() {
  const [writings, setWritings] = useState<Writing[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [prompt, setPrompt] = useState("");
  const [topic, setTopic] = useState("");
  const [draft, setDraft] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const pending = useRef<{ key: string; signature: string } | null>(null);
  const selected = writings.find((writing) => writing.id === selectedId);
  const load = useCallback(async () => {
    const [writingResponse, itemResponse] = await Promise.all([fetch("/api/v1/me/writings?limit=50", { cache: "no-store" }), fetch("/api/v1/me/items?limit=20", { cache: "no-store" })]);
    if (writingResponse.ok) setWritings((await writingResponse.json() as Page<Writing>).items);
    if (itemResponse.ok) setItems((await itemResponse.json() as Page<Item>).items);
  }, []);
  useEffect(() => { async function initial() { await load(); } void initial(); }, [load]);
  function choose(writing: Writing) {
    setSelectedId(writing.id); setPrompt(writing.prompt ?? ""); setTopic(writing.topic ?? "");
    setDraft(writing.versions.at(-1)?.body ?? ""); pending.current = null; setMessage("");
  }
  function startNew() { setSelectedId(""); setPrompt(""); setTopic(""); setDraft(""); pending.current = null; setMessage(""); }
  async function save() {
    if (!draft.trim()) return;
    setBusy(true); setMessage("Salvando…");
    const signature = JSON.stringify({ selectedId, draft, prompt, topic });
    if (pending.current?.signature !== signature) pending.current = { key: crypto.randomUUID(), signature };
    try {
      const path = selectedId ? `/api/v1/me/writings/${selectedId}/versions` : "/api/v1/me/writings";
      const response = await fetch(path, { method: "POST", headers: { "content-type": "application/json", "Idempotency-Key": pending.current.key }, body: JSON.stringify(selectedId ? { body: draft } : { body: draft, ...(prompt ? { prompt } : {}), ...(topic ? { topic } : {}) }) });
      if (!response.ok) { setMessage(response.status === 409 ? "Conflito ao salvar. Confira o texto antes de tentar novamente." : "Não foi possível salvar. Seu texto permanece no editor; tente novamente."); return; }
      const saved = await response.json() as Writing | Version;
      if (!selectedId) setSelectedId((saved as Writing).id);
      pending.current = null; setMessage("Versão salva"); await load();
    } catch { setMessage("Falha de rede. Seu texto permanece no editor; tente novamente."); }
    finally { setBusy(false); }
  }
  async function remove() {
    if (!selectedId) return;
    const response = await fetch(`/api/v1/me/writings/${selectedId}`, { method: "DELETE" });
    if (response.ok) { startNew(); setMessage("Texto excluído"); await load(); }
    else setMessage(response.status === 503 ? "Exclusão indisponível. O texto continua salvo." : "Não foi possível excluir o texto.");
  }
  return <main><h1>Escrita</h1><p className="muted">Escreva livremente ou responda a um desafio. Cada salvamento cria uma versão; seus textos anteriores permanecem disponíveis.</p>
    <section className="card"><h2>Meus textos</h2><button onClick={startNew}>Novo texto</button>{writings.length === 0 ? <p className="muted">Nenhum texto salvo.</p> : <ul>{writings.map((writing) => <li key={writing.id}><button className="button secondary" onClick={() => choose(writing)}>{writing.prompt || writing.topic || writing.versions[0]?.body.slice(0, 40) || "Texto"}</button> · {writing.versions.length} {writing.versions.length === 1 ? "versão" : "versões"}</li>)}</ul>}</section>
    <section className="card"><h2>{selected ? "Reescrever texto" : "Novo texto"}</h2><label htmlFor="writing-prompt">Desafio opcional</label><input id="writing-prompt" value={prompt} onChange={(event) => setPrompt(event.target.value)} maxLength={500} disabled={Boolean(selected)}/><label htmlFor="writing-topic">Tema opcional</label><input id="writing-topic" value={topic} onChange={(event) => setTopic(event.target.value)} maxLength={80} disabled={Boolean(selected)}/><label htmlFor="writing-body">Seu texto</label><textarea id="writing-body" value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={10000} rows={10}/><div className="actions"><button disabled={busy || !draft.trim()} onClick={() => void save()}>{busy ? "Salvando…" : "Salvar versão"}</button>{selected && <button onClick={() => void remove()}>Excluir texto</button>}</div></section>
    {selected && <section className="card"><h2>Versões anteriores</h2><ol>{selected.versions.map((version) => <li key={version.id}><strong>Versão {version.versionNumber}</strong> · {new Date(version.createdAt).toLocaleString("pt-BR")}<p>{version.body}</p></li>)}</ol></section>}
    <section className="card"><h2>Ideias do seu vocabulário</h2><p className="muted">Você pode usar qualquer item abaixo na escrita. Eles são sugestões, não tarefas.</p>{items.length === 0 ? <p className="muted">Salve palavras ou chunks em Itens para receber sugestões aqui.</p> : <ul>{items.map((item) => <li key={item.id}>{item.expression}</li>)}</ul>}</section>
    <AIHelp writingVersionId={selected?.versions.at(-1)?.id} onUseSuggestion={(suggestion) => setDraft((current) => `${current}${current ? "\n" : ""}${suggestion}`)}/>
    {message && <p role="status" className="status">{message}</p>}
  </main>;
}
