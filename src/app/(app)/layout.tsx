import Link from "next/link";
import type { ReactNode } from "react";

export default function AppLayout({ children }: { children: ReactNode }) {
  return <div className="shell"><nav aria-label="Navegação principal"><Link href="/">Início</Link><Link href="/profile">Perfil</Link><Link href="/study">Estudar</Link></nav>{children}</div>;
}
