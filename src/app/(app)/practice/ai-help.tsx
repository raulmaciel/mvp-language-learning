"use client";
import { useCallback, useEffect, useState } from "react";

type Quota = { dailyLimit: number; usedToday: number; remainingToday: number; nextResetAt: string; availability: "available" | "individual_limit" | "global_budget" | "unavailable" };
type Explanation = { explanation: string; uncertain: boolean; uncertaintyNote?: string | null };
type Feedback = { suggestions: Array<{ excerpt: string; suggestion: string; reason: string }>; uncertain: boolean };
const labels = { available: "Ajuda disponível", individual_limit: "Cota diária esgotada", global_budget: "Orçamento mensal esgotado", unavailable: "Ajuda indisponível neste ambiente" };

export default function AIHelp({ writingVersionId, onUseSuggestion }: { writingVersionId?: string; onUseSuggestion?: (suggestion: string) => void }) {
  const [quota, setQuota] = useState<Quota | null>(null);
  const [kind, setKind] = useState<"word" | "chunk" | "grammar">("word");
  const [text, setText] = useState("");
  const [context, setContext] = useState("");
  const [explanation, setExplanation] = useState<Explanation | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const loadQuota = useCallback(async () => { const response = await fetch("/api/v1/me/ai/quota", { cache: "no-store" }); if (response.ok) setQuota(await response.json()); }, []);
  useEffect(() => { async function initial() { await loadQuota(); } void initial(); }, [loadQuota]);
  async function requestHelp(path: string, body: object, type: "explanation" | "feedback") {
    setBusy(true); setMessage("");
    try {
      const response = await fetch(path, { method: "POST", headers: { "content-type": "application/json", "Idempotency-Key": crypto.randomUUID() }, body: JSON.stringify(body) });
      if (response.ok) {
        if (type === "explanation") setExplanation(await response.json()); else setFeedback(await response.json());
        await loadQuota();
      } else {
        const error = await response.json().catch(() => ({ code: "AI_UNAVAILABLE" })) as { code?: string };
        setMessage(error.code === "AI_INDIVIDUAL_LIMIT" ? "Sua cota diária acabou." : error.code === "AI_GLOBAL_BUDGET" ? "O orçamento mensal da IA acabou." : "Ajuda indisponível. Continue sua prática sem IA.");
        await loadQuota();
      }
    } catch { setMessage("Falha de rede. Continue sua prática sem IA."); }
    finally { setBusy(false); }
  }
  return <section className="card"><h2>Ajuda opcional da IA</h2><p className="muted">Ao pedir ajuda, a dúvida ou a versão selecionada do seu texto é enviada ao provedor de IA. Nenhuma resposta altera seu texto automaticamente. Confira as sugestões, pois podem conter erros.</p>
    {quota && <p>{labels[quota.availability]} · {quota.remainingToday} de {quota.dailyLimit} pedidos restantes hoje{quota.availability === "individual_limit" ? ` · Renova em ${new Date(quota.nextResetAt).toLocaleString("pt-BR")}` : ""}</p>}
    <label htmlFor="ai-kind">Tipo de dúvida</label><select id="ai-kind" value={kind} onChange={(event) => setKind(event.target.value as typeof kind)}><option value="word">Palavra</option><option value="chunk">Chunk</option><option value="grammar">Gramática</option></select>
    <label htmlFor="ai-text">Sua dúvida</label><input id="ai-text" value={text} onChange={(event) => setText(event.target.value)} maxLength={500}/>
    <label htmlFor="ai-context">Contexto opcional</label><input id="ai-context" value={context} onChange={(event) => setContext(event.target.value)} maxLength={1000}/>
    <button disabled={busy || !text.trim() || quota?.availability !== "available"} onClick={() => void requestHelp("/api/v1/me/ai/explanations", { kind, text, ...(context ? { context } : {}) }, "explanation")}>Pedir explicação</button>
    {explanation && <div><h3>Explicação</h3><p>{explanation.explanation}</p>{explanation.uncertain && <p>Há incerteza: {explanation.uncertaintyNote || "confira com outra fonte."}</p>}</div>}
    {writingVersionId && <div><button disabled={busy || quota?.availability !== "available"} onClick={() => void requestHelp("/api/v1/me/ai/writing-feedback", { writingVersionId }, "feedback")}>Pedir sugestões para esta versão</button>{feedback && <div><h3>Sugestões</h3>{feedback.uncertain && <p>Estas sugestões podem estar incompletas.</p>}{feedback.suggestions.map((entry, index) => <article className="card" key={index}><p>Trecho: {entry.excerpt}</p><p>Sugestão: {entry.suggestion}</p><p>Motivo: {entry.reason}</p>{onUseSuggestion && <button onClick={() => onUseSuggestion(entry.suggestion)}>Adicionar ao rascunho</button>}</article>)}</div>}</div>}
    {message && <p role="status" className="status">{message}</p>}
  </section>;
}
