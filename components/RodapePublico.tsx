import Link from "next/link";
import { Logo } from "./Logo";

/** Rodapé das páginas públicas (início, demonstração e contato). */
export function RodapePublico() {
  return (
    <footer className="rodape-publico">
      <div className="inicio-largura rodape-publico-grade">
        <span className="marca-publica">
          <Logo tamanho={24} />
          BioFrequência
        </span>
        <nav aria-label="Links do rodapé">
          <ul>
            <li>
              <Link href="/">Início</Link>
            </li>
            <li>
              <Link href="/demo">Demonstração</Link>
            </li>
            <li>
              <Link href="/downloads">Downloads</Link>
            </li>
            <li>
              <Link href="/contato">Contato</Link>
            </li>
            <li>
              <Link href="/login">Entrar</Link>
            </li>
            <li>
              <Link href="/termos-de-uso">Termos de Uso</Link>
            </li>
            <li>
              <Link href="/politica-de-privacidade">Privacidade</Link>
            </li>
          </ul>
        </nav>
      </div>
    </footer>
  );
}
