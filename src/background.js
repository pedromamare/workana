import { DEFAULT_CONFIG, PROMPTS } from '../config/settings.js';

// VERSÃO DO CÓDIGO - se aparecer no log, o código novo está rodando
console.log('[WorkanaBot] Background v2.0 carregado - ' + new Date().toLocaleTimeString());

// Preços mínimos por tipo de projeto (em R$)
// IMPORTANTE: A ordem de verificação importa - tipos mais específicos/caros primeiro
// Configurações por tipo de projeto: preço mínimo e prazo mínimo (em dias)
const PROJECT_CONFIG = {
  // === PROJETOS DE ALTO VALOR (verificar primeiro) ===
  sistema_completo: {
    minPrice: 5000,
    minDays: 14,
    idealRange: [0.70, 0.90],
    maxMultiplier: 1.5,
    keywords: ['sistema completo', 'sistema web completo', 'plataforma completa', 'sistema de gestão', 'erp', 'sistema administrativo', 'sistema gerencial', 'sistema empresarial', 'software sob demanda', 'software personalizado', 'sistema sob medida', 'saas', 'software as a service', 'plataforma saas', 'sistema multiusuário', 'multi tenant', 'multitenant', 'sistema robusto', 'gestão empresarial', 'crm completo']
  },
  app_mobile: {
    minPrice: 3000,
    minDays: 10,
    idealRange: [0.65, 0.85],
    maxMultiplier: 1.4,
    keywords: ['app', 'aplicativo', 'mobile', 'ios', 'android', 'react native', 'flutter', 'expo', 'aplicação mobile', 'app nativo', 'aplicativo nativo', 'app híbrido', 'aplicativo híbrido', 'kotlin', 'swift', 'xcode', 'play store', 'app store', 'aplicativo para celular', 'app para celular', 'aplicativo smartphone']
  },
  // === PROJETOS DE MÉDIO-ALTO VALOR ===
  dashboard: {
    minPrice: 1500,
    minDays: 7,
    idealRange: [0.60, 0.80],
    maxMultiplier: 1.3,
    keywords: ['dashboard', 'painel administrativo', 'painel admin', 'admin panel', 'backoffice', 'back-office', 'painel de controle', 'painel gerencial', 'área administrativa', 'sistema de relatórios', 'bi', 'business intelligence', 'analytics', 'painel de métricas']
  },
  ecommerce: {
    minPrice: 1800,
    minDays: 10,
    idealRange: [0.60, 0.80],
    maxMultiplier: 1.3,
    keywords: ['ecommerce', 'e-commerce', 'loja virtual', 'loja online', 'marketplace', 'carrinho de compras', 'shopify', 'woocommerce', 'magento', 'prestashop', 'opencart', 'nuvemshop', 'tray', 'vtex', 'checkout', 'pagamento online', 'gateway de pagamento']
  },
  // Integração WhatsApp (não plataforma completa)
  integracao_whatsapp: {
    minPrice: 1500,
    minDays: 5,
    idealRange: [0.55, 0.75],
    maxMultiplier: 1.3,
    keywords: ['integração whatsapp', 'integração ao whatsapp', 'integração com whatsapp', 'envio whatsapp', 'envio pelo whatsapp', 'envio via whatsapp', 'api do whatsapp', 'api whatsapp', 'automação whatsapp', 'automatizar whatsapp', 'qr code whatsapp', 'whatsapp business api', 'wppconnect', 'baileys', 'venom-bot', 'bot whatsapp', 'chatbot whatsapp', 'disparador whatsapp', 'whatsapp em massa']
  },
  api_backend: {
    minPrice: 1500,
    minDays: 5,
    idealRange: [0.60, 0.80],
    maxMultiplier: 1.3,
    keywords: ['api rest', 'api restful', 'backend', 'back-end', 'servidor', 'microserviços', 'microservices', 'graphql', 'websocket', 'api de integração', 'sistema de api', 'node.js api', 'python api', 'java api', 'fastapi', 'express api', 'nestjs', 'django api', 'laravel api', 'sistema de emissão', 'sistema fiscal', 'sistema contábil', 'nota fiscal', 'nf-e', 'nfse', 'nfe', 'sistema de notas', 'emissão de nota', 'sistema financeiro', 'sistema de cobrança', 'sistema de pagamento', 'sistema de faturamento', 'gestão financeira']
  },
  // === PROJETOS DE MÉDIO VALOR (MANTIDOS) ===
  site_institucional: {
    minPrice: 1300,
    minDays: 7,
    idealRange: [0.50, 0.70],
    maxMultiplier: 1.2,
    keywords: ['site institucional', 'website institucional', 'site empresa', 'site corporativo', 'website corporativo', 'site vitrine', 'presença online', 'site apresentação', 'site profissional', 'website profissional', 'site responsivo', 'website responsivo']
  },
  bot_automacao: {
    minPrice: 1500,
    minDays: 5,
    idealRange: [0.50, 0.70],
    maxMultiplier: 1.2,
    keywords: ['n8n', 'bot simples', 'automação simples', 'zapier', 'make.com', 'integromat', 'workflow simples', 'integração api', 'automação', 'bot telegram', 'bot discord', 'chatbot simples', 'rpa', 'automatização', 'bot', 'chatbot']
  },
  landing_page: {
    minPrice: 1300,
    minDays: 5,
    idealRange: [0.50, 0.70],
    maxMultiplier: 1.2,
    keywords: ['landing page', 'landing-page', 'página de captura', 'pagina de captura', 'squeeze page', 'página de vendas', 'pagina de vendas', 'one page', 'single page', 'página única', 'hotsite']
  },
  // === VALOR MÍNIMO GERAL ===
  default: {
    minPrice: 1200,
    minDays: 5,
    idealRange: [0.55, 0.75],
    maxMultiplier: 1.3,
    keywords: []
  }
};

// Detectar tipo de projeto baseado em keywords
// IMPORTANTE: Verifica na ordem de valor (maior para menor) para garantir preço justo
function detectProjectType(project) {
  const text = `${project.title} ${project.description}`.toLowerCase();

  // Ordem de verificação: do mais caro para o mais barato
  const checkOrder = [
    'sistema_completo',
    'app_mobile',
    'dashboard',
    'ecommerce',
    'integracao_whatsapp',
    'api_backend',
    'bot_automacao',
    'site_institucional',
    'landing_page'
  ];

  for (const type of checkOrder) {
    const config = PROJECT_CONFIG[type];
    if (config.keywords.some(kw => text.includes(kw.toLowerCase()))) {
      return type;
    }
  }

  return 'default';
}

// Extrair valores min/max do budget do cliente
// Ex: "R$ 2.700 - 5.000" -> {min: 2700, max: 5000}
// Ex: "Menos de R$ 270" -> {min: 0, max: 270}
// Ex: "R$ 1.000" -> {min: 1000, max: 1000}
function parseBudget(budgetText) {
  if (!budgetText) return { min: 0, max: 0 };

  // Garantir que é string
  let text = '';
  if (typeof budgetText === 'string') {
    text = budgetText;
  } else if (typeof budgetText === 'number') {
    return { min: budgetText, max: budgetText };
  } else if (budgetText && typeof budgetText === 'object') {
    // Se já é um objeto com min/max, retornar
    if (budgetText.min !== undefined || budgetText.max !== undefined) {
      return { min: budgetText.min || 0, max: budgetText.max || 0 };
    }
    // Tentar converter para string
    text = String(budgetText);
  } else {
    return { min: 0, max: 0 };
  }

  text = text.replace(/\./g, '').replace(/,/g, '.');
  const numbers = text.match(/\d+/g);

  if (!numbers || numbers.length === 0) {
    return { min: 0, max: 0 };
  }

  if (text.toLowerCase().includes('menos de')) {
    return { min: 0, max: parseInt(numbers[0]) };
  }

  if (numbers.length >= 2) {
    return { min: parseInt(numbers[0]), max: parseInt(numbers[1]) };
  }

  return { min: parseInt(numbers[0]), max: parseInt(numbers[0]) };
}

// Arredondar para valor "humano" (parecer natural)
function roundToHumanPrice(amount) {
  if (amount < 500) return Math.round(amount / 50) * 50;
  if (amount < 2000) return Math.round(amount / 100) * 100;
  if (amount < 5000) return Math.round(amount / 250) * 250;
  return Math.round(amount / 500) * 500;
}

// Ajustar valor baseado no perfil do cliente
function adjustForClientProfile(amount, project) {
  let adjusted = amount;

  // Cliente verificado com bom rating = pode cobrar um pouco mais
  if (project.hasVerifiedPaymentMethod && project.rating?.value >= 4.5) {
    adjusted = amount * 1.05; // +5%
  }

  // Projeto com muitas propostas = ser mais competitivo
  if (project.proposalsCount > 30) {
    adjusted = amount * 0.92; // -8%
  } else if (project.proposalsCount > 20) {
    adjusted = amount * 0.95; // -5%
  }

  // Cliente novo (sem rating) = preço intermediário para ganhar review
  if (!project.rating || parseFloat(project.rating.value) === 0) {
    adjusted = amount * 0.97; // -3%
  }

  // Projeto urgente = cobrar mais
  if (project.isUrgent) {
    adjusted = amount * 1.15; // +15%
  }

  return adjusted;
}

// Calcular valor inteligente considerando budget do cliente
function calculateProposalAmount(project, projectType) {
  const config = PROJECT_CONFIG[projectType];
  const clientBudget = parseBudget(project.budget || project.budgetText);

  let idealAmount;

  // Se cliente definiu budget, usar como referência
  if (clientBudget.max > 0) {
    // Calcular valor ideal dentro do range configurado
    const targetPercentage = (config.idealRange[0] + config.idealRange[1]) / 2;
    idealAmount = clientBudget.max * targetPercentage;

    // Aplicar teto máximo (não assustar o cliente)
    const maxAllowed = clientBudget.max * config.maxMultiplier;
    idealAmount = Math.min(idealAmount, maxAllowed);
  } else {
    // Sem budget definido, usar preço mínimo
    idealAmount = config.minPrice;
  }

  // Aplicar piso mínimo (nunca abaixo do sustentável)
  let finalAmount = Math.max(idealAmount, config.minPrice);

  // Ajustar pelo perfil do cliente
  finalAmount = adjustForClientProfile(finalAmount, project);

  // Arredondar para parecer natural
  finalAmount = roundToHumanPrice(finalAmount);

  // Garantir que não ficou abaixo do mínimo após ajustes
  finalAmount = Math.max(finalAmount, config.minPrice);

  return finalAmount;
}

// Validar e ajustar preço e prazo usando cálculo inteligente
function validateProposal(proposal, project) {
  const projectType = detectProjectType(project);
  const config = PROJECT_CONFIG[projectType];
  const minDays = config.minDays;

  // Calcular valor ideal baseado no budget do cliente e perfil
  const calculatedAmount = calculateProposalAmount(project, projectType);
  const clientBudget = parseBudget(project.budget || project.budgetText);

  let adjustedProposal = { ...proposal, projectType, clientBudget };
  let priceAdjusted = false;
  let deadlineAdjusted = false;

  // Usar o maior entre: valor da IA e valor calculado
  // Isso garante que não ficamos abaixo do mínimo sustentável
  // mas também permite que a IA cobre mais se achar justo
  const finalAmount = Math.max(proposal.amount, calculatedAmount);

  if (finalAmount !== proposal.amount) {
    log('info', `Preço ajustado: R$ ${proposal.amount} -> R$ ${finalAmount} (tipo: ${projectType})`, {
      originalAmount: proposal.amount,
      calculatedAmount,
      finalAmount,
      clientBudgetMax: clientBudget.max,
      projectType,
      projectTitle: project.title
    });
    adjustedProposal.originalAmount = proposal.amount;
    adjustedProposal.calculatedAmount = calculatedAmount;
    adjustedProposal.amount = finalAmount;
    priceAdjusted = true;
  }

  // Ajustar prazo se necessário
  if (proposal.deadline < minDays) {
    log('info', `Prazo ajustado: ${proposal.deadline} -> ${minDays} dias (tipo: ${projectType})`, {
      originalDeadline: proposal.deadline,
      adjustedDeadline: minDays,
      projectType,
      projectTitle: project.title
    });
    adjustedProposal.originalDeadline = proposal.deadline;
    adjustedProposal.deadline = minDays;
    deadlineAdjusted = true;
  }

  adjustedProposal.priceAdjusted = priceAdjusted;
  adjustedProposal.deadlineAdjusted = deadlineAdjusted;

  return adjustedProposal;
}

// Estado global da extensão
let state = {
  enabled: false,
  config: { ...DEFAULT_CONFIG },
  stats: {
    today: {
      proposals_sent: 0,
      proposals_approved: 0,
      chats_responded: 0,
      date: new Date().toDateString()
    },
    total: {
      proposals_sent: 0,
      proposals_approved: 0
    }
  },
  queue: [],
  pendingApprovals: [],
  logs: []
};

// Inicialização quando extensão é instalada/atualizada
chrome.runtime.onInstalled.addListener(async () => {
  log('info', 'Extensão instalada/atualizada');
  await loadState();
});

// Carregar estado sempre que o Service Worker iniciar (acordar)
chrome.runtime.onStartup.addListener(async () => {
  log('info', 'Service Worker iniciado (startup)');
  await loadState();
});

// Carregar estado do storage
async function loadState() {
  try {
    const stored = await chrome.storage.local.get(['config', 'stats', 'pendingApprovals', 'logs']);
    if (stored.config) state.config = { ...DEFAULT_CONFIG, ...stored.config };
    if (stored.stats) state.stats = stored.stats;
    if (stored.pendingApprovals) state.pendingApprovals = stored.pendingApprovals;
    if (stored.logs) state.logs = stored.logs.slice(-100); // Manter últimos 100 logs

    // Reset stats se for um novo dia
    if (state.stats.today.date !== new Date().toDateString()) {
      state.stats.today = {
        proposals_sent: 0,
        proposals_approved: 0,
        chats_responded: 0,
        date: new Date().toDateString()
      };
    }

    log('info', 'Estado carregado do storage');
  } catch (error) {
    log('error', 'Erro ao carregar estado', error);
  }
}

// Salvar estado no storage
async function saveState() {
  try {
    await chrome.storage.local.set({
      config: state.config,
      stats: state.stats,
      pendingApprovals: state.pendingApprovals,
      logs: state.logs.slice(-100)
    });
  } catch (error) {
    log('error', 'Erro ao salvar estado', error);
  }
}

// Sistema de logs
function log(level, message, data = null) {
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    message,
    data
  };
  state.logs.push(entry);
  console[level === 'error' ? 'error' : 'log'](`[WorkanaBot] ${message}`, data || '');

  // Salvar periodicamente
  if (state.logs.length % 10 === 0) {
    saveState();
  }
}

// Flag para saber se o estado já foi carregado
let stateLoaded = false;

// Garantir que o estado está carregado antes de processar mensagens
async function ensureStateLoaded() {
  if (!stateLoaded) {
    await loadState();
    stateLoaded = true;
  }
}

// Listener de mensagens
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  handleMessage(request, sender).then(sendResponse);
  return true; // Mantém o canal aberto para resposta assíncrona
});

async function handleMessage(request, sender) {
  // Garantir que o estado foi carregado do storage
  await ensureStateLoaded();

  switch (request.type) {
    case 'GET_STATE':
      return {
        enabled: state.config.ENABLED,
        stats: state.stats,
        pendingCount: state.pendingApprovals.length
      };

    case 'GET_CONFIG':
      return state.config;

    case 'SAVE_CONFIG':
      state.config = { ...state.config, ...request.config };
      await saveState();
      log('info', 'Configurações salvas');
      return { success: true };

    case 'TOGGLE_ENABLED':
      state.config.ENABLED = !state.config.ENABLED;
      await saveState();
      log('info', `Bot ${state.config.ENABLED ? 'ativado' : 'desativado'}`);
      return { enabled: state.config.ENABLED };

    case 'PROJECT_FOUND':
      // Salvar a aba de origem para voltar depois
      if (sender.tab) {
        await chrome.storage.local.set({ originTabId: sender.tab.id });
      }
      return await processProject(request.project);

    case 'GET_PENDING':
      return state.pendingApprovals;

    case 'APPROVE_ACTION':
      return await approveAction(request.id);

    case 'REJECT_ACTION':
      return await rejectAction(request.id);

    case 'GET_LOGS':
      return state.logs.slice(-50);

    case 'CLEAR_LOGS':
      state.logs = [];
      await saveState();
      return { success: true };

    case 'CHAT_MESSAGE':
      return await processChatMessage(request.message, request.context);

    case 'PROPOSAL_SUBMITTED':
      log('info', 'Proposta submetida com sucesso', request.project);
      state.stats.today.proposals_sent++;
      state.stats.total.proposals_sent++;
      await saveState();
      // Limpar proposta pendente e lock
      await chrome.storage.local.remove(['pendingProposal', 'processingLock']);

      // Fechar a aba da proposta e voltar para a aba original
      if (request.closeTab && sender.tab) {
        const storage = await chrome.storage.local.get(['originTabId']);
        const originTabId = storage.originTabId;

        // Fechar a aba atual (proposta)
        try {
          await chrome.tabs.remove(sender.tab.id);
          log('info', 'Aba da proposta fechada');
        } catch (e) {
          log('error', 'Erro ao fechar aba', e);
        }

        // Focar na aba original (listagem) e RECARREGAR para continuar
        if (originTabId) {
          try {
            await chrome.tabs.update(originTabId, { active: true });
            // Recarregar a página para limpar o estado e continuar processando
            await chrome.tabs.reload(originTabId);
            log('info', 'Voltando para aba original e recarregando');
          } catch (e) {
            log('error', 'Erro ao focar/recarregar aba original', e);
          }
        }
      }
      return { success: true };

    default:
      log('warn', 'Tipo de mensagem desconhecido', request.type);
      return { error: 'Unknown message type' };
  }
}

// Processar projeto encontrado
async function processProject(project) {
  if (!state.config.ENABLED) {
    return { action: 'skip', reason: 'Bot desativado' };
  }

  // Verificar se já tem uma proposta pendente ou processamento em andamento
  const stored = await chrome.storage.local.get(['pendingProposal', 'processingLock']);
  if (stored.pendingProposal) {
    return { action: 'skip', reason: 'Já existe uma proposta pendente sendo processada' };
  }

  // Verificar se existe lock de processamento ativo (menos de 30s)
  if (stored.processingLock) {
    const lockAge = Date.now() - stored.processingLock.timestamp;
    if (lockAge < 30000) {
      log('info', 'Lock de processamento ativo - verificando se é o mesmo processo');
      // Só permitir se for do mesmo content script que está enviando
    }
  }

  // Verificar rate limits
  if (!checkRateLimits()) {
    return { action: 'skip', reason: 'Rate limit atingido' };
  }

  // Aplicar filtros
  const filterResult = applyFilters(project);
  if (!filterResult.pass) {
    log('info', `Projeto filtrado: ${filterResult.reason}`, { title: project.title });
    return { action: 'skip', reason: filterResult.reason };
  }

  // Gerar proposta com IA
  try {
    const proposal = await generateProposal(project);

    if (!proposal.should_apply) {
      log('info', `IA decidiu não aplicar: ${proposal.reason}`, { title: project.title });
      return { action: 'skip', reason: proposal.reason };
    }

    log('info', `Proposta gerada para: ${project.title}`, proposal);

    // Se DRY_RUN, apenas logar
    if (state.config.DRY_RUN) {
      log('info', '[DRY RUN] Proposta que seria enviada', proposal);
      return {
        action: 'dry_run',
        proposal,
        message: 'Modo DRY RUN - proposta não enviada'
      };
    }

    // Salvar proposta pendente e abrir página do projeto
    const pendingProposal = {
      ...proposal,
      slug: project.slug,
      projectTitle: project.title,
      projectLink: project.link,
      autoSubmit: !state.config.DRY_RUN,
      createdAt: new Date().toISOString()
    };

    await chrome.storage.local.set({ pendingProposal });
    log('info', 'Proposta salva, abrindo página do projeto...');

    // Abrir a página do projeto (não diretamente o /messages/bid/ que dá 403)
    // O content script vai clicar no botão "Fazer uma proposta"
    const projectUrl = project.link || `https://www.workana.com/job/${project.slug}`;
    chrome.tabs.create({ url: projectUrl, active: true });

    return {
      action: 'opening_project',
      proposal: pendingProposal
    };

  } catch (error) {
    log('error', 'Erro ao gerar proposta', {
      message: error.message || 'Erro desconhecido',
      stack: error.stack,
      name: error.name
    });
    return { action: 'error', reason: error.message || 'Erro desconhecido' };
  }
}

// Verificar rate limits
function checkRateLimits() {
  const { max_proposals_per_hour, max_proposals_per_day } = state.config.RATE_LIMITS;
  const { proposals_sent } = state.stats.today;

  if (proposals_sent >= max_proposals_per_day) {
    log('warn', 'Limite diário de propostas atingido');
    return false;
  }

  // TODO: Implementar verificação por hora
  return true;
}

// Aplicar filtros ao projeto
function applyFilters(project) {
  const { max_existing_proposals, include_keywords, exclude_keywords } = state.config.FILTERS;

  log('info', '=== APLICANDO FILTROS ===', {
    projeto: project.title?.substring(0, 50),
    propostas: project.proposalsCount,
    max_propostas: max_existing_proposals,
    include_keywords: include_keywords,
    exclude_keywords: exclude_keywords
  });

  // NÃO filtrar por budget do cliente - enviamos proposta com nosso valor mínimo
  // independente do que o cliente está disposto a pagar

  // Verificar número de propostas
  if (project.proposalsCount && project.proposalsCount > max_existing_proposals) {
    log('warn', `FILTRO: Muitas propostas (${project.proposalsCount} > ${max_existing_proposals})`);
    return { pass: false, reason: `Muitas propostas existentes (${project.proposalsCount})` };
  }

  // Verificar keywords de inclusão
  if (include_keywords && include_keywords.length > 0) {
    const text = `${project.title} ${project.description}`.toLowerCase();
    const hasKeyword = include_keywords.some(kw => text.includes(kw.toLowerCase()));
    if (!hasKeyword) {
      log('warn', `FILTRO: Nenhuma keyword obrigatória encontrada`, { keywords: include_keywords });
      return { pass: false, reason: 'Nenhuma keyword obrigatória encontrada' };
    }
  }

  // Verificar keywords de exclusão
  if (exclude_keywords && exclude_keywords.length > 0) {
    const text = `${project.title} ${project.description}`.toLowerCase();
    const hasExcluded = exclude_keywords.some(kw => text.includes(kw.toLowerCase()));
    if (hasExcluded) {
      const found = exclude_keywords.find(kw => text.includes(kw.toLowerCase()));
      log('warn', `FILTRO: Keyword de exclusão encontrada: "${found}"`);
      return { pass: false, reason: `Keyword de exclusão encontrada: ${found}` };
    }
  }

  log('info', 'FILTRO: Projeto passou em todos os filtros ✓');
  return { pass: true };
}

// Gerar proposta usando OpenAI
async function generateProposal(project) {
  const { API_KEY, MODEL, PROFILE, PROPOSAL } = state.config;

  if (!API_KEY) {
    throw new Error('API Key não configurada');
  }

  // Construir prompt (usando replaceAll para substituir todas as ocorrências)
  let prompt = PROMPTS.proposal
    .replaceAll('{name}', PROFILE.name)
    .replaceAll('{skills}', PROFILE.skills.join(', '))
    .replaceAll('{years}', PROFILE.experience_years)
    .replaceAll('{min}', PROFILE.hourly_rate_min)
    .replaceAll('{max}', PROFILE.hourly_rate_max)
    .replaceAll('{portfolio}', PROFILE.portfolio_url)
    .replaceAll('{pricing_strategy}', PROPOSAL.pricing_strategy)
    .replaceAll('{title}', project.title)
    .replaceAll('{budget}', project.budgetText || project.budget || 'Não especificado')
    .replaceAll('{description}', project.description)
    .replaceAll('{required_skills}', project.skills?.join(', ') || 'Não especificado')
    .replaceAll('{min_days}', PROPOSAL.min_days)
    .replaceAll('{buffer}', Math.round((PROPOSAL.deadline_buffer - 1) * 100));

  const response = await callOpenAI(prompt, API_KEY, MODEL);
  const proposal = parseJSONResponse(response);

  // Validar e ajustar preço mínimo baseado no tipo de projeto
  if (proposal.should_apply) {
    return validateProposal(proposal, project);
  }

  return proposal;
}

// Limpar e parsear resposta JSON (remove markdown se houver)
function parseJSONResponse(text) {
  // Remover blocos de código markdown (```json ... ``` ou ``` ... ```)
  let cleaned = text.trim();

  // Remove ```json ou ``` do início
  if (cleaned.startsWith('```json')) {
    cleaned = cleaned.slice(7);
  } else if (cleaned.startsWith('```')) {
    cleaned = cleaned.slice(3);
  }

  // Remove ``` do final
  if (cleaned.endsWith('```')) {
    cleaned = cleaned.slice(0, -3);
  }

  return JSON.parse(cleaned.trim());
}

// Chamar API da OpenAI
async function callOpenAI(prompt, apiKey, model = 'gpt-4o-mini') {
  if (!apiKey) {
    throw new Error('API Key da OpenAI não configurada! Vá em Configurações e adicione sua API Key.');
  }

  log('info', 'Chamando OpenAI API...', { model, promptLength: prompt.length });

  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model,
        messages: [
          {
            role: 'system',
            content: 'Você é um assistente que ajuda freelancers. Sempre responda em JSON válido.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        temperature: 0.7,
        max_tokens: 1000
      })
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      const errorMsg = errorData.error?.message || response.statusText || `HTTP ${response.status}`;
      throw new Error(`OpenAI API Error: ${errorMsg}`);
    }

    const data = await response.json();

    if (!data.choices || !data.choices[0]) {
      throw new Error('Resposta inválida da OpenAI - sem choices');
    }

    log('info', 'OpenAI respondeu com sucesso');
    return data.choices[0].message.content;
  } catch (error) {
    if (error.message.includes('API Key')) {
      throw error;
    }
    if (error.name === 'TypeError' && error.message.includes('fetch')) {
      throw new Error('Erro de conexão - verifique sua internet');
    }
    throw error;
  }
}

// Processar mensagem de chat
async function processChatMessage(message, context) {
  if (!state.config.ENABLED || state.config.CHAT.mode === 'manual') {
    return { action: 'skip', reason: 'Chat automático desativado' };
  }

  // TODO: Implementar lógica de chat
  log('info', 'Mensagem de chat recebida', { message, context });

  return { action: 'pending', reason: 'Feature em desenvolvimento' };
}

// Aprovar ação pendente
async function approveAction(id) {
  const index = state.pendingApprovals.findIndex(a => a.id === id);
  if (index === -1) {
    return { success: false, error: 'Ação não encontrada' };
  }

  const action = state.pendingApprovals.splice(index, 1)[0];
  log('info', 'Ação aprovada', action);

  // TODO: Executar ação
  await saveState();

  return { success: true };
}

// Rejeitar ação pendente
async function rejectAction(id) {
  const index = state.pendingApprovals.findIndex(a => a.id === id);
  if (index === -1) {
    return { success: false, error: 'Ação não encontrada' };
  }

  const action = state.pendingApprovals.splice(index, 1)[0];
  log('info', 'Ação rejeitada', action);
  await saveState();

  return { success: true };
}

// Atualizar estatísticas após envio de proposta
export function updateStats(type) {
  state.stats.today[type]++;
  state.stats.total[type]++;
  saveState();
}

// Inicializar - carregar estado imediatamente
loadState().then(() => {
  stateLoaded = true;
  log('info', 'Estado carregado na inicialização');
});
