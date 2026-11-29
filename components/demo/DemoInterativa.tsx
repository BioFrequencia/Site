"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon } from "@/components/Icon";
import { Logo } from "@/components/Logo";
import { Carregando } from "@/components/Carregando";
import { classeBadgePrioridade, classeBadgeStatus, formatarData, formatarPercentual, plural, rotuloPrioridade } from "@/lib/format";
import {
  ESCOLA_DEMO,
  REGRAS_DEMO,
  alertasDaDemo,
  alunoPertoDoLimite,
  alunosDaTurma,
  avisosDoAluno,
  estadoInicialDemo,
  indicadoresDoAluno,
  registrosDoAluno,
  resumoDaDemo,
  turmaDoAluno,
  type AvisoDemo,
  type EstadoDemo,
  type Situacao,
  type TipoRegistroDemo,
} from "@/lib/demo";
import { ModalRegistroDemo } from "./ModalRegistroDemo";
import { MensagemAviso, NOME_TIPO } from "./MensagemAviso";

type Tela = "painel" | "turmas" | "alertas" | "avisos";

const TELAS: { id: Tela; rotulo: string; icone: string }[] = [
  { id: "painel", rotulo: "Painel", icone: "home" },
  { id: "turmas", rotulo: "Turmas e alunos", icone: "student" },
  { id: "alertas", rotulo: "Alertas", icone: "alert" },
  { id: "avisos", rotulo: "Avisos às famílias", icone: "bell" },
];

/**
 * A demonstração pública: uma escola fictícia que só existe na memória
 * desta aba (lib/demo.ts). Nenhuma chamada à API; recarregar recomeça.
 */
export function DemoInterativa() {
  // Criado no navegador, não no build: a escola fictícia acompanha o dia de hoje.
  const [estado, setEstado] = useState<EstadoDemo | null>(null);
  const [tela, setTela] = useState<Tela>("painel");
  const [idAluno, setIdAluno] = useState<number | null>(null);
  const [idTurma, setIdTurma] = useState(1);
  const [registro, setRegistro] = useState<{ idAluno: number | null; tipo: TipoRegistroDemo } | null>(null);

  useEffect(() => {
    setEstado(estadoInicialDemo());
  }, []);

  function abrirTela(nova: Tela) {
    setTela(nova);
    setIdAluno(null);
  }

  function abrirAluno(id: number) {
    setIdAluno(id);
    window.scrollTo({ top: 0 });
  }

  function recomecar() {
    setEstado(estadoInicialDemo());
    setIdAluno(null);
    setTela("painel");
  }

  return (
    <div className="demo">
      <header className="demo-topo">
        <div className="inicio-largura demo-topo-grade">
          <Link href="/" className="marca-publica">
            <Logo tamanho={28} />
            BioFrequência
          </Link>
          <span className="demo-selo">Demonstração</span>
          <div className="demo-topo-acoes">
            <button type="button" className="btn btn-sm" onClick={recomecar} disabled={!estado}>
              <Icon name="refresh" /> Recomeçar
            </button>
            <Link href="/contato" className="btn btn-sm btn-primary">
              Falar com a equipe
            </Link>
          </div>
        </div>
      </header>
      <div className="demo-faixa" role="note">
        <div className="inicio-largura">
          <Icon name="info" />
          <span>
            <b>Demonstração com dados fictícios - nada é salvo.</b> Escola, alunos e responsáveis são inventados, nenhuma mensagem é
            enviada e recarregar a página volta ao começo.
          </span>
        </div>
      </div>

      <main className="inicio-largura demo-corpo" id="conteudo">
        {!estado ? (
          <Carregando texto="Montando a escola fictícia…" />
        ) : (
          <>
            <div className="demo-cabecalho">
              <h1>{ESCOLA_DEMO}</h1>
              <p className="panel-meta">
                Hoje na demonstração: {formatarData(estado.hoje)} · {plural(estado.alunos.length, "aluno", "alunos")} em{" "}
                {plural(estado.turmas.length, "turma", "turmas")}
              </p>
            </div>
            <div className="abas-conta" role="tablist" aria-label="Telas da demonstração">
              {TELAS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  id={`demo-aba-${item.id}`}
                  aria-selected={tela === item.id}
                  aria-controls="demo-tela"
                  className={`filter-pill${tela === item.id ? " active" : ""}`}
                  onClick={() => abrirTela(item.id)}
                >
                  <Icon name={item.icone} />
                  {item.rotulo}
                </button>
              ))}
            </div>
            <section id="demo-tela" role="tabpanel" aria-labelledby={`demo-aba-${tela}`} className="entrada-em-cascata" key={`${tela}-${idAluno}`}>
              {idAluno !== null ? (
                <FichaDoAluno
                  estado={estado}
                  idAluno={idAluno}
                  onVoltar={() => setIdAluno(null)}
                  onRegistrar={(tipo) => setRegistro({ idAluno, tipo })}
                />
              ) : tela === "painel" ? (
                <Painel estado={estado} onAbrirAluno={abrirAluno} onRegistrar={(id) => setRegistro({ idAluno: id, tipo: "atraso" })} />
              ) : tela === "turmas" ? (
                <Turmas estado={estado} idTurma={idTurma} onTurma={setIdTurma} onAbrirAluno={abrirAluno} />
              ) : tela === "alertas" ? (
                <Alertas estado={estado} onAbrirAluno={abrirAluno} />
              ) : (
                <Avisos estado={estado} avisos={[...estado.avisos].sort((a, b) => b.id - a.id)} />
              )}
            </section>
          </>
        )}
      </main>

      {estado && (
        <ModalRegistroDemo
          key={registro ? `${registro.idAluno}-${registro.tipo}` : "fechado"}
          estado={estado}
          pedido={registro}
          onFechar={() => setRegistro(null)}
          onRegistrado={setEstado}
        />
      )}
    </div>
  );
}

function Painel({
  estado,
  onAbrirAluno,
  onRegistrar,
}: {
  estado: EstadoDemo;
  onAbrirAluno: (id: number) => void;
  onRegistrar: (idAluno: number | null) => void;
}) {
  const resumo = resumoDaDemo(estado);
  const alertas = alertasDaDemo(estado).slice(0, 5);
  const sugestao = alunoPertoDoLimite(estado);
  const cartoes = [
    { rotulo: "Pontualidade", valor: formatarPercentual(resumo.pontualidade), detalhe: `últimos ${REGRAS_DEMO.janelaDias} dias` },
    { rotulo: "Entradas atrasadas", valor: resumo.atrasos.toLocaleString("pt-BR"), detalhe: `em ${resumo.diasLetivos} dias de aula` },
    { rotulo: "Saídas antecipadas", valor: resumo.saidas.toLocaleString("pt-BR"), detalhe: `em ${resumo.diasLetivos} dias de aula` },
    { rotulo: "Alunos em alerta", valor: resumo.alertas.toLocaleString("pt-BR"), detalhe: `de ${resumo.alunos}` },
    { rotulo: "Avisos às famílias", valor: resumo.avisos.toLocaleString("pt-BR"), detalhe: "simulados, nenhum enviado" },
    { rotulo: "Registros hoje", valor: resumo.registrosHoje.toLocaleString("pt-BR"), detalhe: "feitos por você" },
  ];

  return (
    <>
      <div className="demo-dica">
        <Icon name="activity" />
        <div>
          <b>Experimente registrar uma entrada atrasada.</b>{" "}
          {sugestao ? (
            <>
              {sugestao.nome} ({turmaDoAluno(estado, sugestao).nome}) está a um registro do limite: registre para ver o alerta e a
              mensagem que a família receberia.
            </>
          ) : (
            "Escolha qualquer aluno e veja o que o sistema faz."
          )}
        </div>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => onRegistrar(sugestao?.id ?? null)}>
          <Icon name="plus" /> Registrar entrada atrasada
        </button>
      </div>
      <div className="cards-resumo cards-resumo--grade demo-cartoes">
        {cartoes.map((cartao) => (
          <div key={cartao.rotulo} className="card-resumo">
            <span className="card-resumo-rotulo">{cartao.rotulo}</span>
            <span className="card-resumo-valor">{cartao.valor}</span>
            <span className="panel-meta">{cartao.detalhe}</span>
          </div>
        ))}
      </div>
      <div className="panel">
        <div className="panel-head">
          <h2>Quem precisa de atenção</h2>
          <span className="panel-meta">Os alertas de maior prioridade</span>
        </div>
        <ListaAlertas alertas={alertas} onAbrirAluno={onAbrirAluno} />
      </div>
    </>
  );
}

function ListaAlertas({ alertas, onAbrirAluno }: { alertas: ReturnType<typeof alertasDaDemo>; onAbrirAluno: (id: number) => void }) {
  if (alertas.length === 0) {
    return (
      <div className="empty-state">
        <Icon name="check" />
        <p>Nenhum aluno perto do limite.</p>
      </div>
    );
  }
  return (
    <ul className="demo-alertas">
      {alertas.map((alerta) => (
        <li key={`${alerta.aluno.id}-${alerta.tipo}`}>
          <button type="button" className="demo-alerta" onClick={() => onAbrirAluno(alerta.aluno.id)}>
            <span className={classeBadgePrioridade(alerta.situacao.prioridade!)}>{rotuloPrioridade(alerta.situacao.prioridade!)}</span>
            <span className="demo-alerta-texto">
              <b>{alerta.aluno.nome}</b>
              <span className="panel-meta">
                {alerta.turma.nome} · {NOME_TIPO[alerta.tipo]}: {alerta.situacao.ocorrencias} ({formatarPercentual(alerta.situacao.taxa)} dos dias de aula)
              </span>
            </span>
            <Icon name="chevronRight" />
          </button>
        </li>
      ))}
    </ul>
  );
}

function Turmas({
  estado,
  idTurma,
  onTurma,
  onAbrirAluno,
}: {
  estado: EstadoDemo;
  idTurma: number;
  onTurma: (id: number) => void;
  onAbrirAluno: (id: number) => void;
}) {
  const turma = estado.turmas.find((t) => t.id === idTurma) ?? estado.turmas[0];
  return (
    <div className="panel panel-tabela">
      <div className="panel-head">
        <div className="pill-group" role="group" aria-label="Turma">
          {estado.turmas.map((t) => (
            <button key={t.id} type="button" aria-pressed={t.id === turma.id} className={`filter-pill${t.id === turma.id ? " active" : ""}`} onClick={() => onTurma(t.id)}>
              {t.nome}
            </button>
          ))}
        </div>
        <span className="panel-meta">
          {turma.periodo} · das {turma.inicio} às {turma.fim} · tolerância de {REGRAS_DEMO.toleranciaMinutos} min
        </span>
      </div>
      <div className="tabela-rolavel">
        <table className="data-table tabela-cartoes">
          <caption className="sr-only">Alunos da turma {turma.nome}</caption>
          <thead>
            <tr>
              <th>Aluno</th>
              <th className="num">Entradas atrasadas</th>
              <th className="num">Saídas antecipadas</th>
              <th>Situação</th>
            </tr>
          </thead>
          <tbody>
            {alunosDaTurma(estado, turma.id).map((aluno) => {
              const indicadores = indicadoresDoAluno(estado, aluno.id);
              return (
                <tr key={aluno.id}>
                  <td className="celula-titulo">
                    <button type="button" className="btn-link" onClick={() => onAbrirAluno(aluno.id)}>
                      {aluno.nome}
                    </button>
                  </td>
                  <td data-label="Entradas atrasadas" className="num">
                    {indicadores.atrasos.ocorrencias} <span className="panel-meta">({formatarPercentual(indicadores.atrasos.taxa)})</span>
                  </td>
                  <td data-label="Saídas antecipadas" className="num">
                    {indicadores.saidas.ocorrencias} <span className="panel-meta">({formatarPercentual(indicadores.saidas.taxa)})</span>
                  </td>
                  <td data-label="Situação">
                    <span className={classeBadgeStatus(indicadores.status)}>{indicadores.status}</span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Alertas({ estado, onAbrirAluno }: { estado: EstadoDemo; onAbrirAluno: (id: number) => void }) {
  return (
    <div className="panel">
      <div className="panel-head">
        <h2>Alertas</h2>
        <p className="panel-desc">
          Limite da escola: {REGRAS_DEMO.limitePercentual}% dos dias de aula em {REGRAS_DEMO.janelaDias} dias, com pelo menos{" "}
          {REGRAS_DEMO.minimoOcorrencias} ocorrências. Baixa: metade do limite. Média: o limite - a família é avisada. Alta: o dobro.
        </p>
      </div>
      <ListaAlertas alertas={alertasDaDemo(estado)} onAbrirAluno={onAbrirAluno} />
    </div>
  );
}

function Avisos({ estado, avisos }: { estado: EstadoDemo; avisos: AvisoDemo[] }) {
  return (
    <div className="panel">
      <div className="panel-head">
        <h2>Avisos às famílias</h2>
        <p className="panel-desc">
          No sistema de verdade, saem pelo WhatsApp ou e-mail da escola, no canal preferido de cada responsável. Aqui, nada é enviado.
        </p>
      </div>
      {avisos.length === 0 ? (
        <div className="empty-state">
          <Icon name="inbox" />
          <p>Nenhum aviso ainda.</p>
        </div>
      ) : (
        <ul className="demo-avisos">
          {avisos.map((aviso) => (
            <li key={aviso.id}>
              <MensagemAviso aviso={aviso} aluno={estado.alunos.find((a) => a.id === aviso.idAluno)} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function CartaoSituacao({ titulo, situacao, diasLetivos }: { titulo: string; situacao: Situacao; diasLetivos: number }) {
  return (
    <div className="card-resumo">
      <span className="card-resumo-rotulo">{titulo}</span>
      <span className="card-resumo-valor">
        {situacao.ocorrencias} <small>em {diasLetivos} dias de aula</small>
      </span>
      <span>
        <span className={classeBadgeStatus(situacao.status)}>{situacao.status}</span>{" "}
        <span className="panel-meta">{formatarPercentual(situacao.taxa)}</span>
      </span>
    </div>
  );
}

function FichaDoAluno({
  estado,
  idAluno,
  onVoltar,
  onRegistrar,
}: {
  estado: EstadoDemo;
  idAluno: number;
  onVoltar: () => void;
  onRegistrar: (tipo: TipoRegistroDemo) => void;
}) {
  const aluno = estado.alunos.find((a) => a.id === idAluno);
  if (!aluno) return null;
  const turma = turmaDoAluno(estado, aluno);
  const indicadores = indicadoresDoAluno(estado, aluno.id);
  const registros = registrosDoAluno(estado, aluno.id);
  const avisos = avisosDoAluno(estado, aluno.id);

  return (
    <>
      <button type="button" className="btn btn-sm demo-voltar" onClick={onVoltar}>
        <Icon name="chevronLeft" /> Voltar
      </button>
      <div className="demo-ficha-topo">
        <div>
          <h2>{aluno.nome}</h2>
          <p className="panel-meta">
            {turma.nome} · {turma.periodo} ({turma.inicio} às {turma.fim})
          </p>
        </div>
        <div className="acoes-linha">
          <button type="button" className="btn btn-primary btn-sm" onClick={() => onRegistrar("atraso")}>
            <Icon name="plus" /> Entrada atrasada
          </button>
          <button type="button" className="btn btn-sm" onClick={() => onRegistrar("saida")}>
            <Icon name="plus" /> Saída antecipada
          </button>
        </div>
      </div>
      <div className="cards-resumo">
        <CartaoSituacao titulo={`Entradas atrasadas (${REGRAS_DEMO.janelaDias} dias)`} situacao={indicadores.atrasos} diasLetivos={indicadores.diasLetivos} />
        <CartaoSituacao titulo={`Saídas antecipadas (${REGRAS_DEMO.janelaDias} dias)`} situacao={indicadores.saidas} diasLetivos={indicadores.diasLetivos} />
      </div>
      <div className="grid-2">
        <div className="panel panel-tabela">
          <div className="panel-head">
            <h2>Entradas e saídas</h2>
            <span className="panel-meta">{plural(registros.length, "registro", "registros")}</span>
          </div>
          {registros.length === 0 ? (
            <div className="empty-state">
              <Icon name="check" />
              <p>Nenhum registro nos últimos {REGRAS_DEMO.janelaDias} dias.</p>
            </div>
          ) : (
            <div className="tabela-rolavel">
              <table className="data-table tabela-cartoes">
                <caption className="sr-only">Entradas atrasadas e saídas antecipadas de {aluno.nome}</caption>
                <thead>
                  <tr>
                    <th>Data</th>
                    <th>Tipo</th>
                    <th>Horário</th>
                    <th>Motivo</th>
                  </tr>
                </thead>
                <tbody>
                  {registros.map((r) => (
                    <tr key={r.id}>
                      <td className="celula-titulo">
                        {formatarData(r.data)}
                        {r.data === estado.hoje && <span className="badge badge--media demo-hoje">hoje</span>}
                      </td>
                      <td data-label="Tipo">
                        <span className={r.tipo === "atraso" ? "badge badge--atraso" : "badge badge--saida"}>{NOME_TIPO[r.tipo]}</span>
                      </td>
                      <td data-label="Horário" className="tabular">
                        {r.hora}
                      </td>
                      <td data-label="Motivo">{r.motivo ?? <span className="panel-meta">-</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
        <div className="demo-ficha-lado">
          <div className="panel">
            <div className="panel-head">
              <h2>Responsável</h2>
            </div>
            <dl className="lista-dados">
              <div>
                <dt>Nome</dt>
                <dd>
                  {aluno.responsavel.nome} ({aluno.responsavel.parentesco})
                </dd>
              </div>
              <div>
                <dt>Avisar por</dt>
                <dd>
                  {aluno.responsavel.canal === "whatsapp" ? "WhatsApp" : "E-mail"} · {aluno.responsavel.contato}
                </dd>
              </div>
            </dl>
          </div>
          <div className="panel">
            <div className="panel-head">
              <h2>Avisos à família</h2>
            </div>
            {avisos.length === 0 ? (
              <p className="panel-meta">Nenhum aviso ainda.</p>
            ) : (
              <ul className="demo-avisos">
                {avisos.map((aviso) => (
                  <li key={aviso.id}>
                    <MensagemAviso aviso={aviso} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
