import Link from "next/link";

export default function Home() {
  return <main className="shell hero"><p className="eyebrow">Inglês no seu ritmo</p><h1>Encontre alguns minutos para aprender.</h1><p>Escolha o tempo disponível, receba uma atividade viável e continue de onde parou.</p><div className="actions"><Link className="button" href="/register">Criar conta</Link><Link className="button secondary" href="/login">Entrar</Link></div></main>;
}
