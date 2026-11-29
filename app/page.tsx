import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/Icon";
import { NavPublica, type LinkPublico } from "@/components/NavPublica";
import { FormularioContato } from "@/components/FormularioContato";
import { IrParaPainel } from "@/components/IrParaPainel";
import { RodapePublico } from "@/components/RodapePublico";

export const metadata: Metadata = {
  title: "BioFrequência — entradas atrasadas e saídas antecipadas, com a família por perto",
  description:
    "Registro de entradas atrasadas e saídas antecipadas, alertas, avisos às famílias por WhatsApp e e-mail, app de biometria para tablets, software desktop e relatórios para escolas.",
};

const SECOES: LinkPublico[] = [
  { href: "#recursos", rotulo: "Recursos" },
  { href: "#como-funciona", rotulo: "Como funciona" },
  { href: "#lgpd", rotulo: "Dados e LGPD" },
  { href: "/demo", rotulo: "Demonstração" },
  { href: "#contato", rotulo: "Contato" },
];

const RECURSOS: { icone: string; titulo: string; texto: string }[] = [
  {
    icone: "doorOpen",
    titulo: "Registro na portaria",
    texto:
      "Entradas atrasadas e saídas antecipadas em poucos toques, com o horário já preenchido. O sistema só aceita em dia de aula, dentro do horário da turma e um registro de cada tipo por dia.",
  },
  {
    icone: "alert",
    titulo: "Alertas",
    texto:
      "Quando os atrasos ou as saídas viram rotina, o aluno aparece em Alertas, com a porcentagem dos dias de aula. Os limites e a tolerância são escolhidos pela gestão de cada escola.",
  },
  {
    icone: "send",
    titulo: "Avisos às famílias",
    texto:
      "Mensagens por WhatsApp ou e-mail, pelo canal preferido de cada responsável, com o WhatsApp e o e-mail da própria escola. Quando o envio automático não está configurado, a mensagem fica pronta para mandar com um clique.",
  },
  {
    icone: "smartphone",
    titulo: "App de biometria para tablets",
    texto:
      "No tablet da entrada, o app reconhece o rosto do aluno e registra a presença sozinho - e a chegada depois do horário já vira entrada atrasada.",
  },
  {
    icone: "desktop",
    titulo: "Software desktop",
    texto: "Para o computador da coordenação (Windows): as mesmas telas do painel web, com a mesma conta.",
  },
  {
    icone: "fileText",
    titulo: "Relatórios",
    texto: "Planilhas (CSV) e XML dos registros, da situação de cada aluno, dos alertas, das turmas e dos acompanhamentos.",
  },
  {
    icone: "calendar",
    titulo: "Ano letivo do começo ao fim",
    texto:
      "Calendário com feriados, turmas com horário, importação por planilha e o encerramento do ano: quem passa de turma, quem conclui, quem fica, com o histórico de cada aluno guardado.",
  },
  {
    icone: "clipboardText",
    titulo: "Acompanhamento",
    texto: "Ligações, mensagens e reuniões com os responsáveis registradas em ordem, para ninguém da equipe repetir um contato ou esquecer um caso.",
  },
];

const PASSOS: { titulo: string; texto: string }[] = [
  { titulo: "O aluno chega", texto: "O tablet reconhece o rosto, ou a coordenação registra na portaria pelo site ou pelo desktop." },
  { titulo: "O sistema confere", texto: "Dia de aula, horário da turma e tolerância da escola: fora disso, nada é registrado." },
  { titulo: "Passou do limite?", texto: "Com muitas ocorrências nos últimos 30 dias, o aluno entra em Alertas." },
  { titulo: "A família é avisada", texto: "Pelo WhatsApp ou e-mail do responsável, sem repetir o aviso antes do intervalo que a escola escolhe." },
  { titulo: "A escola acompanha", texto: "Painel, histórico do aluno, contatos com a família e relatórios para as reuniões." },
];

const PUBLICOS: { icone: string; titulo: string; texto: string }[] = [
  {
    icone: "building",
    titulo: "Gestão da escola",
    texto: "Define horários, calendário, tolerância e limites, aprova quem entra na equipe e acompanha a escola pelo painel.",
  },
  {
    icone: "users",
    titulo: "Coordenação",
    texto: "Registra na portaria, cuida dos alunos e responsáveis, acompanha os alertas e conversa com as famílias.",
  },
  {
    icone: "addressBook",
    titulo: "Famílias",
    texto: "Ficam sabendo na hora, pelo canal que preferem, sem precisar instalar nada.",
  },
];

const CUIDADOS: string[] = [
  "As faltas não são registradas aqui: a frequência oficial continua na Sala do Futuro.",
  "No app de biometria, as fotos não saem do aparelho: o sistema guarda só um código numérico do rosto, cifrado.",
  "A biometria só é cadastrada com o consentimento do responsável, e a escola pode apagá-la ou revogar o consentimento a qualquer momento.",
  "Cada escola vê apenas os próprios alunos. Para entrar, a pessoa confirma o e-mail e é aprovada pela gestão da escola.",
  "Sessões vencem sozinhas e cada aparelho conectado pode ser desconectado em Minha conta.",
  "A demonstração usa só dados fictícios, e o formulário de contato guarda um código do endereço de internet, nunca o endereço em si.",
];

export default function InicioPage() {
  return (
    <>
      <IrParaPainel />
      <a href="#conteudo" className="pular-conteudo">
        Pular para o conteúdo
      </a>
      <NavPublica links={SECOES} />

      <main id="conteudo" className="inicio" tabIndex={-1}>
        <section className="inicio-hero" aria-labelledby="inicio-titulo">
          <div className="inicio-largura inicio-hero-grade">
            <div>
              <p className="inicio-sobretitulo">Para escolas</p>
              <h1 id="inicio-titulo">Entradas atrasadas e saídas antecipadas sob controle, com a família por perto.</h1>
              <p className="inicio-lead">
                O BioFrequência registra quem chegou depois do horário ou saiu mais cedo, avisa quando isso vira rotina e manda a
                mensagem para o responsável por WhatsApp ou e-mail. Painel web, app de biometria para tablets e software desktop.
              </p>
              <div className="inicio-acoes">
                <Link href="/demo" className="btn btn-primary">
                  <Icon name="activity" /> Experimentar a demonstração
                </Link>
                <a href="#contato" className="btn">
                  <Icon name="mail" /> Falar com a equipe
                </a>
              </div>
              <p className="inicio-entrar">
                Sua escola já usa? <Link href="/login">Entrar no painel</Link>
              </p>
            </div>

            {/* Ilustração com dados fictícios: o que a coordenação vê e o que a família recebe. */}
            <figure className="inicio-amostra" aria-label="Exemplo com dados fictícios">
              <div className="amostra-cartao">
                <div className="amostra-topo">
                  <span className="badge badge--media">Alerta · média</span>
                  <span className="panel-meta">6º ano A</span>
                </div>
                <p className="amostra-nome">Bruno Fictício</p>
                <p className="panel-meta">5 entradas atrasadas em 22 dias de aula (23%)</p>
                <div className="amostra-barra" aria-hidden="true">
                  <span style={{ width: "23%" }} />
                  <i style={{ left: "20%" }} />
                </div>
                <p className="amostra-legenda">Limite da escola: 20%</p>
              </div>
              <div className="amostra-mensagem">
                <span className="amostra-canal">
                  <Icon name="smartphone" /> WhatsApp para o responsável
                </span>
                <p>
                  Olá, Paulo. Bruno Fictício teve 5 entradas atrasadas nos últimos 30 dias, acima do limite combinado pela Escola
                  Estadual Exemplo. A coordenação gostaria de conversar com a família.
                </p>
              </div>
              <figcaption className="panel-meta">Exemplo com dados fictícios.</figcaption>
            </figure>
          </div>
        </section>

        <section id="recursos" className="inicio-secao" aria-labelledby="recursos-titulo">
          <div className="inicio-largura">
            <h2 id="recursos-titulo">O que o BioFrequência faz</h2>
            <p className="inicio-secao-desc">Tudo o que a escola precisa para cuidar da pontualidade, do portão ao relatório.</p>
            <ul className="inicio-recursos">
              {RECURSOS.map((recurso) => (
                <li key={recurso.titulo} className="inicio-recurso">
                  <Icon name={recurso.icone} />
                  <h3>{recurso.titulo}</h3>
                  <p>{recurso.texto}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="como-funciona" className="inicio-secao inicio-secao--alt" aria-labelledby="como-titulo">
          <div className="inicio-largura">
            <h2 id="como-titulo">Como funciona</h2>
            <ol className="inicio-passos">
              {PASSOS.map((passo, i) => (
                <li key={passo.titulo}>
                  <span className="guia-passo" aria-hidden="true">
                    {i + 1}
                  </span>
                  <div>
                    <h3>{passo.titulo}</h3>
                    <p>{passo.texto}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="para-quem" className="inicio-secao" aria-labelledby="para-quem-titulo">
          <div className="inicio-largura">
            <h2 id="para-quem-titulo">Para quem é</h2>
            <p className="inicio-secao-desc">
              Feito para escolas estaduais de São Paulo - o cadastro já traz o catálogo de escolas da Secretaria da Educação - e
              aberto a outras escolas.
            </p>
            <ul className="inicio-publicos">
              {PUBLICOS.map((publico) => (
                <li key={publico.titulo} className="inicio-recurso">
                  <Icon name={publico.icone} />
                  <h3>{publico.titulo}</h3>
                  <p>{publico.texto}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="lgpd" className="inicio-secao inicio-secao--alt" aria-labelledby="lgpd-titulo">
          <div className="inicio-largura inicio-lgpd">
            <div>
              <Icon name="shield" />
              <h2 id="lgpd-titulo">Cuidado com os dados (LGPD)</h2>
              <p className="inicio-secao-desc">Dados de alunos e famílias são tratados com o mínimo necessário e só pela própria escola.</p>
            </div>
            <ul className="inicio-cuidados">
              {CUIDADOS.map((cuidado) => (
                <li key={cuidado}>
                  <Icon name="check" />
                  <span>{cuidado}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="inicio-secao" aria-labelledby="experimente-titulo">
          <div className="inicio-largura inicio-chamadas">
            <div className="inicio-chamada">
              <h2 id="experimente-titulo">Experimente sem cadastro</h2>
              <p>
                Uma escola fictícia para você registrar uma entrada atrasada, ver o alerta acontecer e ler a mensagem que a família
                receberia. Nada é salvo nem enviado.
              </p>
              <Link href="/demo" className="btn btn-primary">
                Abrir a demonstração <Icon name="arrowRight" />
              </Link>
            </div>
            <div className="inicio-chamada">
              <h2>App e software desktop</h2>
              <p>O app de biometria para os tablets da escola (Android) e o software para o computador da coordenação (Windows).</p>
              <Link href="/downloads" className="btn">
                <Icon name="download" /> Ver os downloads
              </Link>
            </div>
          </div>
        </section>

        <section id="contato" className="inicio-secao inicio-secao--alt" aria-labelledby="contato-titulo">
          <div className="inicio-largura inicio-contato">
            <div>
              <h2 id="contato-titulo">Fale com a equipe</h2>
              <p className="inicio-secao-desc">
                Quer levar o BioFrequência para a sua escola ou tirar uma dúvida? Mande uma mensagem: a equipe responde pelo e-mail
                informado.
              </p>
              <p className="panel-meta">
                Já usa o sistema e precisa de ajuda? Entre no painel e abra um chamado em <b>Suporte</b>.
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
