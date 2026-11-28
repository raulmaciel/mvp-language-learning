"use client";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

type Item = { id: string; kind: "word" | "chunk"; expression: string; meaning: string; knownState: "unknown" | "known"; contextCount: number };
type Context = { id: string; excerpt?: string; location?: string; learnerMaterialId?: string; createdAt: string };
type Material = { id: string; externalTitle?: string; materialId?: string };
type List = { id: string; name: string; itemIds: string[] };
type Lexicon = { id: string; kind: "word" | "chunk"; expression: string; meaning: string; level: string; sourceName: string; frequencyBand?: string; frequencySource?: string; communicativeFunction?: string; example?: string };
type Page<T> = { items: T[]; nextCursor?: string };

export default function ItemsPage() {
  const router = useRouter();
  const [items, setItems] = useState<Item[]>([]);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [lists, setLists] = useState<List[]>([]);
  const [lexicon, setLexicon] = useState<Lexicon[]>([]);
  const [itemCursor, setItemCursor] = useState<string>();
  const [contextCursor, setContextCursor] = useState<string>();
  const [selected, setSelected] = useState<Item | null>(null);
  const [contexts, setContexts] = useState<Context[]>([]);
  const [kind, setKind] = useState<"word" | "chunk">("word");
  const [expression, setExpression] = useState("");
  const [meaning, setMeaning] = useState("");
  const [sourceId, setSourceId] = useState("");
  const [excerpt, setExcerpt] = useState("");
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const loadItems = useCallback(async (cursor?: string, query?: string) => {
    const params = new URLSearchParams({ limit: "20" });
    if (cursor) params.set("cursor", cursor);
    if (query) params.set("expression", query);
    const response = await fetch(`/api/v1/me/items?${params}`, { cache: "no-store" });
    if (response.status === 401) { router.replace("/login"); return; }
    if (!response.ok) { setMessage("Não foi possível carregar os itens."); return; }
    const page = await response.json() as Page<Item>;
    setItems((current) => cursor ? [...current, ...page.items] : page.items);
    setItemCursor(page.nextCursor);
  }, [router]);
  const loadContexts = useCallback(async (itemId: string, cursor?: string) => {
    const response = await fetch(`/api/v1/me/items/${itemId}/contexts?limit=20${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`, { cache: "no-store" });
    if (!response.ok) { setMessage("Não foi possível carregar os contextos."); return; }
    const page = await response.json() as Page<Context>;
    setContexts((current) => cursor ? [...current, ...page.items] : page.items);
    setContextCursor(page.nextCursor);
  }, []);
  const loadLists = useCallback(async () => { const response = await fetch("/api/v1/me/item-lists", { cache: "no-store" }); if (response.ok) setLists(await response.json()); }, []);
  useEffect(() => {
    async function load() {
      await Promise.all([loadItems(), loadLists(),
        fetch("/api/v1/me/materials?limit=50", { cache: "no-store" }).then(async (response) => { if (response.ok) setMaterials((await response.json() as Page<Material>).items); }),
        fetch("/api/v1/lexicon?limit=20", { cache: "no-store" }).then(async (response) => { if (response.ok) setLexicon((await response.json() as Page<Lexicon>).items); })]);
    }
    void load();
  }, [loadItems, loadLists]);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage("");
    const response = await fetch("/api/v1/me/items", { method: "POST", headers: { "content-type": "application/json", "Idempotency-Key": crypto.randomUUID() }, body: JSON.stringify({ kind, expression, meaning, ...(sourceId ? { learnerMaterialId: sourceId } : {}), ...(excerpt ? { contextExcerpt: excerpt } : {}) }) });
    if (response.ok) { const item = await response.json() as Item; setSelected(item); setMessage(response.status === 201 ? "Item salvo" : "Item reutilizado com novo contexto"); setExcerpt(""); await loadItems(); }
    else setMessage("Não foi possível salvar o item. Confira os dados e a origem.");
    setBusy(false);
  }
  async function select(item: Item) { setSelected(item); await loadContexts(item.id); }
  async function markKnown() {
    if (!selected) return;
    const response = await fetch(`/api/v1/me/items/${selected.id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ knownState: selected.knownState === "known" ? "unknown" : "known" }) });
    if (response.ok) { setSelected(await response.json()); await loadItems(); }
    else setMessage("Não foi possível alterar o item.");
  }
  async function correctMeaning(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!selected) return;
    const form = new FormData(event.currentTarget);
    const response = await fetch(`/api/v1/me/items/${selected.id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ meaning: form.get("correctedMeaning") }) });
    if (response.ok) { setSelected(await response.json()); setMessage("Significado corrigido"); await loadItems(); }
    else setMessage("Não foi possível corrigir o item.");
  }
  async function remove() {
    if (!selected) return;
    const response = await fetch(`/api/v1/me/items/${selected.id}`, { method: "DELETE" });
    if (response.ok) { setSelected(null); setContexts([]); setMessage("Item excluído"); await loadItems(); }
    else setMessage(response.status === 503 ? "Exclusão indisponível neste ambiente. O item continua salvo." : "Não foi possível excluir o item.");
  }
  async function addContext(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!selected) return;
    const form = new FormData(event.currentTarget);
    const response = await fetch(`/api/v1/me/items/${selected.id}/contexts`, { method: "POST", headers: { "content-type": "application/json", "Idempotency-Key": crypto.randomUUID() }, body: JSON.stringify({ ...(form.get("materialId") ? { learnerMaterialId: form.get("materialId") } : {}), ...(form.get("excerpt") ? { excerpt: form.get("excerpt") } : {}) }) });
    if (response.ok) { await loadContexts(selected.id); const updated = await fetch(`/api/v1/me/items?expression=${encodeURIComponent(selected.expression)}`); if (updated.ok) setSelected((await updated.json() as Page<Item>).items[0] ?? selected); setMessage("Contexto adicionado"); }
    else setMessage("Não foi possível adicionar o contexto.");
  }
  async function createList(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const formElement = event.currentTarget; const form = new FormData(formElement);
    const response = await fetch("/api/v1/me/item-lists", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: form.get("name") }) });
    if (response.ok) { formElement.reset(); await loadLists(); } else setMessage("Não foi possível criar a lista.");
  }
  async function addToList(listId: string) {
    if (!selected) return;
    const response = await fetch(`/api/v1/me/item-lists/${listId}/items`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ itemId: selected.id }) });
    if (response.ok) { setMessage("Item incluído na lista"); await loadLists(); } else setMessage("Não foi possível incluir o item.");
  }
  return <main><h1>Palavras e chunks</h1><p className="muted">Salve uma expressão com significado. Ao encontrá-la de novo, acrescente outro contexto ao mesmo item.</p>
    <section className="card"><h2>Salvar item</h2><form onSubmit={save}><label htmlFor="kind">Tipo</label><select id="kind" value={kind} onChange={(event) => setKind(event.target.value as "word" | "chunk")}><option value="word">Palavra</option><option value="chunk">Chunk</option></select><label htmlFor="expression">Expressão</label><input id="expression" value={expression} onChange={(event) => setExpression(event.target.value)} required maxLength={200}/><label htmlFor="meaning">Significado</label><input id="meaning" value={meaning} onChange={(event) => setMeaning(event.target.value)} required maxLength={500}/><label htmlFor="source">Material de origem</label><select id="source" value={sourceId} onChange={(event) => setSourceId(event.target.value)}><option value="">Sem material</option>{materials.map((item) => <option key={item.id} value={item.id}>{item.externalTitle ?? "Material curado"}</option>)}</select><label htmlFor="excerpt">Trecho de contexto</label><input id="excerpt" value={excerpt} onChange={(event) => setExcerpt(event.target.value)} maxLength={300}/><div className="actions"><button disabled={busy}>Salvar item</button></div></form></section>
    <section className="card"><h2>Meus itens</h2><label htmlFor="item-search">Busca exata</label><input id="item-search" value={search} onChange={(event) => setSearch(event.target.value)}/><button onClick={() => void loadItems(undefined, search)}>Buscar</button>{items.length === 0 ? <p className="muted">Nenhum item salvo.</p> : <ul>{items.map((item) => <li key={item.id}><button className="button secondary" onClick={() => void select(item)}>{item.expression}</button> · {item.meaning} · {item.contextCount} {item.contextCount === 1 ? "contexto" : "contextos"}</li>)}</ul>}{itemCursor && <button onClick={() => void loadItems(itemCursor, search)}>Mais itens</button>}</section>
    {selected && <section className="card"><h2>{selected.expression}</h2><p>{selected.meaning}</p><p>{selected.contextCount} {selected.contextCount === 1 ? "contexto" : "contextos"}</p><p>{selected.knownState === "known" ? "Conhecido" : "Ainda não conhecido"}</p><div className="actions"><button onClick={() => void loadContexts(selected.id)}>Ver contextos</button><button onClick={() => void markKnown()}>{selected.knownState === "known" ? "Marcar desconhecido" : "Marcar conhecido"}</button><button onClick={() => void remove()}>Excluir item</button></div><ul>{contexts.map((entry) => <li key={entry.id}>{entry.excerpt ?? "Contexto sem trecho"}{entry.location ? ` · ${entry.location}` : ""}</li>)}</ul>{contextCursor && <button onClick={() => void loadContexts(selected.id, contextCursor)}>Mais contextos</button>}<form onSubmit={addContext}><h3>Adicionar contexto</h3><label htmlFor="context-material">Material</label><select id="context-material" name="materialId"><option value="">Sem material</option>{materials.map((item) => <option key={item.id} value={item.id}>{item.externalTitle ?? "Material curado"}</option>)}</select><label htmlFor="context-excerpt">Novo trecho</label><input id="context-excerpt" name="excerpt" maxLength={300}/><button>Adicionar contexto</button></form><form onSubmit={correctMeaning}><label htmlFor="corrected-meaning">Corrigir significado</label><input id="corrected-meaning" name="correctedMeaning" defaultValue={selected.meaning} required/><button>Salvar correção</button></form><h3>Listas</h3>{lists.map((list) => <p key={list.id}>{list.name} <button onClick={() => void addToList(list.id)}>Incluir nesta lista</button></p>)}</section>}
    <section className="card"><h2>Minhas listas</h2><form onSubmit={createList}><label htmlFor="list-name">Nome da lista</label><input id="list-name" name="name" required maxLength={80}/><button>Criar lista</button></form>{lists.length === 0 ? <p className="muted">Nenhuma lista criada.</p> : <ul>{lists.map((list) => <li key={list.id}>{list.name} · {list.itemIds.length} itens</li>)}</ul>}</section>
    <section className="card"><h2>Léxico curado</h2>{lexicon.length === 0 ? <p className="muted">Nenhuma entrada publicada ainda.</p> : <ul>{lexicon.map((entry) => <li key={entry.id}><button className="button secondary" onClick={() => { setKind(entry.kind); setExpression(entry.expression); setMeaning(entry.meaning); }}>{entry.expression}</button> · {entry.meaning} · {entry.level} · Fonte: {entry.sourceName}{entry.frequencyBand ? ` · ${entry.frequencyBand} (${entry.frequencySource})` : ""}{entry.communicativeFunction ? ` · ${entry.communicativeFunction}` : ""}{entry.example ? ` · ${entry.example}` : ""}</li>)}</ul>}</section>
    {message && <p role="status" className="status">{message}</p>}
  </main>;
}
