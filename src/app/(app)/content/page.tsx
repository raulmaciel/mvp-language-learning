"use client";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

type CatalogMaterial = { id: string; kind: string; title: string; description: string; level: string; estimatedMinutes: number; sourceName: string; accessConditions: string; license: string; url?: string; body?: string; transcript?: string };
type PersonalMaterial = { id: string; materialId?: string; externalUrl?: string; externalTitle?: string; status: string; interest?: string; comprehension?: number; difficulty?: number; createdAt: string };
type Page<T> = { items: T[]; nextCursor?: string };

export default function ContentPage() {
  const router = useRouter();
  const [catalog, setCatalog] = useState<CatalogMaterial[]>([]);
  const [personal, setPersonal] = useState<PersonalMaterial[]>([]);
  const [catalogCursor, setCatalogCursor] = useState<string>();
  const [personalCursor, setPersonalCursor] = useState<string>();
  const [level, setLevel] = useState("");
  const [kind, setKind] = useState("");
  const [maxMinutes, setMaxMinutes] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const loadPersonal = useCallback(async (cursor?: string) => {
    const response = await fetch(`/api/v1/me/materials?limit=20${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`, { cache: "no-store" });
    if (response.status === 401) { router.replace("/login"); return; }
    if (!response.ok) { setMessage("Não foi possível carregar seus materiais."); return; }
    const page = await response.json() as Page<PersonalMaterial>;
    setPersonal((current) => cursor ? [...current, ...page.items] : page.items);
    setPersonalCursor(page.nextCursor);
  }, [router]);
  const loadCatalog = useCallback(async (cursor?: string) => {
    const params = new URLSearchParams({ limit: "20" });
    if (level) params.set("level", level);
    if (kind) params.set("kind", kind);
    if (maxMinutes) params.set("maxMinutes", maxMinutes);
    if (cursor) params.set("cursor", cursor);
    const response = await fetch(`/api/v1/materials?${params}`, { cache: "no-store" });
    if (response.status === 401) { router.replace("/login"); return; }
    if (!response.ok) { setMessage("Confira os filtros do catálogo."); return; }
    const page = await response.json() as Page<CatalogMaterial>;
    setCatalog((current) => cursor ? [...current, ...page.items] : page.items);
    setCatalogCursor(page.nextCursor);
  }, [router, level, kind, maxMinutes]);
  useEffect(() => { async function load() { await Promise.all([loadPersonal(), loadCatalog()]); } void load(); }, [loadPersonal, loadCatalog]);

  async function registerExternal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage("");
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const response = await fetch("/api/v1/me/materials", { method: "POST", headers: { "content-type": "application/json", "Idempotency-Key": crypto.randomUUID() }, body: JSON.stringify({ externalUrl: form.get("url"), externalTitle: form.get("title"), status: "planned" }) });
    if (response.ok) { formElement.reset(); setMessage("Material registrado"); await loadPersonal(); }
    else setMessage(response.status === 409 ? "Este pedido já foi usado com outros dados." : "Não foi possível registrar o material.");
    setBusy(false);
  }
  async function saveCatalog(id: string) {
    setBusy(true); setMessage("");
    const response = await fetch("/api/v1/me/materials", { method: "POST", headers: { "content-type": "application/json", "Idempotency-Key": crypto.randomUUID() }, body: JSON.stringify({ materialId: id, status: "planned" }) });
    if (response.ok) { setMessage("Material salvo na sua lista"); await loadPersonal(); }
    else setMessage("Não foi possível salvar o material.");
    setBusy(false);
  }
  async function changeStatus(id: string, status: string) {
    const response = await fetch(`/api/v1/me/materials/${id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ status }) });
    if (response.ok) await loadPersonal(); else setMessage("Não foi possível atualizar o material.");
  }
  async function remove(id: string) {
    const response = await fetch(`/api/v1/me/materials/${id}`, { method: "DELETE" });
    if (response.ok) { setMessage("Material excluído"); await loadPersonal(); }
    else setMessage(response.status === 503 ? "Exclusão indisponível neste ambiente. Seus dados continuam salvos." : "Não foi possível excluir o material.");
  }
  return <main><h1>Conteúdo</h1><p className="muted">Explore materiais com fonte e condições de acesso visíveis. Links externos abrem no site de origem.</p>
    <section className="card"><h2>Catálogo curado</h2><label htmlFor="level-filter">Nível</label><select id="level-filter" value={level} onChange={(event) => setLevel(event.target.value)}><option value="">Todos</option><option value="beginner">Iniciante</option><option value="elementary">Elementar</option><option value="intermediate">Intermediário</option><option value="advanced">Avançado</option></select><label htmlFor="kind-filter">Formato</label><select id="kind-filter" value={kind} onChange={(event) => setKind(event.target.value)}><option value="">Todos</option><option value="short_text">Texto</option><option value="audio">Áudio</option><option value="video">Vídeo</option><option value="external">Link</option></select><label htmlFor="minutes-filter">Até quantos minutos</label><input id="minutes-filter" type="number" min="1" max="180" value={maxMinutes} onChange={(event) => setMaxMinutes(event.target.value)}/>{catalog.length === 0 ? <p className="muted">Ainda não há obras aprovadas no catálogo. Você pode registrar um link externo abaixo.</p> : catalog.map((item) => <article className="card" key={item.id}><h3>{item.title}</h3><p>{item.description}</p><p>{item.estimatedMinutes} min · {item.level}</p><p>Fonte: {item.sourceName} · Licença: {item.license}</p><p>Acesso: {item.accessConditions}</p>{item.body && <p>{item.body}</p>}{item.transcript && <details><summary>Transcrição</summary><p>{item.transcript}</p></details>}{item.url && <p><a href={item.url} target="_blank" rel="noopener noreferrer">Abrir material na origem</a></p>}<button disabled={busy} onClick={() => void saveCatalog(item.id)}>Salvar na minha lista</button></article>)}{catalogCursor && <button onClick={() => void loadCatalog(catalogCursor)}>Mais materiais</button>}</section>
    <section className="card"><h2>Registrar link externo</h2><form onSubmit={registerExternal}><label htmlFor="external-title">Título externo</label><input id="external-title" name="title" required maxLength={200}/><label htmlFor="external-url">URL externa</label><input id="external-url" name="url" type="url" pattern="https://.*" placeholder="https://" required/><div className="actions"><button disabled={busy}>Registrar material</button></div></form></section>
    <section className="card"><h2>Meus materiais</h2>{personal.length === 0 ? <p className="muted">Nenhum material registrado.</p> : <ul>{personal.map((item) => <li key={item.id}><span>{item.externalTitle ?? catalog.find((entry) => entry.id === item.materialId)?.title ?? "Material curado"}</span> · {item.status}{item.externalUrl && <> · <a href={item.externalUrl} target="_blank" rel="noopener noreferrer">Abrir link</a></>}<div className="actions"><button onClick={() => void changeStatus(item.id, "completed")}>Concluir</button><button onClick={() => void remove(item.id)}>Excluir</button></div></li>)}</ul>}{personalCursor && <button onClick={() => void loadPersonal(personalCursor)}>Mais registros</button>}</section>
    {message && <p role="status" className="status">{message}</p>}
  </main>;
}
