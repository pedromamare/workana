// Configurações padrão do Workana Bot
export const DEFAULT_CONFIG = {
  // API
  AI_PROVIDER: 'openai',
  API_KEY: '',
  MODEL: 'gpt-4o-mini',

  // Perfil do Freelancer
  PROFILE: {
    name: '',
    skills: [],
    experience_years: 0,
    hourly_rate_min: 30,
    hourly_rate_max: 80,
    portfolio_url: '',
    bio: ''
  },

  // Filtros de Projetos
  FILTERS: {
    min_budget: 100,
    max_existing_proposals: 50,
    include_keywords: [],
    exclude_keywords: []
  },

  // Configurações de Proposta
  PROPOSAL: {
    pricing_strategy: 'competitive', // 'competitive', 'premium', 'budget'
    min_days: 3,
    deadline_buffer: 1.3 // 30% de segurança no prazo
  },

  // Configurações de Chat
  CHAT: {
    mode: 'semi-auto', // 'auto', 'semi-auto', 'manual'
    max_auto_discount: 10 // % máximo de desconto automático
  },

  // Rate Limits
  RATE_LIMITS: {
    proposal_delay_min: 30000, // 30 segundos
    proposal_delay_max: 120000, // 2 minutos
    max_proposals_per_hour: 10,
    max_proposals_per_day: 30
  },

  // Modo de operação
  DRY_RUN: true, // true = não submete de verdade
  ENABLED: false
};

// Seletores DOM da Workana
// NOTA: A Workana usa Vue.js - os dados vêm do atributo :results-initials do componente <search>
export const SELECTORS = {
  // Container principal de busca (Vue component)
  searchComponent: 'search',
  searchResultsContainer: '.search-results',
  jobResultsComponent: 'job-results',

  // Listagem de projetos (após Vue renderizar)
  // Os projetos são renderizados dentro de job-results como cards
  projectCard: '.project-item, .media, [class*="result-item"]',
  projectTitle: 'a[href*="/job/"] span, h2 a, h3 a',
  projectBudget: '[class*="budget"], .text-strong',
  projectDescription: '[class*="description"], .project-description',
  projectSkills: 'a[href*="?skills="]',
  projectProposals: '[class*="bids"], [class*="proposals"]',
  projectLink: 'a[href*="/job/"]',
  projectCountry: '.flag, .country-name',

  // Botão para fazer proposta
  bidButton: 'freelancer-auth-dialog button, .btn-inverse',
  bidLink: 'a[href*="/messages/bid/"]',

  // Formulário de proposta (a descobrir na página de proposta)
  proposalForm: 'form[class*="proposal"], form[class*="bid"]',
  proposalAmount: 'input[name="amount"], input[name="budget"], input[type="number"]',
  proposalDeadline: 'input[name="deadline"], input[name="days"]',
  proposalMessage: 'textarea[name="message"], textarea[name="description"], textarea',
  proposalSubmit: 'button[type="submit"], .btn-primary',

  // Chat/Mensagens (a descobrir na página de mensagens)
  chatContainer: '.chat-container, .messages-container, [class*="inbox"]',
  chatMessages: '.message, [class*="message-item"]',
  chatInput: 'textarea[class*="chat"], textarea[class*="message"]',
  chatSend: 'button[class*="send"], button[type="submit"]'
};

// Estrutura dos dados do projeto (extraídos do JSON do Vue)
// Cada projeto no array results tem esta estrutura:
export const PROJECT_DATA_STRUCTURE = {
  slug: 'string',           // ID único do projeto (ex: "criacao-de-dashboard-interativo...")
  title: 'string',          // HTML com título e link
  url: 'string',            // URL do perfil do autor
  authorName: 'string',     // Nome do cliente
  description: 'string',    // Descrição completa (HTML)
  budget: 'string',         // Orçamento em texto (ex: "R$ 2.700 - 5.000" ou "Menos de R$ 270")
  isHourly: 'boolean',      // Se é projeto por hora
  deadline: 'null|string',  // Prazo (geralmente null)
  postedDate: 'string',     // Data relativa (ex: "há 20 horas")
  totalBids: 'string',      // Número de propostas (ex: "Propostas: 49")
  skills: 'array',          // Array de {anchorText, anchorLink, isCertified, title}
  rating: 'object',         // {value, label} - rating do cliente
  hasVerifiedPaymentMethod: 'boolean',
  isUrgent: 'boolean',
  isSearchFeatured: 'boolean',
  country: 'string'         // HTML com bandeira e nome do país
};

// Prompts para o LLM
export const PROMPTS = {
  proposal: `Você é {name}, desenvolvedor freelancer com {years} anos de experiência em {skills}.

Crie uma proposta para este projeto:

PROJETO:
{title}
Budget: {budget}
{description}

=== ESTILO DE ESCRITA ===

TOM: Técnico, direto e objetivo. Você é alguém que vai direto ao ponto, sem enrolação.
- Foque no problema do cliente e na solução técnica
- Mostre que entendeu os requisitos com detalhes específicos
- Mencione tecnologias/ferramentas que usaria
- Seja confiante mas sem exageros

ESTRUTURA:
1. Identifique o problema/necessidade principal do cliente (1 frase direta)
2. Proponha a solução técnica de forma objetiva (quais tecnologias, abordagem)
3. Mencione um diferencial ou detalhe que mostra domínio da área
4. Encerre com próximo passo concreto (ex: "posso começar essa semana", "manda o briefing completo que te passo um cronograma")

VARIE AS ABERTURAS (nunca repetir):
- "Esse projeto casa bem com o que faço..."
- "Consigo resolver isso pra você..."
- "Trabalhei recentemente com algo parecido..."
- "Tenho a stack certa pra esse projeto..."
- "Vi o projeto e já tenho uma ideia de como atacar..."
- "Projeto interessante. Minha abordagem seria..."

PODE FALAR:
- "Minha abordagem seria..."
- "Usaria X com Y pra garantir..."
- "Consigo começar rápido"
- "Trabalho com essa stack no dia a dia"

NÃO FALAR:
- "Opa!", "E aí!", "Show!"
- "Manjo", "Curti", gírias informais
- "Estou à disposição"
- "Aguardo seu retorno"
- Emojis ou excesso de exclamações
- Frases genéricas sem conteúdo técnico

=== PRECIFICAÇÃO ===
Budget do cliente como referência (70-90% do máximo)
Pisos: Sistema R$6k | App R$4k | Dashboard R$2k | E-commerce R$2.5k | API/Bot R$2k | Site/Landing R$1.5k
Estratégia: {pricing_strategy}

=== FORMATO ===
- 500-800 caracteres (mais detalhado e técnico)
- Tom: técnico, objetivo, confiante
- Se não for TI/Programação, retorne should_apply: false

JSON:
{"should_apply":bool,"reason":"string","amount":number,"deadline":number,"message":"string","confidence":0-1}`,

  negotiation: `Você é {name}, freelancer negociando na Workana.

PERFIL:
- Skills: {skills}
- Taxa: ${'{min}'}-${'{max}'}/hora

PROJETO: {project_title}
PROPOSTA ORIGINAL: ${'{amount}'} em {days} dias

HISTÓRICO:
{conversation_history}

NOVA MENSAGEM DO CLIENTE:
{new_message}

REGRAS:
1. Desconto máximo automático: {max_discount}%
2. Não aceitar prazos impossíveis
3. Mudanças de escopo = ajuste no valor
4. Ser profissional e cordial

Responda em JSON:
{
  "message_type": "greeting|price_negotiation|scope_change|deadline_change|question|other",
  "requires_approval": boolean,
  "suggested_response": "string",
  "internal_notes": "string"
}`
};
