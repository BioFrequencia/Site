"use client";

import Link from "next/link";
import { useAuth } from "@/lib/auth";
import { AlternarTema } from "./AlternarTema";
import { Logo } from "./Logo";

export interface LinkPublico {
  href: string;
  rotulo: string;
}

/**
 * Barra das páginas públicas (início, demonstração, contato, downloads). A
 * página de downloads é aberta também pelo menu do painel ("Baixar app e
 * desktop"): para quem já está logado ela mostrava "Entrar" e "Cadastrar
 * coordenação" - e "Entrar" levava ao login, que devolvia ao dashboard.
 * Agora mostra o caminho de volta ao painel. "links": as seções da página
 * (só em telas largas; no celular ficam os botões).
 */
export function NavPublica({ links = [] }: { links?: LinkPublico[] }) {
  const { autenticado, carregando } = useAuth();

  return (
    <nav className="top-public-nav" aria-label="Navegação principal">
      <Link href="/" className="marca-publica">
        <Logo tamanho={28} />
        BioFrequência
      </Link>
      {links.length > 0 && (
        <ul className="nav-publica-links">
          {links.map((link) => (
            <li key={link.href}>
              <Link href={link.href}>{link.rotulo}</Link>
            </li>
          ))}
        </ul>
      )}
      <div className="nav-publica-acoes">
        {carregando ? null : autenticado ? (
          <Link href="/dashboard" className="btn btn-primary btn-sm">
            Voltar ao painel
          </Link>
        ) : (
          <>
            <Link href="/login" className="btn btn-primary btn-sm">
              Entrar
            </Link>
            <Link href="/cadastro" className="btn btn-sm nav-publica-cadastro">
              Cadastrar coordenação
            </Link>
          </>
        )}
        <AlternarTema />
      </div>
    </nav>
  );
}
