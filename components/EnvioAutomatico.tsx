"use client";

import { useCallback, useEffect, useState } from "react";
import { Api } from "@/lib/api";
import { NOME_DO_CANAL, situacoesDoEnvio } from "@/lib/envio";
import type { CanaisDeEnvio } from "@/lib/types";
import { Esqueleto } from "./Esqueleto";

/**
 * Escola > Envio de avisos. Todo aviso às famílias sai pelo número de
 * WhatsApp e pelo e-mail do BioFrequência, com o nome da escola: a equipe
 * não precisa (nem pode) configurar provedor. No Pro, saem sozinhos; no
 * Básico, a equipe clica em "Enviar" em Notificações. O topo e os cards
 * usam a mesma situação de cada canal (situacoesDoEnvio).
 */
export function AbaEnvioAutomatico({ irParaPlano, irParaContato }: { irParaPlano: () => void; irParaContato: () => void }) {
  const [dados, setDados] = useState<CanaisDeEnvio | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    const resposta = await Api.canaisDeEnvio();
    if (resposta.sucesso && resposta.dados) {
      setDados(resposta.dados);
      setErro(null);
    } else {
      setErro(resposta.mensagem);
    }
  }, []);

  useEffect(() => {
    carregar();
  }, [carregar]);

  if (erro) return <div className="error-block">{erro}</div>;
  if (!dados) return <Esqueleto variante="cartoes" texto="Carregando o envio de avisos…" />;

  const canais = situacoesDoEnvio(dados);
  const automatico = dados.envio_automatico;
  return (
    <>
      <section className="panel secao" aria-labelledby="envio-situacao">
        <div className="panel-head">
          <h2 id="envio-situacao">Avisos às famílias</h2>
          <ul className="envio-selos" aria-label="Situação de cada canal">
            {canais.map(({ tipo, situacao }) => (
              <li key={tipo}>
                <span className={situacao.classe}>
                  {NOME_DO_CANAL[tipo]}: {situacao.texto}
                </span>
              </li>
            ))}
          </ul>
        </div>
        <p className="results-caption">
          Os avisos saem pelo número de WhatsApp e pelo e-mail do BioFrequência, com o nome da escola. A equipe não precisa configurar
          nada nem acessar WhatsApp ou caixa de e-mail.{" "}
          {automatico ? (
            <>
              No plano da escola, eles saem <b>sozinhos</b>: a cada registro, quando o aluno passa do limite e no resumo às famílias.
            </>
          ) : (
            <>
              No plano da escola, eles ficam em <b>Notificações</b>: alguém da equipe clica em <b>Enviar</b> e fica registrado quem enviou
              e quando. No plano <b>Pro</b>, saem sozinhos.
            </>
          )}
        </p>
        {dados.motivo_envio_manual?.codigo === "pagamento_em_atraso" && <p className="field-error show">{dados.motivo_envio_manual.texto}</p>}
        {!automatico && dados.cobranca_ativa && (
          <div className="canal-envio-acoes">
            <button type="button" className="btn btn-primary" onClick={irParaPlano}>
              Conhecer o plano Pro
            </button>
          </div>
        )}
      </section>

      <div className="grid-2 grid-iguais grid-canais">
        {canais.map(({ tipo, situacao }) => (
          <section key={tipo} className="panel canal-envio" aria-labelledby={`canal-${tipo}`}>
            <div className="panel-head canal-envio-topo">
              <h2 id={`canal-${tipo}`}>{tipo === "email" ? "E-mail do BioFrequência" : "WhatsApp do BioFrequência"}</h2>
              <span className={situacao.classe}>{situacao.texto}</span>
            </div>
            <p className="results-caption">{situacao.detalhe}</p>
            {tipo === "email" ? (
              <dl className="lista-dados">
                <div>
                  <dt>Remetente</dt>
                  <dd>Nome da escola, via BioFrequência</dd>
                </div>
                <div>
                  <dt>E-mail para respostas</dt>
                  <dd>{dados.email_respostas ?? "Não informado: a família é orientada a usar o contato da escola"}</dd>
                </div>
              </dl>
            ) : (
              <p className="panel-meta">
                O número do BioFrequência não recebe respostas: a mensagem orienta a família a falar direto com a escola. Quem responder
                SAIR deixa de receber por WhatsApp.
              </p>
            )}
            {tipo === "email" && dados.pode_editar && (
              <div className="canal-envio-acoes">
                <button type="button" className="btn btn-sm" onClick={irParaContato}>
                  {dados.email_respostas ? "Alterar o e-mail para respostas" : "Informar o e-mail para respostas"}
                </button>
              </div>
            )}
          </section>
        ))}
      </div>
    </>
  );
}
