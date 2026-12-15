// Formatos de resposta e entidades da BioFrequenciaApi.
// Espelha exatamente o que cada endpoint PHP devolve (ver helpers/resposta.php
// e os arquivos em BioFrequenciaApi/user, /acompanhamento, /responsavel,
// /notificacao e /digital) - nenhum campo aqui foi inventado.

export interface RespostaApi<T> {
  sucesso: boolean;
  mensagem: string;
  dados: T | null;
  naoAutenticado?: boolean;
}

export type PapelConta = "gestor" | "coordenador";

/**
 * Cargo na escola (migração 010): a função da pessoa, só descritiva. A
 * permissão no sistema é o papel (Gestão ou Coordenação), escolhida por
 * quem aprova - com a sugerida pelo cargo já marcada.
 */
export type CargoNaEscola = "direcao" | "vice_direcao" | "coordenacao" | "secretaria" | "outro";

export const ROTULOS_CARGO: Record<CargoNaEscola, string> = {
  direcao: "Direção",
  vice_direcao: "Vice-direção",
  coordenacao: "Coordenação pedagógica",
  secretaria: "Secretaria",
  outro: "Outro",
};

export const CARGOS_NA_ESCOLA = Object.keys(ROTULOS_CARGO) as CargoNaEscola[];

export const ROTULOS_PAPEL: Record<PapelConta, string> = { gestor: "Gestão", coordenador: "Coordenação" };

/** A mesma sugestão da API: direção e vice-direção ficam com a Gestão. */
export function papelSugeridoPeloCargo(cargo: CargoNaEscola | null | undefined): PapelConta {
  return cargo === "direcao" || cargo === "vice_direcao" ? "gestor" : "coordenador";
}

export interface Coordenacao {
  id_coordenacao: number;
  nome_coordenacao: string;
  email_coordenacao: string;
  /** Vem no login desde a migração 006; sessões salvas antes não têm. */
  nome_escola?: string;
  /** Migração 008: gestão (configura a escola e aprova a equipe) ou coordenação. */
  papel?: PapelConta;
  /** Conta da equipe do sistema (ADMIN_EMAILS na API): vê a tela /admin. */
  administrador?: boolean;
  municipio?: string | null;
}

/** conta/perfil.php e conta/atualizarPerfil.php. */
export interface PerfilConta {
  nome_coordenacao: string;
  email_coordenacao: string;
  nome_escola: string;
  papel?: PapelConta;
  /** Contas de antes da migração 010 ficam sem cargo até alguém informar. */
  cargo?: CargoNaEscola | null;
  municipio?: string | null;
  /** Escola do catálogo da SEDUC: o nome é o oficial e não muda pelo perfil. */
  escola_do_catalogo?: boolean;
  /** E-mail novo de uma troca que espera a confirmação pelo link (o login segue o atual). */
  email_pendente?: string | null;
  /** O plano da escola (só em conta/perfil.php; API antiga: ausente). */
  plano?: PlanoDaConta;
}

/** Quem libera uma conta pendente: a gestão da escola ou a equipe do sistema. */
export type QuemAprova = "gestao" | "equipe";

/** user/addCoord.php: a conta nasce pendente, com o e-mail por confirmar. */
export interface ContaCriada {
  nome_escola: string;
  papel: PapelConta;
  cargo?: CargoNaEscola;
  situacao: SituacaoConta;
  email_verificado: boolean;
  /** O link de confirmação saiu (false: sem provedor de e-mail ou falha no envio). */
  email_enviado: boolean;
  aprovacao: QuemAprova;
}

/** conta/confirmarEmail.php. */
export interface EmailConfirmado {
  finalidade: "cadastro" | "troca_email";
  email: string;
  situacao: SituacaoConta;
  aprovacao: QuemAprova | null;
}

/** Por que o login foi recusado (dados do 403 de user/selectCoord.php). */
export interface LoginRecusado {
  situacao: SituacaoConta | "email_nao_confirmado";
}

/** Preferências da conta como a API guarda (conta/preferencias.php). */
export interface PreferenciasApi {
  tema: "claro" | "escuro" | "sistema";
  sons_ativos: boolean;
  volume_sons: number;
  som_confirmacao: boolean;
  som_notificacao: boolean;
  som_erro: boolean;
}

/** Aparelho conectado à conta (conta/sessoes.php). */
export interface SessaoConectada {
  id_sessao: string;
  cliente: "site" | "app";
  dispositivo: string;
  lembrar: boolean;
  criada_em: string;
  ultimo_acesso: string;
  expira_em: string;
  atual: boolean;
}

export type CategoriaChamado = "duvida" | "problema" | "biometria" | "conta" | "sugestao";
export type StatusChamado = "aberto" | "em_andamento" | "respondido" | "fechado";

export const ROTULOS_CATEGORIA_CHAMADO: Record<CategoriaChamado, string> = {
  duvida: "Dúvida",
  problema: "Problema no sistema",
  biometria: "Biometria e app",
  conta: "Conta e acesso",
  sugestao: "Sugestão",
};

export const ROTULOS_STATUS_CHAMADO: Record<StatusChamado, string> = {
  aberto: "Aberto",
  em_andamento: "Em andamento",
  respondido: "Respondido",
  fechado: "Fechado",
};

/** Chamado de suporte (suporte/listarChamados.php). */
export interface ChamadoSuporte {
  id_chamado: number;
  categoria: CategoriaChamado;
  assunto: string;
  mensagem: string;
  status: StatusChamado;
  resposta: string | null;
  respondido_em: string | null;
  criado_em: string;
  atualizado_em: string;
}

export interface HorarioTurma {
  inicio: string;
  fim: string;
}

export interface Sala {
  id_sala: number;
  nome_sala: string;
  periodo_sala: string;
  /** Horário gravado na turma (null só nas turmas antigas: vale o padrão do período). */
  horario_inicio?: string | null;
  horario_fim?: string | null;
  /** Horário que vale de fato (o da turma ou o padrão do período). */
  horario?: HorarioTurma;
  /**
   * false: turma antiga, com período "Indefinido" e sem horário, que aceita
   * registro das 07:00 às 23:00 até a gestão definir. Ausente (API antiga): definida.
   */
  horario_definido?: boolean;
  total_alunos?: number;
  /** Migração 016: a turma encerrada some das listas do dia a dia (o histórico fica). */
  situacao_sala?: "ativa" | "encerrada";
  encerrada_em?: string | null;
}

/** Situação do aluno pela taxa de entradas atrasadas e saídas antecipadas (user/filtroAluno.php). */
export type StatusAluno = "Regular" | "Perto do limite" | "Acima do limite" | "Crítico" | "Sem dias de aula";
export const STATUS_ALUNO: StatusAluno[] = ["Regular", "Perto do limite", "Acima do limite", "Crítico"];

export interface AlunoFiltro {
  id_aluno: number;
  nome_aluno: string;
  id_sala: number;
  turma: string | null;
  /** Dias com entrada atrasada / saída antecipada na janela da escola (padrão: 30 dias). */
  atrasos: number;
  saidas: number;
  dias_letivos: number;
  taxa_atrasos: number | null;
  taxa_saidas: number | null;
  status: StatusAluno;
}

export interface JanelaIndicadores {
  inicio: string;
  fim: string;
  dias: number;
  dias_letivos?: number;
}

export interface ListaAlunos {
  alunos: AlunoFiltro[];
  pagina_atual: number;
  total_paginas: number;
  total_registros: number;
  janela?: JanelaIndicadores;
  limite?: number;
}

export type TipoAlerta = "atrasos" | "saidas";
export type PrioridadeAlerta = "alta" | "media" | "baixa";

export interface Alerta {
  id_alerta: string;
  id_aluno: number;
  nome_aluno: string;
  id_sala?: number;
  turma: string | null;
  tipo: TipoAlerta;
  prioridade: PrioridadeAlerta;
  motivo: string;
  ocorrencias: number;
  dias_letivos: number;
  taxa: number | null;
  dta_referencia: string;
  nivel?: number;
  nivel_rotulo?: string;
}

export interface ListaAlertas {
  alertas: Alerta[];
  total: number;
  limite?: number;
  janela?: JanelaIndicadores;
}

/** Um mês do gráfico do dashboard: dias distintos com registro, só em dia letivo. */
export interface EvolucaoMensal {
  mes: string;
  atrasos: number;
  saidas: number;
  dias_letivos: number;
  pontualidade: number | null;
}

export interface TurmaResumo {
  id_sala: number;
  nome_sala: string;
  periodo_sala?: string;
  total_alunos: number;
  atrasos: number;
  saidas: number;
  pontualidade: number | null;
}

export interface SituacaoDia {
  letivo: boolean;
  motivo: string | null;
}

export interface Dashboard {
  mes: string;
  hoje: { data: string } & SituacaoDia;
  /** % dos dias de aula do mês sem entrada atrasada; null antes do primeiro dia de aula. */
  pontualidade: number | null;
  pontualidade_anterior: number | null;
  delta_pontualidade: number | null;
  dias_letivos_mes: number;
  aluno_dias_mes: number;
  total_alunos: number;
  atrasos_mes: number;
  delta_atrasos: number;
  saidas_mes: number;
  delta_saidas: number;
  alertas_ativos: number;
  alertas_alta_prioridade: number;
  alunos_acima_limite: number;
  responsaveis_avisados_mes: number;
  contatos_pendentes: number;
  limite_alerta: number;
  janela_alerta_dias: number;
  evolucao_mensal: EvolucaoMensal[];
  turmas: TurmaResumo[];
  /** Registros antigos num fim de semana, feriado ou dia sem aula: não entram nas contas. */
  fora_do_calendario: number;
  prioridade_lista: Alerta[];
  /** Migração 016: está na hora de a gestão encerrar este ano letivo (só para a gestão). */
  lembrete_ano_letivo?: { ano: number } | null;
}

export type TipoRegistro = "atraso" | "saida";
/** O que pode ser cancelado (registro/remover.php, migração 012). */
export type TipoCancelavel = TipoRegistro | "presenca";

/**
 * Cancelamento (exclusão lógica, migração 012): o registro errado fica, com
 * quem cancelou, quando e o motivo, e sai das contas. pode_cancelar diz se
 * esta conta pode cancelá-lo (a gestão, ou quem registrou nos primeiros
 * minutos).
 */
export interface SituacaoCancelamento {
  cancelado?: boolean;
  cancelado_em?: string | null;
  cancelado_por?: string | null;
  motivo_cancelamento?: string | null;
  pode_cancelar?: boolean;
}
export type OrigemAtraso = "manual" | "presenca" | "ocorrencia";

export interface RegistroEvento extends SituacaoCancelamento {
  id: number;
  data: string;
  motivo: string | null;
  justificado: boolean;
  observacao: string | null;
  origem?: OrigemAtraso | null;
  retirado_por?: string | null;
  registrado_por?: string | null;
  /** Migração 016: a turma em que o registro aconteceu (o aluno pode ter mudado de turma depois). */
  nome_sala?: string | null;
}

/** O aluno na janela de alerta da escola (o mesmo número que decide o aviso ao responsável). */
export interface IndicadorAluno {
  dias_letivos: number;
  atrasos: number;
  saidas: number;
  taxa_atrasos: number | null;
  taxa_saidas: number | null;
  prioridade_atrasos: PrioridadeAlerta | null;
  prioridade_saidas: PrioridadeAlerta | null;
  ultimo_atraso: string | null;
  ultima_saida: string | null;
  situacao: StatusAluno;
  limite: number;
  minimo: number;
  janela_dias: number;
}

export interface HistoricoAluno {
  aluno: {
    id_aluno: number;
    nome_aluno: string;
    id_sala?: number;
    nome_sala: string | null;
    periodo_sala?: string | null;
    horario_inicio?: string | null;
    horario_fim?: string | null;
    /** Responsável que autorizou o uso da biometria (null: sem consentimento). */
    consentimento_responsavel: string | null;
    consentimento_em: string | null;
    /** Biometria facial cadastrada pelo app (null: não cadastrada). */
    facial_atualizada_em: string | null;
    facial_amostras: number | null;
    digitais: number;
    /** Migração 014: quem saiu da escola continua com a ficha aberta. */
    situacao_aluno?: SituacaoAluno;
    saiu_em?: string | null;
    /** Migração 016: a turma do aluno pode ter sido encerrada. */
    situacao_sala?: "ativa" | "encerrada";
    /** Para o formulário "Editar cadastro" (migração 016). */
    dta_nasc_aluno?: string | null;
    genero_aluno?: string;
  };
  periodo: { inicio: string; fim: string };
  atrasos: RegistroEvento[];
  saidas: RegistroEvento[];
  /** Migração 016: a turma de cada ano letivo, da mais recente para a mais antiga. */
  matriculas?: MatriculaAluno[];
  indicador: IndicadorAluno | null;
  /** Só a gestão restaura um registro cancelado. */
  pode_restaurar?: boolean;
}

/** registro/listar.php: entradas atrasadas e saídas antecipadas de um dia. */
export interface RegistroDoDia extends SituacaoCancelamento {
  tipo: TipoRegistro;
  id: number;
  id_aluno: number;
  nome_aluno: string;
  id_sala: number;
  nome_sala: string;
  momento: string;
  motivo: string | null;
  justificado: boolean;
  observacao: string | null;
  origem: OrigemAtraso | null;
  retirado_por: string | null;
  registrado_por: string | null;
}

export interface RegistrosDoDia {
  data: string;
  dia: SituacaoDia;
  registros: RegistroDoDia[];
  atrasos: number;
  saidas: number;
  presentes: number;
  total_alunos: number;
  pode_restaurar?: boolean;
}

/** registro/historicoCorrecoes.php: cada cancelamento e restauração (só a gestão vê). */
export interface ResumoRegistroAuditado {
  momento: string | null;
  motivo: string | null;
  detalhe: string | null;
  cancelado: boolean;
  motivo_cancelamento: string | null;
}

export interface CorrecaoRegistro {
  id_auditoria: number;
  tipo: TipoCancelavel;
  id_registro: number;
  id_aluno: number;
  nome_aluno: string;
  nome_sala: string | null;
  acao: "cancelar" | "restaurar";
  motivo: string | null;
  feito_em: string;
  feito_por: string;
  registrado_por: string | null;
  antes: ResumoRegistroAuditado;
  depois: ResumoRegistroAuditado;
}

export interface HistoricoCorrecoes {
  correcoes: CorrecaoRegistro[];
  pagina: number;
  total_registros: number;
  total_paginas: number;
}

/** O que os avisos aos responsáveis fizeram depois de um registro. */
export interface ResumoAviso {
  responsaveis?: number;
  enviados?: number;
  na_fila?: number;
  falhas?: number;
  sem_contato?: number;
  ja_avisado?: boolean;
  sem_responsavel?: boolean;
}

export interface AvisosDoRegistro {
  registro: ResumoAviso | null;
  limite: Partial<Record<TipoAlerta, ResumoAviso>> | [];
}

export type MetodoPresenca = "facial" | "digital" | "manual";

export const ROTULOS_METODO_PRESENCA: Record<MetodoPresenca, string> = {
  facial: "Reconhecimento facial",
  digital: "Digital",
  manual: "Manual",
};

/** presenca/listar.php: quem está presente num dia e quem ainda não foi registrado. */
export interface PresencasDoDia {
  data: string;
  total_alunos: number;
  presentes: {
    id_aluno: number;
    nome_aluno: string;
    id_sala: number;
    nome_sala: string;
    id_presenca: number;
    registrada_em: string;
    metodo: MetodoPresenca;
    registrado_por?: string | null;
    /** A gestão, ou quem registrou (no mesmo dia), pode cancelar (migração 012). */
    pode_cancelar?: boolean;
  }[];
  ausentes: { id_aluno: number; nome_aluno: string; id_sala: number; nome_sala: string }[];
}

export const PERIODOS_SALA = ["Matutino", "Vespertino", "Noturno", "Integral", "Indefinido"] as const;
/** Os períodos que uma turma pode gravar: "Indefinido" só sobra nas turmas antigas. */
export const PERIODOS_COM_HORARIO = ["Matutino", "Vespertino", "Noturno", "Integral"] as const;

export const CANAIS_ACOMPANHAMENTO = [
  "Ligação para responsável",
  "Mensagem pelo aplicativo",
  "Reunião presencial",
  "Comunicado por escrito",
] as const;
export type CanalAcompanhamento = (typeof CANAIS_ACOMPANHAMENTO)[number];

export interface Acompanhamento {
  id_acompanhamento: number;
  id_aluno: number;
  nome_aluno: string;
  nome_sala: string | null;
  canal: CanalAcompanhamento;
  observacao: string | null;
  data_registro: string;
  nome_coordenacao: string;
}

export interface ListaAcompanhamento {
  registros: Acompanhamento[];
  pagina_atual: number;
  total_paginas: number;
  total_registros: number;
}

// Valores aceitos pelo banco (restrição chk_genero_responsavel). O site
// oferecia "Outro", que o banco recusava (erro 500 no cadastro).
export const GENEROS_RESPONSAVEL = ["Feminino", "Masculino", "Indefinido"] as const;
export const ROTULOS_GENERO_RESPONSAVEL: Record<(typeof GENEROS_RESPONSAVEL)[number], string> = {
  Feminino: "Feminino",
  Masculino: "Masculino",
  Indefinido: "Outro / prefere não informar",
};

/** Por onde o responsável prefere receber os avisos (migração 008). */
export type CanalResponsavel = "whatsapp" | "email" | "ambos";
export const ROTULOS_CANAL_RESPONSAVEL: Record<CanalResponsavel, string> = {
  whatsapp: "WhatsApp",
  email: "E-mail",
  ambos: "WhatsApp e e-mail",
};
export const PARENTESCOS_SUGERIDOS = ["Mãe", "Pai", "Avó", "Avô", "Tia", "Tio", "Irmã", "Irmão", "Responsável legal"] as const;

export interface Responsavel {
  id_responsavel: number;
  nome_responsavel: string;
  /** Mascarado nas listas ("***.***.278-**"); inteiro só na busca por CPF e em Api.revelarCpf. */
  cpf_responsavel: string;
  telefone_responsavel: string;
  email_responsavel: string | null;
  /** Opcional: null quando não informado. */
  genero_responsavel: (typeof GENEROS_RESPONSAVEL)[number] | null;
  canal_preferido?: CanalResponsavel;
  /** Parentesco com o aluno da tela (é do vínculo, não da pessoa). */
  parentesco?: string | null;
}

/** responsavel/buscarResponsavelPorCpf.php: com os alunos desta escola que já acompanha. */
export interface ResponsavelEncontrado extends Responsavel {
  alunos: { id_aluno: number; nome_aluno: string; nome_sala: string; parentesco: string | null }[];
}

/** responsavel/listarDaEscola.php. */
export interface ResponsavelDaEscola extends Responsavel {
  alunos: { id_aluno: number; nome_aluno: string; id_sala: number; nome_sala: string; parentesco: string | null }[];
}

export interface ResponsaveisDaEscola {
  responsaveis: ResponsavelDaEscola[];
  sem_responsavel: { id_aluno: number; nome_aluno: string; id_sala: number; nome_sala: string }[];
}

// "erro": o envio pelo WhatsApp ou pelo e-mail do BioFrequência falhou.
export type StatusNotificacao = "pendente" | "enviada" | "erro";

export interface Notificacao {
  id_notificacao: number;
  id_aluno: number;
  nome_aluno: string;
  id_responsavel: number;
  nome_responsavel: string;
  telefone_responsavel: string;
  email_responsavel: string | null;
  mensagem: string;
  status_notificacao: StatusNotificacao;
  data_envio_notificacao: string | null;
  canal?: string | null;
  nivel_alerta?: number | null;
  /** registro_atraso, registro_saida, limite_atrasos, limite_saidas (migração 008) ou manual (enviada pela coordenação). */
  tipo_aviso?: string | null;
  /** Quando a mensagem foi criada (migração 011; antes disso, vazio). */
  criado_em?: string | null;
  assunto?: string | null;
  id_coordenacao?: number | null;
  /** Quem da coordenação enviou; vazio = aviso automático. */
  enviado_por?: string | null;
  /** Por que o provedor recusou (migração 012), sem o contato nem o texto. */
  erro_envio?: string | null;
  /** Enviada: "sistema" (o provedor aceitou) ou "manual" (a coordenação avisou por fora e confirmou). */
  forma_envio?: "sistema" | "manual" | null;
  /** Por onde saiu: o e-mail dos avisos ou "sistema" (WhatsApp do BioFrequência). */
  remetente_envio?: string | null;
  confirmado_por?: string | null;
  confirmado_em?: string | null;
  /** Quem da escola clicou "Enviar" (ou "Tentar de novo") e quando (migração 026; API antiga: ausente). */
  envio_manual_por?: string | null;
  envio_manual_em?: string | null;
}

/** notificacao/reenviar.php: o resultado do "Enviar" / "Tentar de novo". */
export interface ResultadoReenvio {
  id_notificacao: number;
  status: StatusNotificacao;
  erro?: string | null;
  enviado_por?: string | null;
  enviado_em?: string | null;
}

// ---------------------------------------------------------------- mensagens da coordenação
// notificacao/modelos.php, contatos.php, previa.php, enviar.php e reenviar.php.

export type CanalMensagem = "whatsapp" | "email";

export interface ModeloMensagem {
  chave: string;
  titulo: string;
  texto: string;
}

export interface ProvedoresMensagem {
  whatsapp: boolean;
  email: boolean;
}

export interface ModelosMensagem {
  modelos: ModeloMensagem[];
  variaveis: { variavel: string; descricao: string }[];
  maximo: number;
  provedores: ProvedoresMensagem;
}

export interface ContatoResponsavel {
  id_responsavel: number;
  nome: string;
  parentesco: string | null;
  telefone: string;
  email: string | null;
  canal_preferido: string | null;
  whatsapp: boolean;
  email_disponivel: boolean;
  sugeridos: CanalMensagem[];
}

export interface ContatosDoAluno {
  aluno: { id_aluno: number; nome: string; turma: string };
  responsaveis: ContatoResponsavel[];
  provedores: ProvedoresMensagem;
  /** Migração 019 (API antiga: ausente). false: plano Básico, os avisos automáticos esperam o "Enviar" da escola. */
  envio_automatico?: boolean;
  motivo_envio_manual?: { codigo: string; texto: string } | null;
}

export interface DestinoMensagem {
  id_responsavel: number;
  canal: CanalMensagem;
}

/** Como a mensagem sai: pelo canal do BioFrequência, ou fica pendente (canal ainda não disponível). */
export type ComoSaiMensagem = "biofrequencia" | "indisponivel";

export interface EnvioPrevisto {
  id_responsavel: number;
  nome: string;
  parentesco: string | null;
  canal: CanalMensagem;
  contato: string;
  assunto: string | null;
  mensagem: string;
  /** O que o envio acrescenta no fim (quem enviou, como responder, o SAIR do WhatsApp). API antiga: ausente. */
  rodape?: string;
  /** Valores antigos, mantidos para o desktop e o tablet já publicados. */
  como: "automatico" | "fila";
  /** API antiga: ausente. */
  saida?: ComoSaiMensagem;
}

export interface ResultadoEnvioMensagem {
  id_notificacao: number;
  id_responsavel: number;
  nome: string;
  canal: CanalMensagem;
  contato: string;
  status: StatusNotificacao;
  /** O mesmo envio já tinha sido feito (a chave repetiu): nada saiu de novo. */
  repetido: boolean;
  /** Por que o envio falhou (quando falhou). */
  erro?: string | null;
}

export interface EnvioDeMensagem {
  resultados: ResultadoEnvioMensagem[];
  resumo: { enviadas: number; pendentes: number; erros: number; repetidas: number };
}

export interface ListaNotificacoes {
  notificacoes: Notificacao[];
  pagina_atual: number;
  total_paginas: number;
  total_registros: number;
}

export interface CheckinPendente {
  id_checkin: number;
  id_aluno: number;
  nome_aluno: string;
  nome_sala: string | null;
  tipo: "entrada" | "atraso" | string;
  metodo: string;
  data_checkin: string;
}

export const GENEROS_ALUNO = ["Feminino", "Masculino"] as const;

/** Ocorrência enviada pelo app do aluno, aguardando decisão da coordenação. */
export interface Ocorrencia {
  id_ocorrencia: number;
  id_aluno: number;
  nome_aluno: string;
  turma: string | null;
  tipo: "falta" | "atraso";
  motivo: string | null;
  observacao: string | null;
  responsavel_ciente: boolean;
  status: "pendente" | "aprovado" | "rejeitado";
  criado_em: string;
  revisado_em: string | null;
  revisado_por: string | null;
  observacao_revisao: string | null;
}

/** escola/buscar.php: escola do catálogo da SEDUC, para o cadastro. */
export interface EscolaCatalogo {
  id_escola: number;
  nome_escola: string;
  codigo_cie: number;
  municipio: string | null;
  bairro: string | null;
  endereco: string | null;
  numero: string | null;
  diretoria_ensino: string | null;
  /** A escola já usa o sistema: a conta nova precisa da aprovação da gestão. */
  tem_gestao: boolean;
}

export interface ConfiguracaoEscola {
  tolerancia_minutos: number;
  limite_alerta_percentual: number;
  minimo_ocorrencias_alerta: number;
  janela_alerta_dias: number;
  intervalo_aviso_dias: number;
  /** Avisos automáticos, um por tipo (migração 011). */
  aviso_entrada_atrasada: boolean;
  aviso_saida_antecipada: boolean;
  aviso_limite_atrasos: boolean;
  aviso_limite_saidas: boolean;
  /** As duas chaves de antes (algum tipo de limite / de registro ligado): só leitura aqui. */
  aviso_automatico: boolean;
  aviso_cada_registro: boolean;
  atraso_pela_presenca: boolean;
  /** Resumo às famílias (migração 014): toda segunda (semanal), todo dia 1º (mensal) ou nenhum. */
  resumo_periodico?: FrequenciaResumo;
}

export type FrequenciaResumo = "desligado" | "semanal" | "mensal";

export const ROTULOS_RESUMO: Record<FrequenciaResumo, string> = {
  semanal: "Toda semana (segunda-feira, da semana anterior)",
  mensal: "Todo mês (dia 1º, do mês anterior)",
  desligado: "Não mandar resumo",
};

/**
 * Situação do aluno na escola (migrações 014 e 016): quem saiu some das
 * listas, com o histórico guardado.
 */
export type SituacaoAluno = "ativo" | "concluiu" | "transferido" | "abandonou";

export const ROTULOS_SITUACAO_ALUNO: Record<SituacaoAluno, string> = {
  ativo: "Na escola",
  concluiu: "Concluiu",
  transferido: "Transferido(a)",
  abandonou: "Deixou a escola",
};

/** Como terminou a matrícula do ano (migração 016). */
export type ResultadoMatricula = "aprovado" | "reprovado" | "concluiu" | "transferido" | "abandonou" | "remanejado";

export const ROTULOS_RESULTADO_MATRICULA: Record<ResultadoMatricula, string> = {
  aprovado: "Aprovado(a)",
  reprovado: "Repetiu o ano",
  concluiu: "Concluiu",
  transferido: "Transferido(a)",
  abandonou: "Deixou a escola",
  remanejado: "Mudou de turma",
};

/** Em que turma o aluno esteve num ano letivo; fim null = a matrícula de agora. */
export interface MatriculaAluno {
  ano_letivo: number;
  id_sala: number;
  nome_sala: string;
  inicio: string;
  fim: string | null;
  resultado: ResultadoMatricula | null;
}

/** user/atualizarAluno.php: o cadastro salvo (o nome já em maiúsculas). */
export interface AlunoAtualizado {
  id_aluno: number;
  nome_aluno: string;
  id_sala: number;
  nome_sala: string;
  dta_nasc_aluno: string | null;
  genero_aluno: string;
}

/** O que a escola tem sobre o aluno: o cadastro com histórico não pode ser excluído (user/excluirAluno.php, 409). */
export type HistoricoDoCadastro = Record<string, number>;

/** escola/anoLetivo.php: as turmas ATIVAS com os alunos ativos, para encerrar o ano. */
export interface TurmaDoAnoLetivo {
  id_sala: number;
  nome_sala: string;
  periodo_sala: string | null;
  alunos: { id_aluno: number; nome_aluno: string }[];
  /** Só o preenchimento inicial: a próxima série com a mesma letra, "concluiu" na última, ou null. */
  sugestao?: { destino: number | "concluiu" | null; motivo: string };
}

export interface DadosAnoLetivo {
  turmas: TurmaDoAnoLetivo[];
  ex_alunos: number;
  /** Migração 016 (APIs antigas não mandam). */
  encerradas?: number;
  ano_atual?: number;
  ano_letivo_encerrado?: number | null;
  /** O ano que o encerramento fecha e o ano novo (sempre o seguinte: a API não aceita outro). */
  ano_a_encerrar?: number;
  ano_novo?: number;
  lembrete?: boolean;
}

/** O que acontece com uma turma ou um aluno no fim do ano: fica, passa para outra turma ou sai. */
export type DestinoAnoLetivo = "manter" | "concluiu" | "transferido" | "abandonou" | number;

export interface ResultadoAnoLetivo {
  movidos: number;
  sairam: number;
  biometrias_apagadas: number;
  reprovados?: number;
  turmas_encerradas?: number;
  ano_novo?: number;
}

/** escola/encerrarAnoLetivo.php: o que a gestão confirmou. */
export interface PedidoEncerramento {
  ano_novo?: number;
  turmas: { id_sala: number; destino: DestinoAnoLetivo }[];
  /** resultado "reprovado": repetiu o ano (fica na turma, ou vai para outra turma da mesma série). */
  excecoes: { id_aluno: number; destino: DestinoAnoLetivo; resultado?: "aprovado" | "reprovado" }[];
  /** Encerra as turmas que tinham alunos e ficaram sem nenhum (a da série inicial costuma receber alunos novos). */
  encerrar_turmas_vazias?: boolean;
}

export interface ExAluno {
  id_aluno: number;
  nome_aluno: string;
  turma: string | null;
  situacao: Exclude<SituacaoAluno, "ativo">;
  saiu_em: string | null;
}

export interface ListaExAlunos {
  alunos: ExAluno[];
  pagina_atual: number;
  total_paginas: number;
  total_registros: number;
}

export type TipoCalendario = "sem_aula" | "aula_extra";

export interface ItemCalendario {
  id_calendario: number;
  data_inicio: string;
  data_fim: string;
  tipo: TipoCalendario;
  descricao: string;
}

/** escola/configuracao.php: a tela Escola. */
export interface DadosEscola {
  escola: {
    id_escola: number;
    nome_escola: string;
    nome_oficial: string | null;
    codigo_cie: number | null;
    codigo_inep: string | null;
    rede: string | null;
    diretoria_ensino: string | null;
    municipio: string | null;
    distrito: string | null;
    endereco: string | null;
    numero: string | null;
    complemento: string | null;
    bairro: string | null;
    cep: string | null;
  };
  configuracao: ConfiguracaoEscola;
  padroes: ConfiguracaoEscola;
  faixas: Record<string, [number, number]>;
  horario_padrao: Record<string, HorarioTurma>;
  turmas: (Sala & { horario: HorarioTurma; total_alunos: number })[];
  ano: number;
  calendario: ItemCalendario[];
  feriados: { data: string; nome: string; dia_da_semana: number }[];
  hoje: { data: string } & SituacaoDia;
  papel: PapelConta;
  pode_editar: boolean;
  /** Contato da escola com os responsáveis (migração 012): vai nas mensagens. */
  contato?: ContatoEscola;
}

export interface ContatoEscola {
  email: string | null;
  /** Só os dígitos, com DDD. */
  telefone: string | null;
  atualizado_em: string | null;
  atualizado_por: string | null;
}

/** admin/diagnosticoEnvio.php: o que está configurado e o último erro de cada canal (sem segredos). */
export interface DiagnosticoEnvio {
  email: { configurado: boolean; provedor: string | null; dominio_remetente: string | null };
  /** A conta de e-mail dos avisos às famílias (API antiga: ausente). separado false: usa a mesma da conta. */
  email_avisos?: { configurado: boolean; separado: boolean; dominio_remetente: string | null };
  /** webhook: o SAIR dos responsáveis é recebido (API antiga: ausente). */
  whatsapp: { configurado: boolean; modelo: boolean; webhook?: boolean };
  avisos: { canal: "email" | "whatsapp"; nivel: "erro" | "aviso" | "info"; texto: string }[];
  ultimos_30_dias: Record<
    "email" | "whatsapp",
    { enviadas: number; avisadas_por_fora: number; pendentes: number; erros: number; ultimo_erro: string | null; ultimo_erro_em: string | null }
  >;
  dominio?: { situacao: string; texto: string };
}

// ---------------------------------------------------------------- envio de avisos da escola
// escola/canais.php: os avisos saem pelo número e pelo e-mail do BioFrequência.

export type TipoCanalEnvio = "email" | "whatsapp";

export interface CanaisDeEnvio {
  /** O canal do BioFrequência está configurado no servidor (vale para todas as escolas). */
  canais: Record<TipoCanalEnvio, boolean>;
  /** false: plano Básico, os avisos esperam em Notificações o "Enviar" da escola. */
  envio_automatico: boolean;
  motivo_envio_manual: { codigo: string; texto: string } | null;
  plano_efetivo: PlanoEscola;
  cobranca_ativa: boolean;
  /** O e-mail de contato da escola: vai como "responder para". */
  email_respostas: string | null;
  pode_editar: boolean;
}

export type SituacaoConta = "pendente" | "ativo" | "recusado" | "desativado";
export type AcaoEquipe = "aprovar" | "recusar" | "desativar" | "reativar" | "tornar_gestor" | "tornar_coordenador";

export interface MembroEquipe {
  id_coordenacao: number;
  nome_coordenacao: string;
  email_coordenacao?: string;
  papel: PapelConta;
  cargo?: CargoNaEscola | null;
  situacao: SituacaoConta;
  /** A aprovação só libera depois que a pessoa confirma o e-mail (migração 009). */
  email_verificado?: boolean;
  criado_em?: string | null;
  aprovado_em?: string | null;
  voce: boolean;
}

/** admin/resumo.php. */
export interface ResumoSistema {
  escolas_catalogo: number;
  escolas_em_uso: number;
  escolas_fora_catalogo: number;
  contas_ativas: number;
  /** Pendentes que já confirmaram o e-mail: as que dá para aprovar. */
  contas_pendentes: number;
  /** Pendentes que ainda não abriram o link do e-mail. */
  contas_sem_email: number;
  alunos: number;
  turmas: number;
  atrasos_mes: number;
  saidas_mes: number;
  presencas_mes: number;
  chamados_abertos: number;
  avisos_pendentes: number;
  catalogo: { versao: string; total: number; importado_em: string } | null;
  catalogo_versao_atual: string;
  administradores: number;
}

export interface EscolaAdmin {
  id_escola: number;
  nome_escola: string;
  codigo_cie: number | null;
  municipio: string | null;
  diretoria_ensino: string | null;
  bairro: string | null;
  contas_ativas: number;
  contas_pendentes: number;
  turmas: number;
  alunos: number;
}

export interface ContaAdmin {
  id_coordenacao: number;
  nome_coordenacao: string;
  email_coordenacao: string;
  papel: PapelConta;
  cargo?: CargoNaEscola | null;
  situacao: SituacaoConta;
  criado_em: string | null;
  id_escola: number;
  nome_escola: string;
  municipio: string | null;
  ultimo_acesso: string | null;
  administrador: boolean;
  email_verificado: boolean;
  /** A escola já tem gestão ativa (sem ela, quem for aprovado vira a gestão). */
  escola_tem_gestao?: boolean;
}

export interface ChamadoAdmin extends ChamadoSuporte {
  nome_coordenacao: string;
  email_coordenacao: string;
  nome_escola: string;
}

/** Listas paginadas da tela /admin. */
export interface ListaPaginada {
  pagina_atual: number;
  total_paginas: number;
  total_registros: number;
}

/** Mensagem do formulário de contato da página inicial (admin/contatos.php, migração 017). */
export interface ContatoComercial {
  id_contato: number;
  nome: string;
  email: string;
  /** Só os dígitos (10 ou 11). */
  telefone: string | null;
  escola: string | null;
  cargo: string | null;
  mensagem: string;
  criado_em: string;
  /** null: ainda não lida (conta em "novos"). */
  lido_em: string | null;
  /** Nome da conta da equipe que marcou como lida. */
  lido_por: string | null;
}

export interface ListaContatos extends ListaPaginada {
  contatos: ContatoComercial[];
  /** Quantas ainda não foram lidas, em todas as páginas. */
  novos: number;
}

// ---------------------------------------------------------------------------
// Importação de turmas e alunos por planilha (importacao/*.php na API)

/**
 * nova/novo: vai ser cadastrada; completar: o aluno já existe na turma sem data
 * de nascimento (veio da planilha de entradas e saídas) e ganha a data e o gênero;
 * existente: a escola já tem (fica como está); erro: não entra.
 */
export type SituacaoTurmaImportada = "nova" | "existente" | "erro";
export type SituacaoAlunoImportado = "novo" | "completar" | "existente" | "erro";

export interface TurmaImportada {
  linha: number;
  nome: string;
  periodo: string | null;
  inicio: string | null;
  fim: string | null;
  situacao: SituacaoTurmaImportada;
  erros: string[];
  avisos: string[];
}

export interface ResponsavelImportado {
  nome: string;
  cpf: string;
  telefone: string;
  email: string | null;
  parentesco: string | null;
  canal: CanalResponsavel;
  /** novo/reaproveitar: cadastrado; vincular: já está na escola; mesmo: o de outra linha (irmãos). */
  situacao?: "novo" | "reaproveitar" | "vincular" | "mesmo";
}

export interface AlunoImportado {
  linha: number;
  nome: string;
  turma: string;
  /** aaaa-mm-dd */
  nascimento: string | null;
  genero: string | null;
  responsavel: ResponsavelImportado | null;
  situacao: SituacaoAlunoImportado;
  erros: string[];
  avisos: string[];
}

export interface ResumoImportacao {
  turmas_novas: number;
  turmas_existentes: number;
  turmas_com_erro: number;
  alunos_novos: number;
  alunos_completados: number;
  alunos_existentes: number;
  alunos_com_erro: number;
  responsaveis_novos: number;
  responsaveis_vinculados: number;
}

export interface PreviaImportacao {
  arquivo: { nome: string; hash: string };
  avisos: string[];
  /** false quando alguma linha tem erro (a confirmação recusa) ou não há nada novo. */
  pode_importar?: boolean;
  turmas: TurmaImportada[];
  alunos: AlunoImportado[];
  resumo: ResumoImportacao;
}

export interface ResultadoImportacao {
  turmas_criadas: number;
  alunos_criados: number;
  alunos_completados: number;
  responsaveis_criados: number;
  vinculos_criados: number;
  resumo: ResumoImportacao;
}

// ---------------------------------------------------------------- importação de entradas e saídas
// Entradas atrasadas e saídas antecipadas anotadas no Excel sem internet
// (registro/previaImportacao.php e confirmarImportacao.php).

/**
 * nova: vai ser registrada; cadastro: linha só com o nome e a turma de um aluno que a
 * escola ainda não tem (cadastra o aluno); existente: já está no sistema (fica como
 * está); erro: não entra.
 */
export type SituacaoOcorrenciaImportada = "nova" | "cadastro" | "existente" | "erro";

export interface OcorrenciaImportada {
  linha: number;
  /** A aba da planilha (a importação lê a aba Ocorrências e a aba Alunos). */
  aba: string | null;
  situacao: SituacaoOcorrenciaImportada;
  id_aluno: number | null;
  aluno: string;
  turma: string;
  /** O aluno não existe na escola: é cadastrado (sem data de nascimento). */
  aluno_novo: boolean;
  /** A turma do aluno novo também é nova. */
  turma_nova: boolean;
  data: string | null;
  hora: string | null;
  tipo: "atraso" | "saida" | null;
  motivo: string | null;
  justificado: boolean;
  observacao: string | null;
  retirado_por: string | null;
  erros: string[];
  avisos: string[];
}

export interface ResumoOcorrenciasImportadas {
  novas: number;
  existentes: number;
  com_erro: number;
  atrasos_novos: number;
  saidas_novas: number;
  alunos_novos: number;
  turmas_novas: number;
  /** Linhas de alunos que já existem, sem entrada ou saída: nada a fazer (não aparecem na lista). */
  ja_cadastrados: number;
}

export interface PreviaOcorrencias {
  arquivo: { nome: string; hash: string };
  avisos: string[];
  /** false quando alguma linha tem erro (a confirmação recusa) ou não há nada novo. */
  pode_importar?: boolean;
  linhas: OcorrenciaImportada[];
  resumo: ResumoOcorrenciasImportadas;
}

export interface ResultadoOcorrencias {
  atrasos_criados: number;
  saidas_criadas: number;
  alunos_criados: number;
  turmas_criadas: number;
  /** Alunos que passaram do limite e cujos responsáveis receberam o aviso. */
  avisos_de_limite: number;
  resumo: ResumoOcorrenciasImportadas;
}

// ---------------------------------------------------------------- planos e assinatura
// conta/perfil.php (plano), assinatura/*.php e admin/assinaturas.php (migração 019 da API).

export type PlanoEscola = "basico" | "pro";
export type SituacaoAssinatura = "sem_assinatura" | "aguardando_pagamento" | "ativa" | "em_atraso" | "cancelada" | "cortesia";
export type AcessoEscola = "liberado" | "bloqueado";
/** Como a escola paga (migração 020 da API). Mudar de ciclo: assinatura/trocarCiclo.php. */
export type CicloAssinatura = "mensal" | "anual";
/** Liberado: em_dia ... cobranca_desligada. Bloqueado: sem_assinatura, teste_encerrado, pagamento_em_atraso, assinatura_cancelada. */
export type MotivoAcesso =
  | "em_dia"
  | "cortesia"
  | "aguardando_pagamento"
  | "carencia"
  | "cancelada_ate_fim_do_periodo"
  | "periodo_de_teste"
  | "cobranca_desligada"
  | "sem_assinatura"
  | "teste_encerrado"
  | "pagamento_em_atraso"
  | "assinatura_cancelada";

/** O resumo do plano em conta/perfil.php: para onde levar quem entrou e que aviso mostrar. */
export interface PlanoDaConta {
  /** false: nada é cobrado e tudo funciona como antes dos planos. */
  cobranca_ativa: boolean;
  plano_efetivo: PlanoEscola;
  situacao: SituacaoAssinatura;
  envio_automatico: boolean;
  acesso: AcessoEscola;
  motivo_acesso: MotivoAcesso;
  /** O aviso pronto (depende de ser gestão ou não), ou null. */
  mensagem_acesso: string | null;
  /** O último dia liberado se nada for pago; null: sem data. */
  acesso_ate: string | null;
  em_teste: boolean;
  teste_ate: string | null;
  dias_restantes_teste: number | null;
  em_carencia: boolean;
  carencia_ate: string | null;
  link_pagamento: string | null;
  /** A gestão escolhe o plano e paga; o resto da equipe só vê. */
  pode_gerenciar: boolean;
  /** Migração 020 (API antiga: ausentes). null: sem assinatura. */
  ciclo?: CicloAssinatura | null;
  software_desktop?: boolean;
  /** Contas ativas que a equipe pode ter; null: cobrança desligada (sem limite). */
  limite_contas?: number | null;
  /** Migração 022 (API antiga: ausente). */
  assistente_ia?: boolean;
}

export interface RecursosDoPlano {
  envio_automatico: boolean;
  software_desktop?: boolean;
  assistente_ia?: boolean;
}

export interface OpcaoDePlano {
  plano: PlanoEscola;
  nome: string;
  /** O preço mensal (preco_texto: "R$ 300,00/mês"). */
  preco: number;
  preco_texto: string;
  /** API antiga: ausentes. */
  preco_mensal?: number;
  preco_anual?: number;
  preco_anual_texto?: string;
  /** 12 mensalidades (o preço riscado), a economia do anual e o anual por mês, calculados na API. */
  preco_anual_cheio?: number;
  economia_anual?: number;
  preco_anual_por_mes?: number;
  limite_contas?: number;
  textos?: string[];
  descricao: string;
  recursos: RecursosDoPlano;
}

/** assinatura/situacao.php (e a resposta de assinar, trocarPlano e cancelar). */
export interface SituacaoDoPlano extends Omit<PlanoDaConta, "envio_automatico"> {
  plano: PlanoEscola | null;
  /** Troca pedida que ainda não vale (o Pro espera o pagamento; o Básico, o fim do período pago). */
  plano_pendente: PlanoEscola | null;
  recursos: RecursosDoPlano;
  motivo_envio_manual: { codigo: string; texto: string } | null;
  vencimento: string | null;
  pago_ate: string | null;
  em_atraso_desde: string | null;
  carencia_dias: number;
  planos: OpcaoDePlano[];
  /** Só para a gestão; null enquanto ninguém assinou. */
  pagador?: { nome: string; cpf_cnpj: string | null; email: string | null } | null;
}

export interface PedidoDeAssinatura {
  plano: PlanoEscola;
  ciclo: CicloAssinatura;
  nome: string;
  cpf_cnpj: string;
  email: string;
}

/** dados do 403 que a API devolve quando a escola está bloqueada. */
export interface AssinaturaNecessaria {
  codigo: "assinatura_necessaria";
  acesso: "bloqueado";
  motivo_acesso: MotivoAcesso;
  pode_gerenciar: boolean;
}

/** dados do 409 ao aprovar ou reativar alguém com a equipe no limite do plano. */
export interface LimiteDeContas {
  codigo: "limite_de_contas";
  limite: number;
  em_uso: number;
  plano_efetivo: PlanoEscola;
}

export interface EscolaAssinatura {
  id_escola: number;
  nome_escola: string;
  municipio: string | null;
  contas_ativas: number;
  plano: PlanoEscola | null;
  plano_pendente: PlanoEscola | null;
  /** Ausente enquanto a API não manda o ciclo na lista. */
  ciclo?: CicloAssinatura | null;
  situacao: SituacaoAssinatura;
  /** Como a escola fica COM a cobrança ligada (mesmo antes de ligar). */
  acesso: AcessoEscola;
  motivo_acesso: MotivoAcesso;
  acesso_ate: string | null;
  teste_ate: string | null;
  plano_efetivo: PlanoEscola;
  envio_automatico: boolean;
  em_carencia: boolean;
  vencimento: string | null;
  pago_ate: string | null;
  em_atraso_desde: string | null;
  link_pagamento: string | null;
  asaas_cliente_id: string | null;
  asaas_assinatura_id: string | null;
  pagador_nome: string | null;
  pagador_email: string | null;
  observacao: string | null;
  atualizado_em: string | null;
  atualizado_por: string | null;
}

export interface EventoPagamento {
  id_evento: string;
  tipo: string;
  id_escola: number | null;
  recebido_em: string;
  processado_em: string | null;
  erro: string | null;
}

export interface ListaAssinaturas extends ListaPaginada {
  cobranca_ativa: boolean;
  /** Variáveis do Asaas que faltam no servidor (vazio: tudo configurado). */
  configuracao_faltando: string[];
  totais: Record<SituacaoAssinatura, number>;
  /** Quantas escolas ficariam (ou estão) bloqueadas com a cobrança ligada. */
  bloqueadas_com_cobranca: number;
  escolas: EscolaAssinatura[];
  eventos_recentes: EventoPagamento[];
}

export interface AjusteDeAssinatura {
  id_escola: number;
  situacao: SituacaoAssinatura;
  plano?: PlanoEscola;
  pago_ate?: string;
  observacao?: string;
}

// ---------------------------------------------------------------- assistente com IA
// ia/situacao.php, ia/perguntar.php e ia/conversa.php (migrações 022 e 027 da API, plano Pro).

export type MotivoAssistenteIndisponivel = "ia_desligada" | "recurso_do_plano_pro" | "limite_diario";

export interface SituacaoDoAssistente {
  disponivel: boolean;
  motivo: MotivoAssistenteIndisponivel | null;
  /** O texto pronto para quem não pode perguntar agora; null quando disponível. */
  mensagem: string | null;
  perguntas_restantes_hoje: number;
  limite_diario: number;
  pode_gerenciar: boolean;
  /** Perguntas de exemplo. */
  sugestoes: string[];
  /** false quando o servidor não guarda a conversa (sem a chave de criptografia). Ausente em API antiga. */
  conversa_guardada?: boolean;
  dias_da_conversa?: number;
}

/** Datas em AAAA-MM-DD, no calendário da escola. */
export interface PeriodoDaPergunta {
  inicio: string;
  fim: string;
}

export interface PedidoAoAssistente {
  pergunta: string;
  /** Sem ele, os últimos 30 dias. */
  periodo?: PeriodoDaPergunta;
  id_turma?: number | null;
}

export interface RespostaDoAssistente {
  /** Texto simples, já com os nomes dos alunos. */
  resposta: string;
  periodo: PeriodoDaPergunta;
  periodo_anterior: PeriodoDaPergunta;
  id_turma: number | null;
  turma: string | null;
  perguntas_restantes_hoje: number;
  aviso: string;
  /** null quando a conversa não foi guardada. */
  id_conversa?: number | null;
}

/** Uma pergunta guardada (ia/conversa.php, migração 027): só de quem perguntou, nesta escola, por 30 dias. */
export interface ItemGuardadoDoAssistente {
  id: number;
  pergunta: string;
  resposta: string;
  periodo: PeriodoDaPergunta;
  id_turma: number | null;
  turma: string | null;
  criado_em: string;
  expira_em: string;
}

export interface ConversaDoAssistente {
  itens: ItemGuardadoDoAssistente[];
  guardada: boolean;
  dias: number;
}

/** dados dos erros de ia/perguntar.php (422, 403, 429 e 503). */
export interface FalhaDoAssistente {
  codigo?: "ia_indisponivel" | "recurso_do_plano_pro" | "limite_diario_ia";
  motivo?: "ia_desligada" | "provedor" | "limite_do_provedor";
  campo?: "pergunta" | "periodo" | "id_turma";
  recurso?: string;
  pode_gerenciar?: boolean;
  limite?: number;
  perguntas_restantes_hoje?: number;
}

// LGPD (migração 028 da API)
export type TitularLgpd = "aluno" | "responsavel";

export interface AceiteEnviado {
  documento: string;
  versao: string;
  hash_sha256: string;
}

export interface DocumentoPendente {
  documento: string;
  titulo: string;
  versao: string;
  resumo: string;
}

/** conta/aceites.php */
export interface MeusAceites {
  termos_ativos: boolean;
  documentos: DocumentoPendente[];
  aceites: { documento: string; titulo: string; versao: string; hash_sha256: string; aceito_em: string; ip: string | null }[];
  aceites_pendentes: DocumentoPendente[];
}

/** biometria/historicoConsentimento.php */
export interface EventoConsentimento {
  acao: "concedido" | "revogado";
  nome_responsavel: string | null;
  metodo: string | null;
  origem: string | null;
  criado_em: string;
  registrado_por: string | null;
}

export interface PedidoTitular {
  id_pedido: number;
  tipo: string;
  titular: TitularLgpd;
  nome_titular: string | null;
  solicitante: string;
  descricao: string | null;
  situacao: "aberto" | "concluido" | "recusado";
  resposta: string | null;
  recebido_em: string;
  prazo_em: string;
  prazo: "no_prazo" | "vence_hoje" | "atrasado" | "encerrado";
}

/** lgpd/pedidos.php */
export interface PedidosTitular {
  prazo_dias: number;
  tipos: Record<string, string>;
  pedidos: PedidoTitular[];
}

/** lgpd/retencao.php */
export interface RetencaoDados {
  retencao_meses: number;
  texto: string;
  exclusao_automatica: false;
  pode_editar?: boolean;
}
