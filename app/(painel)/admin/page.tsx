"use client";

import { useCallback, useEffect, useState } from "react";
import { Api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Topbar } from "@/components/Topbar";
import { Paginacao } from "@/components/Paginacao";
import { Esqueleto } from "@/components/Esqueleto";
import { Icon } from "@/components/Icon";
import { Modal } from "@/components/Modal";
import { ModalAprovacao } from "@/components/ModalAprovacao";
import { useToast } from "@/components/Toast";
import { AbaAssinaturas } from "@/components/AdminAssinaturas";
import { formatarDataHora, formatarTelefone, plural } from "@/lib/format";
import {
  ROTULOS_CARGO,
  ROTULOS_CATEGORIA_CHAMADO,
  ROTULOS_PAPEL,
  ROTULOS_STATUS_CHAMADO,
  type AcaoEquipe,
  type ChamadoAdmin,
  type ContatoComercial,
  type ContaAdmin,
  type DiagnosticoEnvio,
  type EscolaAdmin,
  type EscolaCatalogo,
  type PapelConta,
  type ResumoSistema,
  type SituacaoConta,
  type StatusChamado,
} from "@/lib/types";

type Aba = "geral" | "contas" | "escolas" | "assinaturas" | "chamados" | "contatos";

const ABAS: { id: Aba; rotulo: string; icone: string }[] = [
  { id: "geral", rotulo: "Visão geral", icone: "home" },
  { id: "contas", rotulo: "Contas", icone: "users" },
  { id: "escolas", rotulo: "Escolas", icone: "building" },
  { id: "assinaturas", rotulo: "Assinaturas", icone: "shield" },
  { id: "chamados", rotulo: "Chamados de suporte", icone: "headset" },
  { id: "contatos", rotulo: "Contatos", icone: "mail" },
];

const ROTULOS_SITUACAO: Record<SituacaoConta, string> = {
  pendente: "Aguardando aprovação",
  ativo: "Ativa",
  recusado: "Recusada",
  desativado: "Desativada",
};

/** O que o aviso diz depois de cada ação (quem pediu o acesso recebe e-mail ao ser aprovado ou recusado). */
const MENSAGENS_ACAO: Partial<Record<AcaoEquipe | "confirmar_email", string>> = {
  aprovar: "Conta aprovada: a pessoa recebe um e-mail e já pode entrar.",
  recusar: "Pedido recusado: a pessoa recebe um e-mail avisando.",
  confirmar_email: "E-mail confirmado. Agora a conta pode ser aprovada.",
};

/**
 * Administração do sistema, para a equipe do BioFrequência (os e-mails de
 * ADMIN_EMAILS na API). Contas de todas as escolas, o catálogo e os
 * chamados de suporte. Para qualquer outra conta a API responde 404 e o
 * menu nem mostra esta tela.
 */
export default function AdminPage() {
  const { coordenacao } = useAuth();
  const [aba, setAba] = useState<Aba>("geral");
  // Contatos novos do formulário da página inicial (o número na aba).
  const [contatosNovos, setContatosNovos] = useState(0);

  // ?aba=contas abre direto na aba (o link do e-mail de pedido de acesso).
  useEffect(() => {
    const pedida = new URLSearchParams(window.location.search).get("aba");
    if (ABAS.some((item) => item.id === pedida)) setAba(pedida as Aba);
  }, []);

  const administrador = !!coordenacao?.administrador;
  useEffect(() => {
    if (!administrador) return;
    let ativo = true;
    Api.adminContatos(1, true, { segundoPlano: true }).then((resposta) => {
      if (ativo && resposta.sucesso && resposta.dados) setContatosNovos(resposta.dados.novos);
    });
    return () => {
      ativo = false;
    };
  }, [administrador]);

  function trocarAba(nova: Aba) {
    setAba(nova);
    window.history.replaceState(null, "", nova === "geral" ? "/admin" : `/admin?aba=${nova}`);
  }

  if (!coordenacao?.administrador) {
    return (
      <div className="empty-state">
        <Icon name="shield" />
        <p>Página não encontrada.</p>
      </div>
    );
  }

  return (
    <>
      <Topbar titulo="Administração" subtitulo="Equipe do sistema: contas, escolas, assinaturas, chamados de suporte e os contatos da página inicial." />
      <div className="abas-conta" role="tablist" aria-label="Seções da administração">
        {ABAS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={aba === item.id}
            className={`filter-pill${aba === item.id ? " active" : ""}`}
            onClick={() => trocarAba(item.id)}
          >
            <Icon name={item.icone} />
            {item.rotulo}
            {item.id === "contatos" && contatosNovos > 0 && (
              <span className="badge badge--atencao">
                {contatosNovos}
                <span className="sr-only"> {contatosNovos === 1 ? "novo" : "novos"}</span>
              </span>
            )}
          </button>
        ))}
      </div>
      <div className="entrada-em-cascata" key={aba}>
        {aba === "geral" && <AbaGeral irPara={trocarAba} />}
        {aba === "contas" && <AbaContas />}
        {aba === "escolas" && <AbaEscolas />}
        {aba === "assinaturas" && <AbaAssinaturas />}
        {aba === "chamados" && <AbaChamados />}
        {aba === "contatos" && <AbaContatos onNovos={setContatosNovos} />}
      </div>
    </>
  );
}

function AbaGeral({ irPara }: { irPara: (aba: Aba) => void }) {
  const { mostrarToast } = useToast();
  const [resumo, setResumo] = useState<ResumoSistema | null>(null);
  const [importando, setImportando] = useState(false);

  const carregar = useCallback(async () => {
    const resposta = await Api.adminResumo();
    if (resposta.sucesso && resposta.dados) setResumo(resposta.dados);
    else mostrarToast(resposta.mensagem, true);
  }, [mostrarToast]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  async function importar() {
    if (!confirm("Importar de novo o catálogo de escolas da SEDUC? Nada é apagado: escolas novas entram e as existentes têm os dados oficiais atualizados.")) return;
    setImportando(true);
    const resposta = await Api.adminImportarCatalogo();
    setImportando(false);
    mostrarToast(resposta.mensagem, !resposta.sucesso);
    carregar();
  }

  if (!resumo) return <Esqueleto variante="cartoes" />;

  const cartoes: { rotulo: string; valor: number; detalhe?: string; aba?: Aba }[] = [
    {
      rotulo: "Contas aguardando aprovação",
      valor: resumo.contas_pendentes,
      detalhe: resumo.contas_sem_email > 0 ? `+ ${resumo.contas_sem_email} esperando confirmar o e-mail` : "e-mail já confirmado",
      aba: "contas",
    },
    { rotulo: "Chamados abertos", valor: resumo.chamados_abertos, aba: "chamados" },
    { rotulo: "Escolas usando o sistema", valor: resumo.escolas_em_uso, detalhe: `de ${resumo.escolas_catalogo.toLocaleString("pt-BR")} no catálogo`, aba: "escolas" },
    { rotulo: "Contas ativas", valor: resumo.contas_ativas, aba: "contas" },
    { rotulo: "Alunos", valor: resumo.alunos, detalhe: `${resumo.turmas} turmas` },
    { rotulo: "Entradas atrasadas no mês", valor: resumo.atrasos_mes, detalhe: `${resumo.saidas_mes} saídas antecipadas` },
    { rotulo: "Presenças pelo app no mês", valor: resumo.presencas_mes },
    // Pendente: o sistema não enviou sozinho; vale mesmo depois de um provedor ser configurado.
    { rotulo: "Avisos na fila", valor: resumo.avisos_pendentes, detalhe: "para a escola enviar ou marcar como avisada" },
  ];

  return (
    <>
      {/* Os números que levam a uma aba são botões (com a seta); os outros
          são só informação, não botões desativados. */}
      <div className="cards-resumo cards-resumo--grade">
        {cartoes.map((cartao) => {
          const conteudo = (
            <>
              <span className="card-resumo-rotulo">{cartao.rotulo}</span>
              <span className="card-resumo-valor">{cartao.valor.toLocaleString("pt-BR")}</span>
              {cartao.detalhe && <span className="panel-meta">{cartao.detalhe}</span>}
            </>
          );
          if (!cartao.aba) {
            return (
              <div key={cartao.rotulo} className="card-resumo">
                {conteudo}
              </div>
            );
          }
          const destino = cartao.aba;
          return (
            <button type="button" key={cartao.rotulo} className="card-resumo" onClick={() => irPara(destino)}>
              {conteudo}
              <Icon name="chevronRight" />
              <span className="sr-only"> — abrir {ABAS.find((item) => item.id === destino)?.rotulo}</span>
            </button>
          );
        })}
      </div>
      <div className="panel">
        <div className="panel-head">
          <h2>Catálogo de escolas</h2>
          <button type="button" className="btn btn-sm" onClick={importar} disabled={importando}>
            {importando ? "Importando…" : "Importar de novo"}
          </button>
        </div>
        <p className="results-caption">
          {resumo.catalogo
            ? `Versão ${resumo.catalogo.versao}: ${resumo.catalogo.total.toLocaleString("pt-BR")} escolas, importado em ${formatarDataHora(resumo.catalogo.importado_em)}.`
            : "O catálogo ainda não foi importado neste banco."}{" "}
          A API importa sozinha ao iniciar quando a versão muda (atual: {resumo.catalogo_versao_atual}).{" "}
          {resumo.escolas_fora_catalogo > 0 && `${plural(resumo.escolas_fora_catalogo, "escola foi criada", "escolas foram criadas")} fora do catálogo.`}
        </p>
      </div>
      <PainelEnvioMensagens />
    </>
  );
}

const NOMES_CANAL = { email: "E-mail", whatsapp: "WhatsApp" } as const;
const NIVEIS_AVISO = {
  erro: { icone: "warningCircle", rotulo: "Problema" },
  aviso: { icone: "alert", rotulo: "Atenção" },
  info: { icone: "info", rotulo: "Como funciona" },
} as const;

/**
 * Por que as mensagens aos responsáveis saem ou não (admin/diagnosticoEnvio.php):
 * o que está configurado na API - só se está, nunca o valor -, o que
 * costuma impedir a entrega e o que aconteceu nos últimos 30 dias em todas
 * as escolas, com o último motivo de falha de cada canal. Nada é enviado
 * daqui; a consulta do domínio do remetente é só leitura.
 */
function PainelEnvioMensagens() {
  const [diagnostico, setDiagnostico] = useState<DiagnosticoEnvio | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [consultando, setConsultando] = useState(false);

  const carregar = useCallback(async (verificarDominio: boolean) => {
    const resposta = await Api.adminDiagnosticoEnvio(verificarDominio);
    if (resposta.sucesso && resposta.dados) {
      setDiagnostico(resposta.dados);
      setErro(null);
    } else {
      setErro(resposta.mensagem);
    }
  }, []);

  useEffect(() => {
    carregar(false);
  }, [carregar]);

  async function consultarDominio() {
    setConsultando(true);
    await carregar(true);
    setConsultando(false);
  }

  return (
    <section className="panel painel-envio" aria-labelledby="titulo-envio">
      <div className="panel-head">
        <h2 id="titulo-envio">Envio de mensagens aos responsáveis</h2>
        <span className="panel-meta">Últimos 30 dias, todas as escolas</span>
        <p className="panel-desc">
          O que está configurado na API (sem mostrar nenhuma chave) e por que a última mensagem falhou. Nenhuma mensagem é enviada daqui.
        </p>
      </div>
      {erro && (
        <div className="error-block" role="alert">
          {erro}
        </div>
      )}
      {!diagnostico && !erro && <Esqueleto variante="lista" texto="Carregando o diagnóstico do envio…" />}
      {diagnostico && (
        <>
          <div className="envio-canais">
            {(["email", "whatsapp"] as const).map((canal) => {
              const numeros = diagnostico.ultimos_30_dias[canal];
              // E-mail: a conta dos avisos às famílias (EMAIL_AVISOS_*, ou a mesma da conta).
              const avisos = canal === "email" ? diagnostico.email_avisos : undefined;
              const automatico = avisos ? avisos.configurado : diagnostico[canal].configurado;
              let descricao: string;
              if (canal === "email") {
                const { provedor } = diagnostico.email;
                const dominio = avisos ? avisos.dominio_remetente : diagnostico.email.dominio_remetente;
                descricao = automatico
                  ? `Provedor: ${provedor ?? "não identificado"}${dominio ? ` · avisos de @${dominio}` : ""}${
                      avisos ? (avisos.separado ? " · conta separada da de sistema" : " · mesma conta dos e-mails de sistema") : ""
                    }`
                  : "Sem e-mail de avisos: os avisos por e-mail ficam pendentes em Notificações, e a escola vê que o canal ainda não está disponível.";
              } else {
                descricao = automatico
                  ? `${diagnostico.whatsapp.modelo ? "Número configurado, com modelo de mensagem aprovado." : "Número configurado, sem modelo de mensagem aprovado."}${
                      diagnostico.whatsapp.webhook === false ? " Webhook do SAIR não configurado." : ""
                    }`
                  : "Sem número: os avisos por WhatsApp ficam pendentes em Notificações, e a escola vê que o canal ainda não está disponível.";
              }
              return (
                <div key={canal} className="envio-canal">
                  <div className="envio-canal-topo">
                    <h3>{NOMES_CANAL[canal]}</h3>
                    <span className={`badge ${automatico ? "badge--enviada" : "badge--pendente"}`}>
                      {automatico ? "Configurado" : "Ainda não disponível"}
                    </span>
                  </div>
                  <p className="panel-meta">{descricao}</p>
                  <dl className="envio-numeros">
                    <div>
                      <dt>Enviadas pelo sistema</dt>
                      <dd className="tabular">{numeros.enviadas.toLocaleString("pt-BR")}</dd>
                    </div>
                    <div>
                      <dt>Avisadas pela escola</dt>
                      <dd className="tabular">{numeros.avisadas_por_fora.toLocaleString("pt-BR")}</dd>
                    </div>
                    <div>
                      <dt>Para mandar</dt>
                      <dd className="tabular">{numeros.pendentes.toLocaleString("pt-BR")}</dd>
                    </div>
                    <div>
                      <dt>Com erro</dt>
                      <dd className="tabular">{numeros.erros.toLocaleString("pt-BR")}</dd>
                    </div>
                  </dl>
                  {numeros.ultimo_erro && (
                    <div className="erro-envio">
                      <b>Último erro{numeros.ultimo_erro_em ? ` (${formatarDataHora(numeros.ultimo_erro_em)})` : ""}:</b> {numeros.ultimo_erro}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          {diagnostico.avisos.length > 0 && (
            <ul className="envio-avisos">
              {diagnostico.avisos.map((aviso) => (
                <li key={`${aviso.canal}-${aviso.texto}`} className={`envio-aviso envio-aviso--${aviso.nivel}`}>
                  <Icon name={NIVEIS_AVISO[aviso.nivel].icone} />
                  <span>
                    <b>
                      {NOMES_CANAL[aviso.canal]} · {NIVEIS_AVISO[aviso.nivel].rotulo}:
                    </b>{" "}
                    {aviso.texto}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {diagnostico.email.provedor === "api.resend.com" && (
            <div className="envio-dominio">
              <button type="button" className="btn btn-sm" onClick={consultarDominio} disabled={consultando} aria-busy={consultando}>
                <Icon name="search" />
                {consultando ? "Consultando…" : "Consultar o domínio do remetente"}
              </button>
              <p className="results-caption" role="status">
                {diagnostico.dominio?.texto ?? "Confere no Resend se o domínio do remetente está verificado (só leitura)."}
              </p>
            </div>
          )}
        </>
      )}
    </section>
  );
}

function AbaContas() {
  const { mostrarToast } = useToast();
  const [contas, setContas] = useState<ContaAdmin[]>([]);
  const [busca, setBusca] = useState("");
  const [situacao, setSituacao] = useState<SituacaoConta | "">("");
  const [pagina, setPagina] = useState(1);
  const [totalPaginas, setTotalPaginas] = useState(1);
  const [movendo, setMovendo] = useState<ContaAdmin | null>(null);
  const [aprovando, setAprovando] = useState<ContaAdmin | null>(null);

  const carregar = useCallback(async () => {
    const resposta = await Api.adminContas(busca.trim(), situacao || null, pagina);
    if (resposta.sucesso && resposta.dados) {
      setContas(resposta.dados.contas);
      setTotalPaginas(Math.max(1, resposta.dados.total_paginas));
    } else {
      mostrarToast(resposta.mensagem, true);
    }
  }, [busca, situacao, pagina, mostrarToast]);

  useEffect(() => {
    const espera = setTimeout(carregar, 250);
    return () => clearTimeout(espera);
  }, [carregar]);

  async function aplicar(conta: ContaAdmin, acao: AcaoEquipe | "confirmar_email", papel?: PapelConta) {
    const resposta = await Api.adminAtualizarConta(conta.id_coordenacao, acao, { papel });
    if (!resposta.sucesso) {
      mostrarToast(resposta.mensagem, true);
      return;
    }
    setAprovando(null);
    mostrarToast(
      acao === "aprovar" && resposta.dados
        ? `Conta aprovada como ${ROTULOS_PAPEL[resposta.dados.papel]}: a pessoa recebe um e-mail e já pode entrar.`
        : (MENSAGENS_ACAO[acao] ?? "Conta atualizada.")
    );
    carregar();
  }

  // Sem provedor de e-mail o link não chega: a equipe confirma no lugar
  // da pessoa, depois de conferir que o endereço é dela.
  function confirmarEmail(conta: ContaAdmin) {
    const aviso =
      `Confirmar o e-mail ${conta.email_coordenacao} sem o link?\n\n` +
      "Faça isso só se você já conferiu com a pessoa que o endereço é dela - normalmente ela confirma sozinha, pelo link que recebeu.";
    if (confirm(aviso)) aplicar(conta, "confirmar_email");
  }

  return (
    <div className="panel">
      <div className="filter-bar">
        <div className="filtro">
          <label htmlFor="admin-busca-conta" className="filtro-rotulo">
            Buscar conta
          </label>
          <div className="search-box busca-estreita">
            <Icon name="search" />
            <input
              id="admin-busca-conta"
              type="search"
              placeholder="Nome, e-mail ou escola"
              value={busca}
              onChange={(e) => {
                setBusca(e.target.value);
                setPagina(1);
              }}
            />
          </div>
        </div>
        <div className="filtro">
          <label htmlFor="admin-situacao-conta" className="filtro-rotulo">
            Situação
          </label>
          <select
            id="admin-situacao-conta"
            className="filter-select"
            value={situacao}
            onChange={(e) => {
              setSituacao(e.target.value as SituacaoConta | "");
              setPagina(1);
            }}
          >
            <option value="">Todas as situações</option>
            {(Object.keys(ROTULOS_SITUACAO) as SituacaoConta[]).map((s) => (
              <option key={s} value={s}>
                {ROTULOS_SITUACAO[s]}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="tabela-rolavel">
        <table className="data-table tabela-cartoes">
          <thead>
            <tr>
              <th>Conta</th>
              <th>Escola</th>
              <th>Papel</th>
              <th>Situação</th>
              <th>Último acesso</th>
              <th><span className="sr-only">Ações</span></th>
            </tr>
          </thead>
          <tbody>
            {contas.map((conta) => (
              <tr key={conta.id_coordenacao}>
                <td className="celula-titulo">
                  <b>{conta.nome_coordenacao}</b>
                  {conta.administrador && <span className="badge badge--media">equipe</span>}
                  <div className="panel-meta">{conta.email_coordenacao}</div>
                  {!conta.email_verificado && <span className="selo-email">e-mail não confirmado</span>}
                </td>
                <td data-label="Escola">
                  {conta.nome_escola}
                  {conta.municipio && <div className="panel-meta">{conta.municipio}</div>}
                </td>
                <td data-label="Papel">
                  {/* Pendente: a permissão ainda vai ser escolhida por quem aprova. */}
                  {conta.situacao === "pendente" ? <span className="panel-meta">a definir</span> : ROTULOS_PAPEL[conta.papel]}
                  {conta.cargo && <div className="panel-meta">{ROTULOS_CARGO[conta.cargo]}</div>}
                </td>
                <td data-label="Situação">
                  <span className={`badge ${conta.situacao === "ativo" ? "badge--regular" : conta.situacao === "pendente" ? "badge--atencao" : "badge--neutral"}`}>
                    {ROTULOS_SITUACAO[conta.situacao]}
                  </span>
                </td>
                <td data-label="Último acesso" className="panel-meta">{conta.ultimo_acesso ? formatarDataHora(conta.ultimo_acesso) : "-"}</td>
                <td className="acoes-linha celula-acoes">
                  {conta.situacao === "pendente" && (
                    <>
                      {conta.email_verificado ? (
                        <button type="button" className="btn btn-sm btn-primary" onClick={() => setAprovando(conta)}>
                          Aprovar
                        </button>
                      ) : (
                        <button type="button" className="btn btn-sm" onClick={() => confirmarEmail(conta)} title="A aprovação fica liberada depois da confirmação">
                          Confirmar e-mail
                        </button>
                      )}
                      <button type="button" className="btn btn-sm" onClick={() => aplicar(conta, "recusar")}>
                        Recusar
                      </button>
                    </>
                  )}
                  {conta.situacao === "ativo" && (
                    <>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => aplicar(conta, conta.papel === "gestor" ? "tornar_coordenador" : "tornar_gestor")}
                      >
                        {conta.papel === "gestor" ? "Tirar da gestão" : "Tornar gestão"}
                      </button>
                      <button type="button" className="btn btn-sm" onClick={() => confirm(`Desativar ${conta.nome_coordenacao}?`) && aplicar(conta, "desativar")}>
                        Desativar
                      </button>
                    </>
                  )}
                  {(conta.situacao === "desativado" || conta.situacao === "recusado") && (
                    <button type="button" className="btn btn-sm" onClick={() => aplicar(conta, "reativar")}>
                      Reativar
                    </button>
                  )}
                  <button type="button" className="btn btn-sm" onClick={() => setMovendo(conta)}>
                    Mudar escola
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Paginacao pagina={pagina} totalPaginas={totalPaginas} onMudar={setPagina} />
      <ModalMoverEscola
        conta={movendo}
        onFechar={() => setMovendo(null)}
        onMovida={() => {
          setMovendo(null);
          mostrarToast("Conta movida para a nova escola.");
          carregar();
        }}
      />
      <ModalAprovacao
        key={aprovando?.id_coordenacao ?? "nenhum"}
        pedido={
          aprovando && {
            nome: aprovando.nome_coordenacao,
            cargo: aprovando.cargo,
            escolaSemGestao: aprovando.escola_tem_gestao === false,
          }
        }
        onFechar={() => setAprovando(null)}
        onAprovar={(papel) => (aprovando ? aplicar(aprovando, "aprovar", papel) : Promise.resolve())}
      />
    </div>
  );
}

/** A conta escolheu a escola errada no cadastro: a equipe muda para a certa (do catálogo). */
function ModalMoverEscola({ conta, onFechar, onMovida }: { conta: ContaAdmin | null; onFechar: () => void; onMovida: () => void }) {
  const { mostrarToast } = useToast();
  const [busca, setBusca] = useState("");
  const [resultados, setResultados] = useState<EscolaCatalogo[]>([]);

  useEffect(() => {
    if (!conta) {
      setBusca("");
      setResultados([]);
    }
  }, [conta]);

  useEffect(() => {
    if (busca.trim().length < 3) {
      setResultados([]);
      return;
    }
    let ativo = true;
    const espera = setTimeout(async () => {
      const resposta = await Api.buscarEscolas(busca.trim());
      if (ativo) setResultados(resposta.dados?.escolas ?? []);
    }, 300);
    return () => {
      ativo = false;
      clearTimeout(espera);
    };
  }, [busca]);

  async function mover(escola: EscolaCatalogo) {
    if (!conta) return;
    if (!confirm(`Mover ${conta.nome_coordenacao} para ${escola.nome_escola}? Ela passa a ver só os alunos da escola nova.`)) return;
    const resposta = await Api.adminAtualizarConta(conta.id_coordenacao, "mover_escola", { idEscola: escola.id_escola });
    if (!resposta.sucesso) {
      mostrarToast(resposta.mensagem, true);
      return;
    }
    onMovida();
  }

  return (
    <Modal titulo="Mudar a escola da conta" aberto={!!conta} onFechar={onFechar}>
      <div className="modal-summary">
        {conta?.nome_coordenacao} · hoje em <b>{conta?.nome_escola}</b>
      </div>
      <div className="modal-field">
        <label htmlFor="buscaEscolaAdmin">Escola de destino</label>
        <input id="buscaEscolaAdmin" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Nome, município ou código CIE" autoFocus />
      </div>
      <div className="lista-escolha" role="listbox" aria-label="Escolas">
        {resultados.map((e) => (
          <button type="button" role="option" aria-selected={false} key={e.id_escola} onClick={() => mover(e)}>
            <span>{e.nome_escola}</span>
            <span className="panel-meta">
              {e.municipio}
              {e.tem_gestao ? " · já tem gestão (entra como coordenação)" : " · sem gestão (entra como gestão)"}
            </span>
          </button>
        ))}
      </div>
    </Modal>
  );
}

function AbaEscolas() {
  const { mostrarToast } = useToast();
  const [escolas, setEscolas] = useState<EscolaAdmin[]>([]);
  const [busca, setBusca] = useState("");
  const [emUso, setEmUso] = useState(true);
  const [pagina, setPagina] = useState(1);
  const [totalPaginas, setTotalPaginas] = useState(1);
  const [total, setTotal] = useState(0);

  const carregar = useCallback(async () => {
    const resposta = await Api.adminEscolas(busca.trim(), emUso, pagina);
    if (resposta.sucesso && resposta.dados) {
      setEscolas(resposta.dados.escolas);
      setTotalPaginas(Math.max(1, resposta.dados.total_paginas));
      setTotal(resposta.dados.total_registros);
    } else {
      mostrarToast(resposta.mensagem, true);
    }
  }, [busca, emUso, pagina, mostrarToast]);

  useEffect(() => {
    const espera = setTimeout(carregar, 250);
    return () => clearTimeout(espera);
  }, [carregar]);

  return (
    <div className="panel">
      <div className="filter-bar">
        <div className="filtro">
          <label htmlFor="admin-busca-escola" className="filtro-rotulo">
            Buscar escola
          </label>
          <div className="search-box busca-estreita">
            <Icon name="search" />
            <input
              id="admin-busca-escola"
              type="search"
              placeholder="Nome, município ou código CIE"
              value={busca}
              onChange={(e) => {
                setBusca(e.target.value);
                setPagina(1);
              }}
            />
          </div>
        </div>
        <div className="filtro" role="group" aria-labelledby="admin-mostrar-escolas">
          <span id="admin-mostrar-escolas" className="filtro-rotulo">
            Mostrar
          </span>
          <div className="pill-group">
            <button type="button" aria-pressed={emUso} className={`filter-pill${emUso ? " active" : ""}`} onClick={() => { setEmUso(true); setPagina(1); }}>
              Usando o sistema
            </button>
            <button type="button" aria-pressed={!emUso} className={`filter-pill${!emUso ? " active" : ""}`} onClick={() => { setEmUso(false); setPagina(1); }}>
              Catálogo inteiro
            </button>
          </div>
        </div>
        <span className="panel-meta filtro-total" aria-live="polite">
          {plural(total, "escola", "escolas")}
        </span>
      </div>
      <div className="tabela-rolavel">
        <table className="data-table tabela-cartoes">
          <thead>
            <tr>
              <th>Escola</th>
              <th>Município</th>
              <th className="num">Contas</th>
              <th className="num">Turmas</th>
              <th className="num">Alunos</th>
            </tr>
          </thead>
          <tbody>
            {escolas.map((escola) => (
              <tr key={escola.id_escola}>
                <td className="celula-titulo">
                  <b>{escola.nome_escola}</b>
                  <div className="panel-meta">{escola.codigo_cie ? `CIE ${escola.codigo_cie} · ${escola.diretoria_ensino ?? ""}` : "Fora do catálogo"}</div>
                </td>
                <td data-label="Município">{escola.municipio ?? "-"}</td>
                <td data-label="Contas" className="num">
                  {escola.contas_ativas}
                  {escola.contas_pendentes > 0 && <span className="badge badge--atencao">{plural(escola.contas_pendentes, "pendente", "pendentes")}</span>}
                </td>
                <td data-label="Turmas" className="num">{escola.turmas}</td>
                <td data-label="Alunos" className="num">{escola.alunos}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Paginacao pagina={pagina} totalPaginas={totalPaginas} onMudar={setPagina} />
    </div>
  );
}

function AbaChamados() {
  const { mostrarToast } = useToast();
  const [chamados, setChamados] = useState<ChamadoAdmin[]>([]);
  const [status, setStatus] = useState<StatusChamado | "">("aberto");
  const [pagina, setPagina] = useState(1);
  const [totalPaginas, setTotalPaginas] = useState(1);
  const [respostas, setRespostas] = useState<Record<number, string>>({});
  const [salvando, setSalvando] = useState<number | null>(null);

  const carregar = useCallback(async () => {
    const resposta = await Api.adminChamados(status || null, pagina);
    if (resposta.sucesso && resposta.dados) {
      setChamados(resposta.dados.chamados);
      setTotalPaginas(Math.max(1, resposta.dados.total_paginas));
    } else {
      mostrarToast(resposta.mensagem, true);
    }
  }, [status, pagina, mostrarToast]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  async function atualizar(chamado: ChamadoAdmin, novo: Exclude<StatusChamado, "aberto">) {
    const texto = (respostas[chamado.id_chamado] ?? "").trim();
    if (novo === "respondido" && !texto) {
      mostrarToast("Escreva a resposta antes de responder.", true);
      return;
    }
    setSalvando(chamado.id_chamado);
    const resposta = await Api.adminResponderChamado(chamado.id_chamado, novo, texto || null);
    setSalvando(null);
    if (!resposta.sucesso) {
      mostrarToast(resposta.mensagem, true);
      return;
    }
    mostrarToast(resposta.mensagem);
    carregar();
  }

  return (
    <div className="panel">
      <div className="filter-bar">
        <div className="filtro" role="group" aria-labelledby="admin-situacao-chamado">
          <span id="admin-situacao-chamado" className="filtro-rotulo">
            Situação
          </span>
          <div className="pill-group">
            {(["aberto", "em_andamento", "respondido", "fechado", ""] as (StatusChamado | "")[]).map((s) => (
              <button
                key={s || "todos"}
                type="button"
                aria-pressed={status === s}
                className={`filter-pill${status === s ? " active" : ""}`}
                onClick={() => {
                  setStatus(s);
                  setPagina(1);
                }}
              >
                {s ? ROTULOS_STATUS_CHAMADO[s] : "Todos"}
              </button>
            ))}
          </div>
        </div>
      </div>
      {chamados.length === 0 ? (
        <div className="empty-state">
          <Icon name="check" />
          <p>Nenhum chamado com esse filtro.</p>
        </div>
      ) : (
        <ul className="lista-chamados">
          {chamados.map((chamado) => (
            <li key={chamado.id_chamado} className="chamado-admin">
              <div className="chamado-cabecalho">
                <span className="tag">{ROTULOS_CATEGORIA_CHAMADO[chamado.categoria]}</span>
                <b>{chamado.assunto}</b>
                <span className="panel-meta">
                  {chamado.nome_coordenacao} · {chamado.nome_escola} · {formatarDataHora(chamado.criado_em)}
                </span>
                <span className="badge badge--neutral">{ROTULOS_STATUS_CHAMADO[chamado.status]}</span>
              </div>
              <p className="chamado-mensagem">{chamado.mensagem}</p>
              {chamado.resposta && (
                <p className="chamado-resposta">
                  <b>Resposta:</b> {chamado.resposta}
                </p>
              )}
              {chamado.status !== "fechado" && (
                <div className="chamado-responder">
                  <label htmlFor={`resposta-chamado-${chamado.id_chamado}`}>
                    Resposta para a coordenação<span className="sr-only"> — chamado {chamado.assunto}</span>
                  </label>
                  <textarea
                    id={`resposta-chamado-${chamado.id_chamado}`}
                    aria-describedby={`resposta-chamado-dica-${chamado.id_chamado}`}
                    value={respostas[chamado.id_chamado] ?? ""}
                    onChange={(e) => setRespostas({ ...respostas, [chamado.id_chamado]: e.target.value })}
                  />
                  <p className="dica-campo" id={`resposta-chamado-dica-${chamado.id_chamado}`}>
                    Aparece para quem abriu o chamado em Suporte › Meus chamados.
                  </p>
                  <div className="acoes-linha">
                    {chamado.status === "aberto" && (
                      <button type="button" className="btn btn-sm" onClick={() => atualizar(chamado, "em_andamento")} disabled={salvando !== null}>
                        Marcar em andamento
                      </button>
                    )}
                    <button type="button" className="btn btn-sm" onClick={() => atualizar(chamado, "fechado")} disabled={salvando !== null}>
                      Fechar chamado
                    </button>
                    <button type="button" className="btn btn-sm btn-primary" onClick={() => atualizar(chamado, "respondido")} disabled={salvando !== null}>
                      <Icon name="send" /> Responder
                    </button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      <Paginacao pagina={pagina} totalPaginas={totalPaginas} onMudar={setPagina} />
    </div>
  );
}

/**
 * Os contatos do formulário "Fale com a equipe" da página inicial. A
 * resposta é por e-mail (fora do sistema); aqui a equipe marca o que já leu.
 */
function AbaContatos({ onNovos }: { onNovos: (novos: number) => void }) {
  const { mostrarToast } = useToast();
  const [contatos, setContatos] = useState<ContatoComercial[] | null>(null);
  const [soNovos, setSoNovos] = useState(false);
  const [pagina, setPagina] = useState(1);
  const [totalPaginas, setTotalPaginas] = useState(1);
  const [total, setTotal] = useState(0);
  const [novos, setNovos] = useState(0);
  const [salvando, setSalvando] = useState<number | null>(null);

  const carregar = useCallback(async () => {
    const resposta = await Api.adminContatos(pagina, soNovos);
    if (resposta.sucesso && resposta.dados) {
      // Em "Só os novos", marcar como lido o último da última página a
      // esvazia: volta para a página que ainda existe.
      if (pagina > 1 && pagina > resposta.dados.total_paginas) {
        setPagina(Math.max(1, resposta.dados.total_paginas));
        return;
      }
      setContatos(resposta.dados.contatos);
      setTotalPaginas(Math.max(1, resposta.dados.total_paginas));
      setTotal(resposta.dados.total_registros);
      setNovos(resposta.dados.novos);
      onNovos(resposta.dados.novos);
    } else {
      setContatos([]);
      mostrarToast(resposta.mensagem, true);
    }
  }, [pagina, soNovos, onNovos, mostrarToast]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  async function marcar(contato: ContatoComercial, lido: boolean) {
    setSalvando(contato.id_contato);
    const resposta = await Api.adminMarcarContatoLido(contato.id_contato, lido);
    setSalvando(null);
    if (!resposta.sucesso) {
      mostrarToast(resposta.mensagem, true);
      return;
    }
    mostrarToast(lido ? "Contato marcado como lido." : "Contato marcado como não lido.");
    carregar();
  }

  return (
    <div className="panel">
      <div className="filter-bar">
        <div className="filtro" role="group" aria-labelledby="admin-mostrar-contatos">
          <span id="admin-mostrar-contatos" className="filtro-rotulo">
            Mostrar
          </span>
          <div className="pill-group">
            <button type="button" aria-pressed={!soNovos} className={`filter-pill${!soNovos ? " active" : ""}`} onClick={() => { setSoNovos(false); setPagina(1); }}>
              Todos
            </button>
            <button type="button" aria-pressed={soNovos} className={`filter-pill${soNovos ? " active" : ""}`} onClick={() => { setSoNovos(true); setPagina(1); }}>
              Só os novos
            </button>
          </div>
        </div>
        <span className="panel-meta filtro-total" aria-live="polite">
          {plural(total, "contato", "contatos")} · {plural(novos, "novo", "novos")}
        </span>
      </div>
      {contatos === null ? (
        <Esqueleto variante="lista" texto="Carregando os contatos…" />
      ) : contatos.length === 0 ? (
        <div className="empty-state">
          <Icon name="inbox" />
          <p>{soNovos ? "Nenhum contato novo." : "Nenhum contato recebido ainda."}</p>
        </div>
      ) : (
        <ul className="lista-chamados">
          {contatos.map((contato) => (
            <li key={contato.id_contato} className="chamado-admin">
              <div className="chamado-cabecalho">
                <b>{contato.nome}</b>
                {contato.lido_em ? <span className="badge badge--neutral">Lido</span> : <span className="badge badge--atencao">Novo</span>}
                <span className="panel-meta">{formatarDataHora(contato.criado_em)}</span>
              </div>
              <p className="chamado-meta">
                {/* O e-mail vem do formulário público: "?" ou "&" nele virariam cc/bcc/body no mailto. */}
                <a href={`mailto:${contato.email.replace(/[%?&#]/g, encodeURIComponent)}`} className="link-contato">
                  {contato.email}
                </a>
                {contato.telefone && ` · ${formatarTelefone(contato.telefone)}`}
                {(contato.cargo || contato.escola) && ` · ${[contato.cargo, contato.escola].filter(Boolean).join(", ")}`}
              </p>
              <p className="chamado-mensagem">{contato.mensagem}</p>
              <div className="acoes-linha contato-acoes">
                {contato.lido_em && (
                  <span className="panel-meta">
                    Lido em {formatarDataHora(contato.lido_em)}
                    {contato.lido_por ? ` por ${contato.lido_por}` : ""}
                  </span>
                )}
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => marcar(contato, !contato.lido_em)}
                  disabled={salvando !== null}
                  aria-busy={salvando === contato.id_contato}
                >
                  {contato.lido_em ? "Marcar como não lido" : "Marcar como lido"}
                  <span className="sr-only"> — contato de {contato.nome}</span>
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <Paginacao pagina={pagina} totalPaginas={totalPaginas} onMudar={setPagina} />
    </div>
  );
}
