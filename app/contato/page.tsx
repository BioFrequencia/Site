import type { Metadata } from "next";
import Link from "next/link";
import { NavPublica } from "@/components/NavPublica";
import { FormularioContato } from "@/components/FormularioContato";
import { RodapePublico } from "@/components/RodapePublico";

export const metadata: Metadata = {
  title: "Contato — BioFrequência",
  description: "Fale com a equipe do BioFrequência: conheça o sistema para a sua escola ou tire uma dúvida.",
};

export default function ContatoPage() {
  return (
    <>
      <NavPublica />
      <main className="inicio">
        <section className="inicio-secao" aria-labelledby="contato-titulo">
          <div className="inicio-largura inicio-contato">
            <div>
              <h1 id="contato-titulo">Fale com a equipe</h1>
              <p className="inicio-secao-desc">
                Quer levar o BioFrequência para a sua escola ou tirar uma dúvida? Mande uma mensagem: a equipe responde pelo e-mail
                informado.
              </p>
              <p className="panel-meta">
                Antes, se quiser, <Link href="/demo">experimente a demonstração</Link> com uma escola fictícia. Já usa o sistema?
                Entre no painel e abra um chamado em <b>Suporte</b>.
              </p>
            </div>
            <div className="panel">
              <FormularioContato />
            </div>
          </div>
        </section>
      </main>
      <RodapePublico />
    </>
  );
}
