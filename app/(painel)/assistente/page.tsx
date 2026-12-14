"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import Link from "next/link";
import { Api } from "@/lib/api";
import { Topbar } from "@/components/Topbar";
import { Esqueleto } from "@/components/Esqueleto";
import { Icon } from "@/components/Icon";
import { Segmentado } from "@/components/Segmentado";
import { TELA_DO_PLANO } from "@/lib/plano";
import {
  erroDaPergunta,
  PERGUNTA_MAXIMO,
  perguntaLimpa,
  blocosDaResposta,
  PERIODO_PADRAO,
  PERIODOS_PRONTOS,
  periodoDoPronto,
  periodoPorExtenso,
  situacaoDepoisDaFalha,
  telaDoAssistente,
  textoDasRestantes,
  type PeriodoPronto,
  type TrechoDaResposta,
} from "@/lib/assistente";
import type { PeriodoDaPergunta, Sala, SituacaoDoAssistente } from "@/lib/types";

interface ItemDaConversa {
  id: number;
  pergunta: string;
  /** "de 13/11/2026 a 12/12/2026 · Todas as turmas" */
  contexto: string;
  resposta?: string;
  aviso?: string;
  erro?: string;
}

function contextoDaPergunta(periodo: PeriodoDaPergunta, turma: string | null): string {
  return `${periodoPorExtenso(periodo)} · ${turma ?? "Todas as turmas"}`;
}

/**
 * Assistente BioFrequência (plano Pro): perguntas sobre os registros da
 * escola, respondidas por IA a partir dos números que a API monta. A
 * conversa fica só nesta tela: a API não guarda pergunta nem resposta.
 */
export default function AssistentePage() {
  const [situacao, setSituacao] = useState<SituacaoDoAssistente | null>(null);
  const [erroAoCarregar, setErroAoCarregar] = useState<string | null>(null);
  const [salas, setSalas] = useState<Sala[]>([]);
  const [pronto, setPronto] = useState<PeriodoPronto>(PERIODO_PADRAO);
  const [idTurma, setIdTurma] = useState("");
  const [texto, setTexto] = useState("");
  const [erroCampo, setErroCampo] = useState<string | null>(null);
  const [conversa, setConversa] = useState<ItemDaConversa[]>([]);
  const [enviando, setEnviando] = useState(false);
  const proximoId = useRef(1);
  const fimDaConversa = useRef<HTMLDivElement>(null);

  const carregar = useCallback(async () => {
    setErroAoCarregar(null);
    const resposta = await Api.situacaoDoAssistente();
    if (resposta.sucesso && resposta.dados) {
      setSituacao(resposta.dados);
    } else {
      setErroAoCarregar(resposta.mensagem);
    }
  }, []);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const tela = situacao ? telaDoAssistente(situacao) : null;
  useEffect(() => {
    if (tela !== "perguntar") return;
    Api.listarSalas().then((resposta) => {
      if (resposta.sucesso && resposta.dados) setSalas(resposta.dados);
    });
  }, [tela]);

  useEffect(() => {
    if (conversa.length > 0) fimDaConversa.current?.scrollIntoView({ block: "nearest" });
  }, [conversa]);

  const podePerguntar = !!situacao?.disponivel && situacao.perguntas_restantes_hoje > 0;

  async function perguntar(textoDigitado: string) {
    if (enviando || !podePerguntar) return;
    const erro = erroDaPergunta(textoDigitado);
    if (erro) {
      setErroCampo(erro);
      return;
    }
    const pergunta = perguntaLimpa(textoDigitado);
    const periodo = periodoDoPronto(pronto);
    const turma = salas.find((sala) => String(sala.id_sala) === idTurma) ?? null;
    const id = proximoId.current++;
    setErroCampo(null);
    // Uma sugestão não apaga o que já estava digitado.
    if (textoDigitado === texto) setTexto("");
    setEnviando(true);
    setConversa((atual) => [...atual, { id, pergunta, contexto: contextoDaPergunta(periodo, turma?.nome_sala ?? null) }]);

    const resposta = await Api.perguntarAoAssistente({ pergunta, periodo, id_turma: turma ? turma.id_sala : null });
    setEnviando(false);
    const dados = resposta.dados;
    if (resposta.sucesso && dados) {
      setConversa((atual) =>
        atual.map((item) =>
          item.id === id
            ? { ...item, contexto: contextoDaPergunta(dados.periodo, dados.turma), resposta: dados.resposta, aviso: dados.aviso }
            : item
        )
      );
      setSituacao((atual) => (atual ? { ...atual, perguntas_restantes_hoje: dados.perguntas_restantes_hoje } : atual));
      return;
    }
    setConversa((atual) => atual.map((item) => (item.id === id ? { ...item, erro: resposta.mensagem } : item)));
    setSituacao((atual) => (atual ? (situacaoDepoisDaFalha(atual, resposta) ?? atual) : atual));
    // A pergunta volta para a caixa, para tentar de novo sem digitar tudo.
    setTexto((atual) => atual || pergunta);
  }

  function teclaNaPergunta(evento: KeyboardEvent<HTMLTextAreaElement>) {
    if (evento.key === "Enter" && !evento.shiftKey && !evento.nativeEvent.isComposing) {
      evento.preventDefault();
      void perguntar(texto);
    }
  }

  const subtitulo = "Pergunte sobre as entradas atrasadas e saídas antecipadas da escola e receba um resumo em texto.";

  if (erroAoCarregar) {
    return (
      <>
        <Topbar titulo="Assistente" subtitulo={subtitulo} />
        <div className="error-block">{erroAoCarregar}</div>
        <button type="button" className="btn" onClick={() => void carregar()}>
          <Icon name="refresh" /> Tentar de novo
        </button>
      </>
    );
  }
  if (!situacao) {
    return (
      <>
        <Topbar titulo="Assistente" subtitulo={subtitulo} />
        <Esqueleto variante="cartoes" texto="Carregando o assistente…" />
      </>
    );
  }

  if (tela === "em_breve") {
    return (
      <>
        <Topbar titulo="Assistente" subtitulo={subtitulo} />
        <section className="panel empty-state">
          <Icon name="chat" />
          <p>
            <strong>O assistente estará disponível em breve.</strong>
          </p>
          <p>Quando estiver ligado, a equipe poderá perguntar sobre os registros da escola e receber um resumo com sugestões do que fazer.</p>
        </section>
      </>
    );
  }

  if (tela === "plano_pro") {
    return (
      <>
        <Topbar titulo="Assistente" subtitulo={subtitulo} />
        <section className="panel secao" aria-labelledby="assistente-pro">
          <div className="panel-head">
            <h2 id="assistente-pro">Assistente com IA</h2>
            <span className="badge badge--neutral">Disponível no plano Pro</span>
          </div>
          <p className="results-caption">
            Pergunte em português sobre os registros da escola, como &ldquo;quais turmas tiveram mais entradas atrasadas no mês?&rdquo; ou
            &ldquo;resuma a situação para a reunião de coordenação&rdquo;, e receba a resposta em texto, com sugestões do que fazer.
          </p>
          {situacao.pode_gerenciar ? (
            <div className="canal-envio-acoes">
              <Link href={TELA_DO_PLANO} className="btn btn-primary">
                Conhecer o plano Pro
              </Link>
            </div>
          ) : (
            <p className="results-caption">Para usar, peça à gestão da escola para mudar para o plano Pro.</p>
          )}
        </section>
      </>
    );
  }

  const limiteAcabou = !podePerguntar;
  return (
    <>
      <Topbar
        titulo="Assistente"
        subtitulo={subtitulo}
        acoes={
          conversa.length > 0 && (
            <button type="button" className="btn" onClick={() => setConversa([])} disabled={enviando}>
              Limpar a conversa
            </button>
          )
        }
      />

      <p className="results-caption nota-dados">
        <Icon name="shield" /> Os nomes dos alunos não são enviados ao serviço de IA, e a pergunta e a resposta não ficam guardadas.
        Não escreva dados pessoais na pergunta, como apelidos, telefones ou nomes de responsáveis.
      </p>

      <div className="filter-bar">
        <div className="filtro">
          <span className="filtro-rotulo" aria-hidden="true">
            Período
          </span>
          <Segmentado rotulo="Período" opcoes={PERIODOS_PRONTOS} valor={pronto} onMudar={setPronto} />
        </div>
        <div className="filtro">
          <label htmlFor="assistente-turma" className="filtro-rotulo">
            Turma
          </label>
          <select id="assistente-turma" className="filter-select" value={idTurma} onChange={(e) => setIdTurma(e.target.value)}>
            <option value="">Todas as turmas</option>
            {salas.map((sala) => (
              <option key={sala.id_sala} value={sala.id_sala}>
                {sala.nome_sala}
              </option>
            ))}
          </select>
        </div>
      </div>

      {conversa.length > 0 && (
        <ol className="assistente-conversa" aria-label="Conversa com o assistente" aria-live="polite">
          {conversa.map((item) => (
            <li key={item.id} className="assistente-item">
              <div className="assistente-pergunta">
                <span className="sr-only">Você perguntou: </span>
                {item.pergunta}
                <div className="assistente-contexto">{item.contexto}</div>
              </div>
              {item.resposta !== undefined ? (
                <div className="assistente-resposta">
                  <span className="sr-only">Resposta do assistente: </span>
                  <RespostaFormatada texto={item.resposta} />
                  {item.aviso && <p className="assistente-aviso">{item.aviso}</p>}
                </div>
              ) : item.erro !== undefined ? (
                <div className="error-block" role="alert">
                  {item.erro}
                </div>
              ) : (
                <p className="assistente-pensando" role="status">
                  <Icon name="clock" /> Analisando os registros da escola… pode levar alguns segundos.
                </p>
              )}
            </li>
          ))}
        </ol>
      )}
      <div ref={fimDaConversa} />

      {limiteAcabou && (
        <div className="aviso-dia" role="status">
          <Icon name="alert" />
          <span>{situacao.mensagem ?? "A escola já fez todas as perguntas ao assistente permitidas hoje. Amanhã o limite recomeça."}</span>
        </div>
      )}

      <form
        className="panel assistente-form"
        onSubmit={(evento) => {
          evento.preventDefault();
          void perguntar(texto);
        }}
      >
        <div className="modal-field">
          <label htmlFor="assistente-pergunta">Sua pergunta</label>
          <textarea
            id="assistente-pergunta"
            value={texto}
            maxLength={PERGUNTA_MAXIMO}
            rows={2}
            disabled={limiteAcabou}
            aria-invalid={erroCampo ? true : undefined}
            aria-describedby="assistente-dica"
            placeholder="Ex.: Quais turmas tiveram mais entradas atrasadas no período?"
            onChange={(e) => {
              setTexto(e.target.value);
              if (erroCampo) setErroCampo(null);
            }}
            onKeyDown={teclaNaPergunta}
          />
          {erroCampo && <p className="field-error show">{erroCampo}</p>}
        </div>
        <div className="assistente-form-rodape">
          <span id="assistente-dica" className="panel-meta">
            {textoDasRestantes(situacao.perguntas_restantes_hoje, situacao.limite_diario)} Enter envia; Shift+Enter quebra a linha.
          </span>
          <button type="submit" className="btn btn-primary" disabled={enviando || limiteAcabou} aria-busy={enviando}>
            <Icon name="send" /> {enviando ? "Perguntando…" : "Perguntar"}
          </button>
        </div>

        {situacao.sugestoes.length > 0 && (
          <div className="assistente-sugestoes">
            <span className="filtro-rotulo">Sugestões</span>
            <div className="pill-group">
              {situacao.sugestoes.map((sugestao) => (
                <button
                  key={sugestao}
                  type="button"
                  className="filter-pill"
                  disabled={enviando || limiteAcabou}
                  onClick={() => void perguntar(sugestao)}
                >
                  {sugestao}
                </button>
              ))}
            </div>
          </div>
        )}
      </form>
    </>
  );
}

function Trechos({ trechos }: { trechos: TrechoDaResposta[] }) {
  return trechos.map((trecho, i) => (trecho.negrito ? <strong key={i}>{trecho.texto}</strong> : <span key={i}>{trecho.texto}</span>));
}

/** A resposta em parágrafos e listas de verdade (antes era texto corrido com "•"). */
function RespostaFormatada({ texto }: { texto: string }) {
  return (
    <div className="assistente-resposta-texto">
      {blocosDaResposta(texto).map((bloco, i) => {
        if (bloco.tipo === "paragrafo") {
          return (
            <p key={i}>
              {bloco.linhas.map((linha, j) => (
                <span key={j}>
                  {j > 0 && <br />}
                  <Trechos trechos={linha} />
                </span>
              ))}
            </p>
          );
        }
        const Lista = bloco.ordenada ? "ol" : "ul";
        return (
          <Lista key={i}>
            {bloco.itens.map((item, j) => (
              <li key={j}>
                <Trechos trechos={item} />
              </li>
            ))}
          </Lista>
        );
      })}
    </div>
  );
}
