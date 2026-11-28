"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

type Item = { id: string; expression: string; meaning: string; kind: string };
type Card = { id: string; item: Item; dueAt: string };
type Event = { id: string; cardId: string; rating: string; reviewedAt: string; previousDueAt: string; nextDueAt: string; manual: boolean };
type Page<T> = { items: T[]; nextCursor?: string };
const ratings = [{ code: "again", label: "Novamente" }, { code: "hard", label: "Difícil" }, { code: "good", label: "Bom" }, { code: "easy", label: "Fácil" }] as const;
const date = (value: string) => new Date(value).toLocaleString("pt-BR");

export default function ReviewsPage() {
  const [items, setItems] = useState<Item[]>([]);
  const [cards, setCards] = useState<Card[]>([]);
  const [events, setEvents] = useState<Event[]>([]);
  const [cursor, setCursor] = useState<string>();
  const [itemId, setItemId] = useState("");
  const [manual, setManual] = useState(false);
  const [revealed, setRevealed] = useState<string>();
  const [contexts, setContexts] = useState<Record<string, string[]>>({});
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const loadCards = useCallback(async () => {
    const response = await fetch(`/api/v1/me/reviews/due?manual=${manual}&limit=50`, { cache: "no-store" });
    if (response.ok) setCards(await response.json()); else setMessage("Não foi possível carregar os cartões.");
  }, [manual]);
  const loadHistory = useCallback(async (next?: string) => {
    const response = await fetch(`/api/v1/me/reviews/history?limit=20${next ? `&cursor=${encodeURIComponent(next)}` : ""}`, { cache: "no-store" });
    if (!response.ok) { setMessage("Não foi possível carregar o histórico."); return; }
    const page = await response.json() as Page<Event>;
    setEvents((current) => next ? [...current, ...page.items] : page.items);
    setCursor(page.nextCursor);
  }, []);
  useEffect(() => {
    async function load() {
      await Promise.all([loadCards(), loadHistory(), fetch("/api/v1/me/items?limit=50", { cache: "no-store" }).then(async (response) => { if (response.ok) setItems((await response.json() as Page<Item>).items); })]);
    }
    void load();
  }, [loadCards, loadHistory]);
  async function createCard() {
    if (!itemId) return;
    setBusy(true); setMessage("");
    const response = await fetch("/api/v1/me/reviews/cards", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ itemId }) });
    setMessage(response.ok ? "Cartão criado" : response.status === 409 ? "Este item já tem um cartão." : "Não foi possível criar o cartão.");
    if (response.ok) await loadCards();
    setBusy(false);
  }
  async function answer(cardId: string, rating: string) {
    setBusy(true); setMessage("");
    const response = await fetch(`/api/v1/me/reviews/${cardId}/answers`, { method: "POST", headers: { "content-type": "application/json", "Idempotency-Key": crypto.randomUUID() }, body: JSON.stringify({ rating, manual }) });
    if (response.ok) {
      const result = await response.json() as { nextDueAt: string };
      setMessage(`Resposta registrada. Próxima revisão: ${date(result.nextDueAt)}.`);
      setRevealed(undefined); await Promise.all([loadCards(), loadHistory()]);
    } else setMessage("Não foi possível registrar a resposta.");
    setBusy(false);
  }
  async function reveal(card: Card) {
    setRevealed(card.id);
    const response = await fetch(`/api/v1/me/items/${card.item.id}/contexts?limit=20`, { cache: "no-store" });
    if (response.ok) {
      const page = await response.json() as Page<{ excerpt?: string }>;
      setContexts((current) => ({ ...current, [card.id]: page.items.flatMap((entry) => entry.excerpt ? [entry.excerpt] : []) }));
    }
  }
  return <main><h1>Revisões</h1><p className="muted">Revise palavras e chunks salvos. A revisão manual mantém a data agendada.</p>
    <section className="card"><h2>Criar cartão</h2><label htmlFor="review-item">Item salvo</label><select id="review-item" value={itemId} onChange={(event) => setItemId(event.target.value)}><option value="">Selecione um item</option>{items.map((item) => <option key={item.id} value={item.id}>{item.expression}</option>)}</select><button disabled={busy || !itemId} onClick={() => void createCard()}>Criar cartão</button><p><Link href="/items">Salvar novo item</Link></p></section>
    <section className="card"><h2>Fila de revisão</h2><label><input type="checkbox" checked={manual} onChange={(event) => setManual(event.target.checked)}/> Revisão manual</label>{cards.length === 0 ? <p className="muted">Nenhuma revisão pendente. Você pode escolher revisão manual.</p> : cards.map((card) => <article className="card" key={card.id}><h3>{card.item.expression}</h3><p>{card.item.kind === "chunk" ? "Chunk" : "Palavra"} · Vencimento: {date(card.dueAt)}</p>{revealed === card.id ? <><p>Resposta: {card.item.meaning}</p>{contexts[card.id]?.map((excerpt, index) => <p key={index}>Contexto: {excerpt}</p>)}<div className="actions">{ratings.map((rating) => <button disabled={busy} key={rating.code} onClick={() => void answer(card.id, rating.code)}>{rating.label}</button>)}</div></> : <button onClick={() => void reveal(card)}>Mostrar resposta</button>}</article>)}</section>
    <section className="card"><h2>Histórico</h2>{events.length === 0 ? <p className="muted">Nenhuma revisão registrada.</p> : <ul>{events.map((event) => <li key={event.id}>{event.manual ? "Manual" : "Agendada"} · {event.rating} · {date(event.reviewedAt)} · Vencimento anterior: {date(event.previousDueAt)} · Próximo vencimento: {date(event.nextDueAt)}</li>)}</ul>}{cursor && <button onClick={() => void loadHistory(cursor)}>Mais histórico</button>}</section>
    {message && <p role="status" className="status">{message}</p>}
  </main>;
}
