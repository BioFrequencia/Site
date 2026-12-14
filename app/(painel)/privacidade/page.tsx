"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatarData } from "@/lib/format";
import { Topbar } from "@/components/Topbar";
import { Esqueleto } from "@/components/Esqueleto";
import { useToast } from "@/components/Toast";
import type { PedidosTitular, RetencaoDados } from "@/lib/types";

const ROTULOS_PRAZO = { no_prazo: "No prazo", vence_hoje: "Vence hoje", atrasado: "Atrasado", encerrado: "Encerrado" } as const;
const ROTULOS_SITUACAO = { aberto: "Aberto", concluido: "Atendido", recusado: "Recusado" } as const;

/** Privacidade (LGPD): pedidos dos titulares com o prazo de 15 dias e a retenção dos dados. */
export default function PrivacidadePage() {
  const { coordenacao } = useAuth();
  const gestao = coordenacao?.papel === "gestor";
  const { mostrarToast } = useToast();
  const [pedidos, setPedidos] = useState<PedidosTitular | null>(null);
  const [retencao, setRetencao] = useState<RetencaoDados | null>(null);
  const [meses, setMeses] = useState("");
  const [erro, setErro] = useState("");

  const carregar = useCallback(async () => {
    const [respostaRetencao, respostaPedidos] = await Promise.all([Api.retencao(), gestao ? Api.pedidosTitular() : null]);
    if (respostaRetencao.sucesso && respostaRetencao.dados) {
      setRetencao(respostaRetencao.dados);
      setMeses(String(respostaRetencao.dados.retencao_meses));
    } else setErro(respostaRetencao.mensagem || "Não foi possível carregar.");
    if (respostaPedidos?.sucesso && respostaPedidos.dados) setPedidos(respostaPedidos.dados);
  }, [gestao]);

  useEffect(() => {
    let ativo = true;
    Promise.resolve().then(() => {
      if (ativo) void carregar();
    });
    return () => {
      ativo = false;
    };
  }, [carregar]);

  async function salvarRetencao() {
    const resposta = await Api.salvarRetencao(Number(meses));
    mostrarToast(resposta.mensagem || "Retenção salva.", !resposta.sucesso);
    if (resposta.sucesso && resposta.dados) setRetencao({ ...retencao!, ...resposta.dados });
  }

  async function responder(idPedido: number, situacao: "concluido" | "recusado") {
    const resposta = prompt(situacao === "concluido" ? "O que foi feito para atender o pedido?" : "Por que o pedido foi recusado?");
    if (!resposta?.trim()) return;
    const resultado = await Api.responderPedidoTitular(idPedido, situacao, resposta.trim());
    mostrarToast(resultado.mensagem || "Pedido respondido.", !resultado.sucesso);
    if (resultado.sucesso) void carregar();
  }

  return (
    <>
      <Topbar titulo="Privacidade (LGPD)" subtitulo="Pedidos dos titulares, prazo de resposta e por quanto tempo os dados ficam guardados." />
      {erro && <div className="error-block">{erro}</div>}
      {!retencao && !erro && <Esqueleto variante="lista" texto="Carregando…" />}

      {retencao && (
        <div className="panel">
          <div className="panel-head">
            <h2>Retenção dos dados</h2>
          </div>
          <p>{retencao.texto}</p>
          <p className="panel-meta">Nada é apagado automaticamente: a exclusão depende sempre de uma decisão da escola.</p>
          {gestao && retencao.pode_editar !== false && (
            <div className="ficha-acoes">
              <label htmlFor="retencao-meses">Meses após o cancelamento</label>
              <input id="retencao-meses" type="number" min={1} max={120} value={meses} onChange={(e) => setMeses(e.target.value)} />
              <button type="button" className="btn btn-sm" onClick={salvarRetencao}>
                Salvar
              </button>
            </div>
          )}
        </div>
      )}

      {gestao && pedidos && (
        <div className="panel">
          <div className="panel-head">
            <h2>Pedidos dos titulares</h2>
          </div>
          <p className="panel-meta">
            Prazo de resposta: {pedidos.prazo_dias} dias. Para registrar um pedido, abra a ficha do aluno (Turmas) ou o responsável
            (<Link href="/responsaveis">Responsáveis</Link>) e use &quot;Registrar pedido do titular&quot;.
          </p>
          {pedidos.pedidos.length === 0 ? (
            <p className="panel-meta">Nenhum pedido registrado.</p>
          ) : (
            <ul>
              {pedidos.pedidos.map((pedido) => (
                <li key={pedido.id_pedido}>
                  <b>{pedidos.tipos[pedido.tipo] ?? pedido.tipo}</b> — {pedido.nome_titular ?? "titular anonimizado"} ({pedido.titular}), pedido
                  por {pedido.solicitante}. Recebido em {formatarData(pedido.recebido_em)}, prazo {formatarData(pedido.prazo_em)}:{" "}
                  <b>{pedido.situacao === "aberto" ? ROTULOS_PRAZO[pedido.prazo] : ROTULOS_SITUACAO[pedido.situacao]}</b>
                  {pedido.descricao && <div className="panel-meta">{pedido.descricao}</div>}
                  {pedido.resposta && <div className="panel-meta">Resposta: {pedido.resposta}</div>}
                  {pedido.situacao === "aberto" && (
                    <div className="ficha-acoes">
                      <button type="button" className="btn btn-sm" onClick={() => responder(pedido.id_pedido, "concluido")}>
                        Marcar como atendido
                      </button>
                      <button type="button" className="btn btn-sm btn-danger" onClick={() => responder(pedido.id_pedido, "recusado")}>
                        Recusar
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </>
  );
}
