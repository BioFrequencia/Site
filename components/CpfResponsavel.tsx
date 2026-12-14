"use client";

import { useState } from "react";
import { Api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatarCpf } from "@/lib/format";
import { useToast } from "./Toast";

/**
 * CPF do responsável como vem das listas ("***.***.278-**"). A gestão pode
 * ver o número inteiro; a API registra cada consulta.
 */
export function CpfResponsavel({ idResponsavel, cpf, nome }: { idResponsavel: number; cpf: string; nome: string }) {
  const { coordenacao } = useAuth();
  const { mostrarToast } = useToast();
  const [revelado, setRevelado] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);

  async function revelar() {
    setCarregando(true);
    const resposta = await Api.revelarCpfResponsavel(idResponsavel);
    setCarregando(false);
    if (!resposta.sucesso || !resposta.dados) {
      mostrarToast(resposta.mensagem, true);
      return;
    }
    setRevelado(resposta.dados.cpf_responsavel);
  }

  return (
    <span className="cpf-responsavel">
      CPF {formatarCpf(revelado ?? cpf)}
      {coordenacao?.papel === "gestor" && (
        revelado ? (
          <button type="button" className="btn-text" onClick={() => setRevelado(null)} aria-label={`Ocultar o CPF de ${nome}`}>
            Ocultar
          </button>
        ) : (
          <button
            type="button"
            className="btn-text"
            onClick={revelar}
            disabled={carregando}
            aria-busy={carregando}
            aria-label={`Mostrar o CPF completo de ${nome} (a consulta fica registrada)`}
            title="Só a gestão vê o CPF completo; cada consulta fica registrada."
          >
            {carregando ? "Abrindo…" : "Mostrar"}
          </button>
        )
      )}
    </span>
  );
}
