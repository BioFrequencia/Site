"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { telaInicial } from "@/lib/equipe";
import { Carregando } from "./Carregando";

/**
 * A raiz do site é a página de apresentação para quem visita; quem já tem
 * sessão continua indo direto para o painel (ou a Administração), como
 * antes. A sessão está no navegador, então só dá para saber depois de
 * carregar: a página aparece para todos e é coberta só quando há sessão.
 */
export function IrParaPainel() {
  const { autenticado, carregando, coordenacao } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!carregando && autenticado) router.replace(telaInicial(coordenacao));
  }, [carregando, autenticado, coordenacao, router]);

  if (carregando || !autenticado) return null;
  return (
    <div className="cobertura-painel">
      <Carregando tela texto="Abrindo o painel…" />
    </div>
  );
}
