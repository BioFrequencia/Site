/**
 * Fonte única dos documentos legais (Termos de Uso, Política de Privacidade
 * e Acordo de Tratamento de Dados). A versão é a mesma de
 * helpers/documentosLegais.php na API; o hash (SHA-256 do texto) vai junto
 * no aceite e fica gravado. Mudou o texto: mude a versão aqui e na API e
 * atualize o hash (lib/documentosLegais.test.ts mostra o novo).
 *
 * RASCUNHOS: revisar com advogado antes de publicar. Os campos entre
 * chaves ({RAZAO_SOCIAL} etc.) ficam assim até a empresa preenchê-los.
 */

export type DocumentoLegalId = "termos-de-uso" | "politica-de-privacidade" | "acordo-tratamento-dados";

export interface SecaoDocumento {
  titulo: string;
  paragrafos: string[];
}

export interface DocumentoLegal {
  id: DocumentoLegalId;
  titulo: string;
  versao: string;
  /** SHA-256 de textoParaHash(documento). */
  hash: string;
  secoes: SecaoDocumento[];
}

export const AVISO_RASCUNHO = "RASCUNHO — revisar com advogado antes de publicar";

const VERSAO = "2026-12-rascunho-1";

const EMPRESA = "{RAZAO_SOCIAL}, CNPJ {CNPJ}, com sede em {ENDERECO}";

const TERMOS: SecaoDocumento[] = [
  {
    titulo: "1. Quem somos e o que é o BioFrequência",
    paragrafos: [
      `O BioFrequência é um sistema de controle de frequência escolar oferecido por ${EMPRESA} ("BioFrequência", "nós").`,
      "Ele registra entradas, saídas e presenças de alunos (por biometria facial, digital ou registro manual), avisa os responsáveis e ajuda a escola a acompanhar faltas e atrasos.",
    ],
  },
  {
    titulo: "2. Quem pode usar",
    paragrafos: [
      "O painel é usado pela equipe da escola (gestão e coordenação). Cada conta é pessoal: não compartilhe a sua senha.",
      "A gestão da escola aprova as contas da equipe e responde pelo uso que a equipe faz do sistema.",
    ],
  },
  {
    titulo: "3. Responsabilidades da escola",
    paragrafos: [
      "A escola é a controladora dos dados dos alunos, responsáveis e da sua equipe: decide o que cadastrar e para quê.",
      "Cabe à escola informar as famílias, colher o consentimento do responsável para a biometria facial, oferecer uma alternativa sem biometria, manter os cadastros corretos e responder aos pedidos dos titulares (o sistema ajuda com exportação, anonimização e registro dos pedidos).",
      "A escola não deve cadastrar dados que não sejam necessários à frequência escolar.",
    ],
  },
  {
    titulo: "4. Mensagens aos responsáveis",
    paragrafos: [
      "Os avisos saem pelo e-mail e pelo número de WhatsApp do BioFrequência, em nome da escola. A equipe da escola não tem acesso a essas contas.",
      "Todo e-mail traz um link para deixar de receber os avisos; no WhatsApp, o responsável pode pedir para parar. A escola pode usar outros meios para avisos que não podem deixar de chegar.",
    ],
  },
  {
    titulo: "5. Assistente com inteligência artificial",
    paragrafos: [
      "O assistente responde dúvidas com base em números da escola. Os nomes dos alunos não são enviados ao provedor de IA. As respostas podem ter erros: confira antes de decidir.",
    ],
  },
  {
    titulo: "6. Planos, pagamento, cancelamento e reembolso",
    paragrafos: [
      "Os planos, preços e limites estão na tela do plano. O pagamento é processado pelo Asaas; não guardamos dados de cartão.",
      "Sem pagamento, o acesso pode ser bloqueado até a regularização. Os dados não são apagados automaticamente no bloqueio nem no cancelamento: ficam guardados pelo prazo de retenção configurado pela escola.",
      "A escola pode cancelar a qualquer momento; o acesso segue até o fim do período pago. Regras de reembolso: [decisão jurídica].",
    ],
  },
  {
    titulo: "7. Disponibilidade e limites de responsabilidade",
    paragrafos: [
      "Trabalhamos para manter o sistema disponível, mas pode haver interrupções (manutenção, falhas de provedores, falta de internet na escola). O aplicativo do tablet guarda os registros sem internet e envia depois.",
      "O BioFrequência não substitui as obrigações legais da escola sobre frequência. Limites de responsabilidade: [decisão jurídica].",
    ],
  },
  {
    titulo: "8. Uso proibido",
    paragrafos: [
      "Não é permitido usar o sistema para fins diferentes da gestão escolar, tentar acessar dados de outras escolas, burlar a segurança ou cadastrar dados de quem não é aluno, responsável ou equipe da escola.",
    ],
  },
  {
    titulo: "9. Privacidade",
    paragrafos: ["O tratamento de dados pessoais está descrito na Política de Privacidade, que faz parte destes Termos."],
  },
  {
    titulo: "10. Mudanças nestes Termos",
    paragrafos: [
      "Quando os Termos mudarem, avisaremos no painel e pediremos um novo aceite. Cada aceite fica registrado com a versão, a data e o hash do texto.",
    ],
  },
  {
    titulo: "11. Foro",
    paragrafos: ["Fica eleito o foro de [decisão jurídica], com as exceções previstas no Código de Defesa do Consumidor, quando aplicável."],
  },
];

const POLITICA: SecaoDocumento[] = [
  {
    titulo: "1. Quem trata os seus dados",
    paragrafos: [
      "A escola é a controladora dos dados dos alunos, dos responsáveis e da sua equipe. O BioFrequência trata esses dados em nome da escola, como operador, conforme o Acordo de Tratamento de Dados.",
      `Para os dados da própria conta da escola (cadastro e cobrança), o controlador é ${EMPRESA}.`,
      "Encarregado (DPO) do BioFrequência: {EMAIL_ENCARREGADO}.",
    ],
  },
  {
    titulo: "2. Quais dados e para quê",
    paragrafos: [
      "Alunos: nome, data de nascimento, gênero (opcional), turma, entradas, saídas, presenças, atrasos e justificativas — para o controle de frequência.",
      "Biometria facial dos alunos: guardamos apenas vetores numéricos (embeddings) cifrados, nunca a foto — para registrar a presença pelo tablet, só com o consentimento do responsável.",
      "Responsáveis: nome, CPF, telefone, e-mail e parentesco — para avisar sobre a frequência do aluno.",
      "Equipe da escola: nome, e-mail, cargo, senha (guardada como hash), sessões e preferências — para dar acesso ao painel.",
      "Registros de acesso: quem abriu a ficha de um aluno, revelou um CPF ou exportou dados — para segurança e auditoria.",
    ],
  },
  {
    titulo: "3. Bases legais",
    paragrafos: [
      "Controle de frequência: cumprimento de obrigação legal ou execução de políticas públicas pela escola [decisão jurídica].",
      "Avisos aos responsáveis: legítimo interesse ou obrigação legal da escola [decisão jurídica].",
      "Biometria facial: consentimento específico e em destaque do responsável (dado sensível de criança ou adolescente) [decisão jurídica].",
      "Conta da escola e cobrança: execução de contrato [decisão jurídica].",
      "Registros de acesso e segurança: obrigação legal (Marco Civil da Internet) e legítimo interesse [decisão jurídica].",
    ],
  },
  {
    titulo: "4. Crianças e adolescentes",
    paragrafos: [
      "Os dados de alunos são tratados no melhor interesse deles. A biometria só é cadastrada com o consentimento de um dos pais ou responsável, que pode revogá-lo a qualquer momento — os vetores são apagados na revogação.",
      "Quem não quiser a biometria continua com a presença registrada de outra forma (digital, código ou registro manual pela escola), sem nenhum prejuízo.",
    ],
  },
  {
    titulo: "5. Com quem compartilhamos (operadores) e em quais países",
    paragrafos: [
      "Render (servidor da API, Estados Unidos); Vercel (site, Estados Unidos e rede global); Supabase (banco de dados, São Paulo, Brasil); Brevo (envio de e-mails, União Europeia); Meta/WhatsApp (mensagens, Estados Unidos e outros); Cloudflare AI (assistente com IA, rede global, sem nomes de alunos); Asaas (cobrança, Brasil); GitHub (código-fonte, sem dados de alunos, Estados Unidos); Expo (aplicativos, Estados Unidos).",
      "A transferência internacional segue as garantias do art. 33 da LGPD [decisão jurídica]. Não vendemos dados nem os usamos para publicidade.",
    ],
  },
  {
    titulo: "6. Mensagens e como parar de receber",
    paragrafos: [
      "Os avisos saem pelo e-mail e pelo número de WhatsApp compartilhados do BioFrequência, em nome da escola. Cada e-mail diz qual escola o enviou e por que a pessoa o recebe, e traz o link para não receber mais. No WhatsApp, basta pedir para parar.",
    ],
  },
  {
    titulo: "7. Inteligência artificial",
    paragrafos: [
      "O assistente usa números agregados da escola e não envia os nomes dos alunos ao provedor de IA. As conversas ficam guardadas por 30 dias.",
    ],
  },
  {
    titulo: "8. Por quanto tempo guardamos",
    paragrafos: [
      "Enquanto a escola usar o sistema, os dados ficam guardados. Depois do cancelamento ou bloqueio, ficam pelo prazo de retenção que a escola configura (padrão: [decisão jurídica]); nada é apagado automaticamente sem uma decisão da escola.",
      "A pedido, a escola pode anonimizar um aluno que saiu ou um responsável: os números agregados de frequência permanecem, sem identificar ninguém, e a biometria é apagada.",
    ],
  },
  {
    titulo: "9. Segurança",
    paragrafos: [
      "Conexões cifradas (HTTPS), senhas com hash, biometria cifrada, acesso por papel (gestão e coordenação), registro de quem acessa dados sensíveis e cópias de segurança do banco.",
    ],
  },
  {
    titulo: "10. Incidentes",
    paragrafos: [
      "Se houver um incidente de segurança que possa causar risco ou dano relevante, avisaremos a escola sem demora, para que ela comunique a ANPD e os titulares, e ajudaremos com as informações necessárias.",
    ],
  },
  {
    titulo: "11. Seus direitos",
    paragrafos: [
      "Você pode pedir confirmação e acesso aos dados, correção, anonimização ou eliminação, portabilidade, informação sobre compartilhamento e revogação do consentimento, e se opor a um tratamento.",
      "Peça diretamente à escola (que registra e responde em até 15 dias) ou escreva para {EMAIL_ENCARREGADO}, que encaminhamos à escola. Você também pode reclamar à ANPD.",
    ],
  },
  {
    titulo: "12. Cookies e armazenamento no navegador",
    paragrafos: [
      "Não usamos cookies de publicidade nem ferramentas de análise. O site guarda no navegador (armazenamento local) apenas o necessário: a sessão, o tema e as preferências.",
      "O tradutor de Libras (VLibras) é carregado do gov.br e segue a política do Governo Federal.",
    ],
  },
  {
    titulo: "13. Mudanças nesta Política",
    paragrafos: ["Quando esta Política mudar, avisaremos no painel e a nova versão terá outra data. Os aceites anteriores ficam registrados."],
  },
];

const ACORDO: SecaoDocumento[] = [
  {
    titulo: "1. Partes e objeto",
    paragrafos: [
      "Controladora: a escola que contrata o BioFrequência. Operador: " + EMPRESA + ".",
      "Este Acordo regula o tratamento de dados pessoais que o operador faz em nome da controladora para prestar o serviço de controle de frequência escolar.",
    ],
  },
  {
    titulo: "2. Instruções da controladora",
    paragrafos: [
      "O operador trata os dados apenas para prestar o serviço, conforme os Termos de Uso, a Política de Privacidade e as instruções da controladora dadas pelo próprio sistema (cadastros, configurações, pedidos de exportação e anonimização).",
    ],
  },
  {
    titulo: "3. Dados e titulares",
    paragrafos: [
      "Alunos (inclusive crianças e adolescentes), responsáveis e equipe da escola. Dados cadastrais, de frequência, de contato e biometria facial (vetores cifrados), conforme a Política de Privacidade.",
    ],
  },
  {
    titulo: "4. Obrigações da controladora",
    paragrafos: [
      "Ter base legal para cada tratamento, informar os titulares, colher e guardar o consentimento do responsável para a biometria, oferecer alternativa sem biometria e responder aos pedidos dos titulares no prazo.",
    ],
  },
  {
    titulo: "5. Obrigações do operador",
    paragrafos: [
      "Manter sigilo e medidas de segurança; limitar o acesso da própria equipe ao necessário; registrar os acessos a dados sensíveis; ajudar a controladora a atender os titulares (exportação JSON/CSV, anonimização, registro de pedidos); avisar a controladora sobre incidentes sem demora.",
    ],
  },
  {
    titulo: "6. Suboperadores",
    paragrafos: [
      "A controladora autoriza os suboperadores listados na Política de Privacidade (Render, Vercel, Supabase, Brevo, Meta/WhatsApp, Cloudflare, Asaas, GitHub, Expo). Mudanças serão avisadas com antecedência de [decisão jurídica] dias.",
    ],
  },
  {
    titulo: "7. Transferência internacional",
    paragrafos: ["Feita com as garantias do art. 33 da LGPD [decisão jurídica]."],
  },
  {
    titulo: "8. Fim do contrato",
    paragrafos: [
      "Ao fim do contrato, os dados ficam guardados pelo prazo de retenção configurado e depois são devolvidos (exportação) ou eliminados, a pedido da controladora, salvo obrigação legal de guarda.",
    ],
  },
  {
    titulo: "9. Responsabilidade e foro",
    paragrafos: ["Responsabilidade das partes: [decisão jurídica]. Foro: [decisão jurídica]."],
  },
];

/** O texto exato que entra no hash (a mesma serialização em todo lugar). */
export function textoParaHash(documento: Pick<DocumentoLegal, "titulo" | "versao" | "secoes">): string {
  return JSON.stringify({ titulo: documento.titulo, versao: documento.versao, secoes: documento.secoes });
}

export const DOCUMENTOS_LEGAIS: Record<DocumentoLegalId, DocumentoLegal> = {
  "termos-de-uso": {
    id: "termos-de-uso",
    titulo: "Termos de Uso",
    versao: VERSAO,
    hash: "b28aff8cb3bea98131a283969c804433b3771efcd1fc428a0a3e56551c767db8",
    secoes: TERMOS,
  },
  "politica-de-privacidade": {
    id: "politica-de-privacidade",
    titulo: "Política de Privacidade",
    versao: VERSAO,
    hash: "95bc95797baa7e0dab5e4ad2b431fe5eaaf121767aa0e954a40b75a7c50ceea6",
    secoes: POLITICA,
  },
  "acordo-tratamento-dados": {
    id: "acordo-tratamento-dados",
    titulo: "Acordo de Tratamento de Dados",
    versao: VERSAO,
    hash: "bc71fe7c2e92925d9bfb7fe8e5ce065edf63244b147ba277f4ac29b62eaae373",
    secoes: ACORDO,
  },
};

/** Onde cada documento pode ser lido no site. */
export const ROTA_DO_DOCUMENTO: Record<DocumentoLegalId, string> = {
  "termos-de-uso": "/termos-de-uso",
  "politica-de-privacidade": "/politica-de-privacidade",
  "acordo-tratamento-dados": "/acordo-tratamento-dados",
};

/** O corpo do aceite enviado à API (conta/aceitar.php e o cadastro). */
export function aceiteDoDocumento(id: DocumentoLegalId): { documento: DocumentoLegalId; versao: string; hash_sha256: string } {
  const documento = DOCUMENTOS_LEGAIS[id];
  return { documento: id, versao: documento.versao, hash_sha256: documento.hash };
}

export function ehDocumentoLegal(id: string): id is DocumentoLegalId {
  return id in DOCUMENTOS_LEGAIS;
}
