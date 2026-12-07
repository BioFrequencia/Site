"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Api } from "./api";
import { tokenExpirado } from "./sessao";
import { planoBloqueado } from "./plano";
import type { Coordenacao, PlanoDaConta } from "./types";

interface AuthContextValue {
  coordenacao: Coordenacao | null;
  carregando: boolean;
  autenticado: boolean;
  login: (coordenacaoComToken: Coordenacao & { token: string }) => void;
  logout: () => void;
  /** Depois de editar o perfil: troca nome, e-mail ou escola sem sair da conta. */
  atualizarCoordenacao: (mudancas: Partial<Omit<Coordenacao, "id_coordenacao">>) => void;
  /**
   * O plano da escola (conta/perfil.php): null para a equipe do sistema, a
   * API antiga ou se não deu para ler - aí nada é bloqueado aqui (a API
   * bloqueia do mesmo jeito).
   */
  plano: PlanoDaConta | null;
  /** false enquanto o plano da conta que entrou ainda está sendo lido. */
  planoConferido: boolean;
  /** Depois de assinar, trocar ou cancelar: o plano novo, sem ler o perfil de novo. */
  atualizarPlano: (plano: PlanoDaConta) => void;
  recarregarPlano: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/** Páginas que funcionam sem login (fora do grupo (painel)). */
const ROTAS_PUBLICAS = ["/", "/login", "/cadastro", "/downloads", "/demo", "/contato"];

/** Sessão salva no navegador, descartando a que já venceu. */
function sessaoSalvaValida(): Coordenacao | null {
  const token = Api.obterToken();
  const coordenacao = Api.obterCoordenacao();
  if (!token || !coordenacao) return null;
  if (tokenExpirado(token, Date.now())) {
    Api.encerrarSessao();
    return null;
  }
  return coordenacao;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [coordenacao, setCoordenacao] = useState<Coordenacao | null>(null);
  const [carregando, setCarregando] = useState(true);
  const router = useRouter();
  const jaExpirou = useRef(false);
  const [plano, setPlano] = useState<PlanoDaConta | null>(null);
  // Conta da qual o plano já foi lido (outra conta no mesmo navegador lê de novo).
  const [planoDaConta, setPlanoDaConta] = useState<number | null>(null);
  const idConta = coordenacao?.id_coordenacao ?? null;
  const equipeDoSistema = !!coordenacao?.administrador;

  const recarregarPlano = useCallback(async () => {
    if (idConta === null || equipeDoSistema) return;
    const resposta = await Api.perfil({ segundoPlano: true });
    if (resposta.naoAutenticado) return;
    // Sem resposta (rede), fica o que já se sabia.
    if (resposta.sucesso) setPlano(resposta.dados?.plano ?? null);
    setPlanoDaConta(idConta);
  }, [idConta, equipeDoSistema]);

  // Depois de entrar (ou ao abrir o site já logado), antes de mostrar o
  // painel: a escola bloqueada vai direto para o plano ou para o aviso.
  useEffect(() => {
    if (idConta === null || equipeDoSistema) return;
    void recarregarPlano();
  }, [idConta, equipeDoSistema, recarregarPlano]);

  // Voltando para a aba (ex.: depois de pagar na página do Asaas), o plano é lido de novo.
  useEffect(() => {
    if (idConta === null || equipeDoSistema) return;
    function aoVoltar() {
      if (document.visibilityState === "visible") void recarregarPlano();
    }
    document.addEventListener("visibilitychange", aoVoltar);
    return () => document.removeEventListener("visibilitychange", aoVoltar);
  }, [idConta, equipeDoSistema, recarregarPlano]);

  // Qualquer chamada que receba o 403 da escola bloqueada: bloqueia já e confere no perfil.
  useEffect(() => {
    Api.definirCallbackAssinaturaNecessaria((dados, mensagem) => {
      setPlano((atual) => planoBloqueado(atual, dados, mensagem));
      void recarregarPlano();
    });
    return () => Api.definirCallbackAssinaturaNecessaria(null);
  }, [recarregarPlano]);

  useEffect(() => {
    // Sem a checagem do "exp", uma sessão de ontem abria o painel com o
    // nome da pessoa e erro em todas as telas até alguma chamada voltar 401.
    setCoordenacao(sessaoSalvaValida());
    setCarregando(false);
  }, []);

  function login(dados: Coordenacao & { token: string }) {
    jaExpirou.current = false;
    Api.iniciarSessao(dados);
    setCoordenacao(dados);
  }

  function logout() {
    // Encerra a sessão também na API (o aparelho sai de "Dispositivos
    // conectados"). O token é lido antes de ser apagado logo abaixo, e um
    // 401 dessa chamada não pode virar "Sua sessão expirou".
    jaExpirou.current = true;
    void Api.sair();
    Api.encerrarSessao();
    setCoordenacao(null);
    setPlano(null);
    setPlanoDaConta(null);
    router.replace("/login");
  }

  function atualizarCoordenacao(mudancas: Partial<Omit<Coordenacao, "id_coordenacao">>) {
    if (!coordenacao) return;
    const nova = { ...coordenacao, ...mudancas };
    Api.atualizarCoordenacaoSalva(nova);
    setCoordenacao(nova);
  }

  useEffect(() => {
    // Sem isso, um token ausente/expirado (ex.: sessão de um dia
    // anterior ainda salva no localStorage) fazia cada chamada da API
    // devolver "naoAutenticado", mas nada limpava a sessão nem tirava o
    // usuário da tela - ele ficava preso vendo mensagens de erro em
    // todo painel, achando que estava logado (o nome dele continuava
    // aparecendo na sidebar). Qualquer resposta "naoAutenticado" agora
    // encerra a sessão de verdade e manda pro login.
    function expirar() {
      if (jaExpirou.current) return;
      jaExpirou.current = true;
      Api.encerrarSessao();
      setCoordenacao(null);
      setPlano(null);
      setPlanoDaConta(null);
      router.replace("/login?motivo=expirada");
    }
    Api.definirCallbackSessaoExpirada(expirar);

    // Aba que ficou aberta: ao voltar para ela depois do vencimento do
    // token, sai na hora em vez de esperar a próxima chamada falhar. Nas
    // páginas públicas (downloads, login) só limpa a sessão, sem desviar.
    function aoVoltarParaAba() {
      const token = Api.obterToken();
      if (document.visibilityState !== "visible" || !token || !tokenExpirado(token, Date.now())) return;
      if (ROTAS_PUBLICAS.includes(window.location.pathname)) {
        Api.encerrarSessao();
        setCoordenacao(null);
      } else {
        expirar();
      }
    }
    document.addEventListener("visibilitychange", aoVoltarParaAba);
    return () => {
      Api.definirCallbackSessaoExpirada(null);
      document.removeEventListener("visibilitychange", aoVoltarParaAba);
    };
  }, [router]);

  return (
    <AuthContext.Provider
      value={{
        coordenacao,
        carregando,
        autenticado: !!coordenacao,
        login,
        logout,
        atualizarCoordenacao,
        plano: equipeDoSistema ? null : plano,
        planoConferido: idConta === null || equipeDoSistema || planoDaConta === idConta,
        atualizarPlano: setPlano,
        recarregarPlano,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const contexto = useContext(AuthContext);
  if (!contexto) throw new Error("useAuth precisa estar dentro de <AuthProvider>");
  return contexto;
}
