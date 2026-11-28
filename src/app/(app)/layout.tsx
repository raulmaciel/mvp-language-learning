import Link from "next/link";
import type { ReactNode } from "react";

export default function AppLayout({ children }: { children: ReactNode }) {
  return <div className="shell"><a className="skip-link" href="#main-content">Ir para o conteúdo</a><nav aria-label="Navegação principal"><Link href="/">Início</Link><Link href="/profile">Perfil</Link><Link href="/study">Estudar</Link><Link href="/content">Conteúdo</Link><Link href="/items">Itens</Link><Link href="/reviews">Revisões</Link><Link href="/practice/reading">Leitura</Link><Link href="/practice/listening">Escuta</Link><Link href="/practice/speaking">Fala</Link><Link href="/practice/writing">Escrita</Link><Link href="/progress">Progresso</Link><Link href="/settings/privacy">Privacidade</Link></nav><div id="main-content" tabIndex={-1}>{children}</div></div>;
}
