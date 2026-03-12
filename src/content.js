// Workana Bot - Content Script
// Injeta na página da Workana para scraping e interação com DOM

(function() {
  'use strict';

  const LOG_PREFIX = '[WorkanaBot]';

  // Seletores DOM da Workana (descobertos inspecionando o site real)
  const SELECTORS = {
    // Listagem de projetos
    projectCard: '.project-item',
    projectHeader: '.project-header',
    projectTitle: '.project-title a span[title]',
    projectTitleFallback: '.project-title a',
    projectLink: '.project-title a[href*="/job/"]',
    projectDate: '.project-main-details .date',
    projectProposals: '.project-main-details .bids',
    projectDescription: '.project-details',
    projectSkills: '.skills a.skill h3',
    projectBudget: '.budget .values > span',

    // Paginação
    pagination: '.pagination',
    nextPage: '.pagination a[rel="next"], .pagination .next a, .pagination li:last-child a',

    // Botão para fazer proposta
    bidButton: '.btn-inverse, button[class*="bid"]',
    bidLink: 'a[href*="/messages/bid/"]',

    // Formulário de proposta
    proposalForm: 'form.bid-form',
    proposalAmount: 'input[name="bid[amount]"]',
    proposalHours: 'input[name="bid[hours]"]',
    proposalDeadline: 'input[name="bid[deliveryTime]"]',
    proposalMessage: 'textarea[name="bid[content]"]',
    proposalSubmit: 'input[type="submit"], button[type="submit"]',

    // Perguntas do projeto (campos obrigatórios extras)
    projectQuestions: '#projectQuestions input, #projectQuestions textarea, #projectQuestions select',
    availabilityQuestion: 'input[name*="availability_to_start"]',

    // Chat/Mensagens (a confirmar na página de mensagens)
    chatContainer: '.chat-container, .messages-container',
    chatMessages: '.message, [class*="message-item"]',
    chatInput: 'textarea[class*="chat"], textarea[class*="message"]',
    chatSend: 'button[class*="send"], button[type="submit"]'
  };

  // Estado local
  let processedProjects = new Set();
  let observer = null;
  let isProcessingProposal = false; // Flag para evitar múltiplas propostas simultâneas
  let processingLockId = null; // ID único para lock de processamento
  let debounceTimer = null; // Timer para debounce global

  // VERSÃO - para debug
  console.log('[WorkanaBot] Content v2.0 - ' + new Date().toLocaleTimeString());

  // Limpar locks antigos automaticamente na inicialização
  chrome.storage.local.get(['processingLock'], (stored) => {
    if (stored.processingLock) {
      const lockAge = Date.now() - stored.processingLock.timestamp;
      if (lockAge > 10000) { // Se lock tem mais de 10 segundos, limpar
        console.log('[WorkanaBot] Limpando lock antigo (' + Math.round(lockAge/1000) + 's)');
        chrome.storage.local.remove(['processingLock']);
      }
    }
  });

  // Logging
  function log(message, data = null) {
    if (data) {
      console.log(`${LOG_PREFIX} ${message}`, data);
    } else {
      console.log(`${LOG_PREFIX} ${message}`);
    }
  }

  // Categorias permitidas para enviar propostas
  const ALLOWED_CATEGORIES = ['it-programming', 'ti-programacao'];

  // Detectar tipo de página
  function detectPageType() {
    const url = window.location.href;
    if (url.includes('/jobs') || url.includes('/projects')) {
      return 'project_list';
    } else if (url.includes('/messages/bid/')) {
      // Página de formulário de proposta
      return 'proposal_form';
    } else if (url.match(/\/job\/[^/]+/)) {
      return 'project_detail';
    } else if (url.includes('/inbox/') || url.includes('/messages/index/')) {
      // Página de chat/mensagens após enviar proposta
      return 'proposal_sent';
    } else if (url.includes('/messages') || url.includes('/chat')) {
      return 'chat';
    }
    return 'other';
  }

  // Verificar se está na categoria permitida
  function isAllowedCategory() {
    const url = window.location.href;
    // Se não tem filtro de categoria na URL, não processar automaticamente
    if (!url.includes('category=')) {
      log('URL sem filtro de categoria - ignorando');
      return false;
    }
    // Verificar se a categoria é permitida
    const hasAllowedCategory = ALLOWED_CATEGORIES.some(cat => url.includes(`category=${cat}`));
    if (!hasAllowedCategory) {
      log('Categoria não permitida - ignorando');
      return false;
    }
    return true;
  }

  // Verificar se já enviamos proposta para este projeto
  function alreadyApplied(card) {
    // Pegar todo o texto e HTML do card para verificar
    const cardHTML = card.innerHTML;
    const cardText = card.textContent;

    // DEBUG - log para ver o que está sendo verificado
    const hasMessagesText = cardText.includes('Ir para as mensagens');
    const hasMessagesLink = cardHTML.includes('/messages/index/');
    const hasEmContato = cardText.includes('Em contato');

    if (hasMessagesText || hasMessagesLink || hasEmContato) {
      log('DEBUG alreadyApplied:', { hasMessagesText, hasMessagesLink, hasEmContato });
      return true;
    }

    return false;
  }

  // Extrair dados de um card de projeto
  function extractProjectData(card) {
    try {
      // Verificar se já aplicamos para este projeto
      if (alreadyApplied(card)) {
        return null; // Retorna null para ignorar
      }

      // Título - tentar pegar do atributo title primeiro (mais completo)
      const titleSpan = card.querySelector(SELECTORS.projectTitle);
      const titleFallback = card.querySelector(SELECTORS.projectTitleFallback);
      const title = titleSpan?.getAttribute('title') ||
                    titleSpan?.textContent?.trim() ||
                    titleFallback?.textContent?.trim() || '';

      // Link do projeto
      const linkElement = card.querySelector(SELECTORS.projectLink);
      const link = linkElement?.href || '';

      // Extrair slug do link
      const slugMatch = link.match(/\/job\/([^?]+)/);
      const slug = slugMatch ? slugMatch[1] : '';

      // Budget
      const budgetEl = card.querySelector(SELECTORS.projectBudget);
      const budgetText = budgetEl?.textContent?.trim() || '';

      // Extrair valor numérico do budget (pegar o maior valor se for range)
      let budget = 0;
      const budgetNumbers = budgetText.match(/[\d.,]+/g);
      if (budgetNumbers) {
        budget = Math.max(...budgetNumbers.map(n =>
          parseFloat(n.replace(/\./g, '').replace(',', '.'))
        ));
      }

      // Descrição
      const descriptionEl = card.querySelector(SELECTORS.projectDescription);
      const description = descriptionEl?.textContent?.trim() || '';

      // Skills
      const skillElements = card.querySelectorAll(SELECTORS.projectSkills);
      const skills = Array.from(skillElements).map(el => el.textContent.trim());

      // Propostas
      const proposalsEl = card.querySelector(SELECTORS.projectProposals);
      const proposalsText = proposalsEl?.textContent?.trim() || '';
      const proposalsMatch = proposalsText.match(/\d+/);
      const proposalsCount = proposalsMatch ? parseInt(proposalsMatch[0]) : 0;

      // Data de publicação
      const dateEl = card.querySelector(SELECTORS.projectDate);
      const postedDate = dateEl?.textContent?.trim() || '';

      return {
        slug,
        title,
        description,
        budget,
        budgetText,
        skills,
        proposalsCount,
        postedDate,
        link,
        extractedAt: new Date().toISOString()
      };
    } catch (error) {
      log('Erro ao extrair dados do projeto', error);
      return null;
    }
  }

  // Adquirir lock para processamento (previne race conditions)
  async function acquireProcessingLock() {
    const myLockId = `lock_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    // Verificar se já existe um lock ativo
    const stored = await chrome.storage.local.get(['processingLock', 'pendingProposal']);

    // Se já tem proposta pendente, não processar
    if (stored.pendingProposal) {
      log('Proposta pendente existe - lock negado');
      return null;
    }

    // Se já tem lock de processamento, verificar se ainda é válido (timeout de 15s)
    if (stored.processingLock) {
      const lockAge = Date.now() - stored.processingLock.timestamp;
      if (lockAge < 15000) { // Reduzido para 15s
        log('Lock existente ainda válido (' + Math.round(lockAge/1000) + 's) - lock negado');
        return null;
      }
      log('Lock antigo expirado (' + Math.round(lockAge/1000) + 's) - substituindo');
      // Limpar lock antigo
      await chrome.storage.local.remove(['processingLock']);
    }

    // Tentar adquirir o lock
    await chrome.storage.local.set({
      processingLock: {
        id: myLockId,
        timestamp: Date.now()
      }
    });

    // Verificar se conseguimos o lock (para evitar race condition entre tabs)
    await sleep(100);
    const verify = await chrome.storage.local.get(['processingLock']);
    if (verify.processingLock?.id === myLockId) {
      log('Lock adquirido:', myLockId);
      processingLockId = myLockId;
      return myLockId;
    }

    log('Falha ao verificar lock - outra instância ganhou');
    return null;
  }

  // Liberar lock de processamento
  async function releaseProcessingLock(lockId) {
    if (!lockId) return;

    const stored = await chrome.storage.local.get(['processingLock']);
    if (stored.processingLock?.id === lockId) {
      await chrome.storage.local.remove(['processingLock']);
      log('Lock liberado:', lockId);
    }
    processingLockId = null;
  }

  // Processar lista de projetos
  async function processProjectList() {
    // Verificação rápida de flag local primeiro
    if (isProcessingProposal) {
      log('Já está processando (flag local) - ignorando');
      return;
    }

    // Marcar flag local imediatamente
    isProcessingProposal = true;

    // Tentar adquirir lock no storage
    const lockId = await acquireProcessingLock();
    if (!lockId) {
      isProcessingProposal = false;
      return;
    }

    try {
      const projectCards = document.querySelectorAll(SELECTORS.projectCard);

      if (projectCards.length === 0) {
        log('❌ Nenhum projeto encontrado - seletor errado?');
        log('Seletor usado:', SELECTORS.projectCard);
        return;
      }

      log(`✅ Encontrados ${projectCards.length} projetos na página`);

      let cardIndex = 0;
      let pulados = { jaAplicou: 0, semDados: 0, jaProcessado: 0, enviados: 0 };

      for (const card of projectCards) {
        cardIndex++;

        // Pegar título para log
        const titleEl = card.querySelector('.project-title a span[title], .project-title a');
        const cardTitle = titleEl?.getAttribute('title') || titleEl?.textContent?.trim() || 'sem título';

        log(`\n[${cardIndex}/${projectCards.length}] ===== ${cardTitle.substring(0, 50)} =====`);

        // Verificar novamente antes de cada projeto
        const checkStored = await chrome.storage.local.get(['pendingProposal']);
        if (checkStored.pendingProposal) {
          log('⏸️ Proposta pendente detectada durante loop - parando');
          return;
        }

        // Verificar se já aplicamos
        const jaAplicou = alreadyApplied(card);

        if (jaAplicou) {
          log(`⏭️ PULADO - Já aplicamos para este projeto`);
          pulados.jaAplicou++;
          continue;
        }

        const projectData = extractProjectData(card);

        if (!projectData || !projectData.title) {
          log(`⏭️ PULADO - Não conseguiu extrair dados do projeto`);
          pulados.semDados++;
          continue;
        }

        // Usar slug como ID único
        const projectId = projectData.slug || projectData.link;

        if (processedProjects.has(projectId)) {
          log(`⏭️ PULADO - Já processado nesta sessão (${projectId})`);
          pulados.jaProcessado++;
          continue;
        }
        processedProjects.add(projectId);

        log('Projeto encontrado:', {
          titulo: projectData.title.substring(0, 50) + '...',
          budget: projectData.budgetText,
          propostas: projectData.proposalsCount,
          skills: projectData.skills.slice(0, 3)
        });

        // Enviar para background processar
        try {
          log(`📤 Enviando para background...`);
          const response = await chrome.runtime.sendMessage({
            type: 'PROJECT_FOUND',
            project: projectData
          });

          log(`📥 Resposta do background:`, response);

          if (response && response.action === 'opening_project') {
            log('🚀 Abrindo projeto para enviar proposta - PARANDO');
            pulados.enviados++;
            processingLockId = null;
            return;
          }

          if (response && response.action === 'skip') {
            log(`⏭️ Background ignorou: ${response.reason}`);
          }

          if (response && response.action === 'dry_run') {
            log(`🧪 DRY RUN - proposta gerada mas não enviada`);
          }
        } catch (error) {
          log('❌ Erro ao comunicar com background', error);
        }

        // Delay entre projetos
        await sleep(300);
      }

      log(`\n========== RESUMO ==========`);
      log(`Total na página: ${projectCards.length}`);
      log(`Já aplicamos: ${pulados.jaAplicou}`);
      log(`Sem dados: ${pulados.semDados}`);
      log(`Já processados: ${pulados.jaProcessado}`);
      log(`Enviados: ${pulados.enviados}`);
      log(`============================\n`);

      // Se processou todos os projetos da página, ir para próxima página
      await goToNextPage();

    } finally {
      // Só liberar o lock se não foi aberto um projeto
      if (processingLockId === lockId) {
        await releaseProcessingLock(lockId);
      }
      isProcessingProposal = false;
    }
  }

  // Navegar para a próxima página de projetos
  async function goToNextPage() {
    // Encontrar o item ativo (página atual) e pegar o próximo
    const pagination = document.querySelector('.pagination');
    if (!pagination) {
      log('Paginação não encontrada');
      return false;
    }

    const activeItem = pagination.querySelector('li.active');
    if (!activeItem) {
      log('Página ativa não encontrada');
      return false;
    }

    // Pegar o próximo <li> após o ativo
    const nextItem = activeItem.nextElementSibling;
    if (!nextItem) {
      log('Não há próxima página - última página alcançada');
      return false;
    }

    const nextPageLink = nextItem.querySelector('a');
    if (!nextPageLink) {
      log('Link da próxima página não encontrado');
      return false;
    }

    const href = nextPageLink.getAttribute('href');
    log('Navegando para próxima página:', href);

    // Aguardar um pouco antes de navegar
    await sleep(2000);

    // Navegar para próxima página
    window.location.href = href;

    return true;
  }

  // Preencher formulário de proposta
  async function fillProposalForm(proposal) {
    log('Preenchendo formulário de proposta', proposal);

    const form = document.querySelector(SELECTORS.proposalForm);
    if (!form) {
      log('Formulário de proposta não encontrado');
      return { success: false, error: 'Formulário não encontrado' };
    }

    try {
      // Preencher valor
      const amountInput = form.querySelector(SELECTORS.proposalAmount);
      if (amountInput) {
        log('Preenchendo valor:', proposal.amount);
        await simulateTyping(amountInput, proposal.amount.toString());
      }

      // Preencher prazo (formato: "X dias")
      const deadlineInput = form.querySelector(SELECTORS.proposalDeadline);
      if (deadlineInput) {
        const deadlineText = `${proposal.deadline} dias`;
        log('Preenchendo prazo:', deadlineText);
        await simulateTyping(deadlineInput, deadlineText);
      }

      // Preencher mensagem
      const messageInput = form.querySelector(SELECTORS.proposalMessage);
      if (messageInput) {
        log('Preenchendo mensagem...');
        await simulateTyping(messageInput, proposal.message);
      }

      // Preencher perguntas obrigatórias do projeto
      await fillProjectQuestions(proposal);

      log('Formulário preenchido com sucesso!');
      log('autoSubmit:', proposal.autoSubmit);

      // Submeter automaticamente se não estiver em DRY_RUN
      const submitBtn = form.querySelector(SELECTORS.proposalSubmit);
      log('Botão submit encontrado:', !!submitBtn);

      if (submitBtn && proposal.autoSubmit) {
        log('Enviando proposta...');
        submitBtn.click();

        // Aguardar um momento para garantir que o envio foi processado
        await sleep(3000);

        log('Notificando background e fechando aba...');

        // Notificar o background que a proposta foi enviada e fechar esta aba
        try {
          const response = await chrome.runtime.sendMessage({
            type: 'PROPOSAL_SUBMITTED',
            project: {
              title: proposal.projectTitle,
              slug: proposal.slug
            },
            closeTab: true // Solicitar fechamento da aba
          });
          log('Resposta do background:', response);
        } catch (e) {
          log('Erro ao notificar background:', e);
          // Fallback: tentar fechar via window.close()
          log('Tentando fechar aba via window.close()...');
          window.close();
        }

        return { success: true, message: 'Proposta enviada!' };
      } else {
        log('Modo DRY_RUN ou botão não encontrado - não submetendo');
      }

      return { success: true, message: 'Formulário preenchido (aguardando confirmação manual)' };

    } catch (error) {
      log('Erro ao preencher formulário', error);
      return { success: false, error: error.message };
    }
  }

  // Preencher perguntas obrigatórias do projeto
  async function fillProjectQuestions(proposal) {
    const questions = document.querySelectorAll(SELECTORS.projectQuestions);

    if (questions.length === 0) {
      log('Nenhuma pergunta extra encontrada');
      return;
    }

    log(`Encontradas ${questions.length} perguntas do projeto`);

    for (const question of questions) {
      const name = question.name || '';
      const label = question.closest('.form-group')?.querySelector('label')?.textContent?.trim() || '';

      log('Preenchendo pergunta:', label || name);

      // Respostas padrão baseadas no tipo de pergunta
      let answer = '';

      if (name.includes('availability_to_start') || label.toLowerCase().includes('disponibilidade')) {
        answer = 'Imediata - posso começar assim que o projeto for aprovado';
      } else if (label.toLowerCase().includes('experiência') || label.toLowerCase().includes('experience')) {
        answer = `Tenho mais de 10 anos de experiência na área e já trabalhei em projetos similares.`;
      } else if (label.toLowerCase().includes('prazo') || label.toLowerCase().includes('deadline')) {
        answer = `${proposal.deadline} dias`;
      } else if (label.toLowerCase().includes('valor') || label.toLowerCase().includes('preço')) {
        answer = `R$ ${proposal.amount}`;
      } else if (question.tagName === 'SELECT') {
        // Para select, selecionar a primeira opção não vazia
        const options = question.querySelectorAll('option');
        for (const opt of options) {
          if (opt.value && opt.value !== '') {
            question.value = opt.value;
            question.dispatchEvent(new Event('change', { bubbles: true }));
            break;
          }
        }
        continue;
      } else {
        // Resposta genérica para outras perguntas
        answer = 'Sim, tenho total disponibilidade e interesse no projeto. Posso discutir mais detalhes após a aprovação.';
      }

      if (question.tagName === 'TEXTAREA' || question.tagName === 'INPUT') {
        await simulateTyping(question, answer);
      }

      await sleep(300);
    }
  }

  // Clicar no botão "Fazer uma proposta"
  async function clickMakeProposalButton() {
    // Variações do texto do botão em português e espanhol
    const buttonTexts = [
      'fazer uma proposta',
      'fazer proposta',
      'enviar proposta',
      'aplicar',
      'postular',
      'enviar oferta',
      'make a proposal',
      'send proposal'
    ];

    // Procurar em todos os elementos clicáveis
    const clickables = document.querySelectorAll('button, a.btn, a[href*="/messages/bid/"], .btn-primary, .btn-inverse');

    for (const el of clickables) {
      const text = el.textContent.trim().toLowerCase();
      const href = el.getAttribute('href') || '';

      // Verificar se é um link direto para /messages/bid/
      if (href.includes('/messages/bid/')) {
        log('Link para formulário de proposta encontrado:', href);
        el.click();
        await sleep(1500);
        return true;
      }

      // Verificar pelo texto do botão
      for (const btnText of buttonTexts) {
        if (text.includes(btnText)) {
          log('Clicando em:', text);
          el.click();
          await sleep(1500);
          return true;
        }
      }
    }

    log('Botão "Fazer uma proposta" não encontrado');
    log('Elementos encontrados:', Array.from(clickables).map(e => e.textContent.trim().substring(0, 30)));
    return false;
  }

  // Simular digitação humana
  async function simulateTyping(element, text) {
    element.focus();
    element.value = '';

    for (const char of text) {
      element.value += char;

      // Disparar eventos para ativar validações
      element.dispatchEvent(new Event('input', { bubbles: true }));
      element.dispatchEvent(new Event('change', { bubbles: true }));

      // Delay variável para simular humano
      await sleep(getRandomDelay(30, 80));
    }

    element.blur();
  }

  // Monitorar chat
  function initChatMonitor() {
    const chatContainer = document.querySelector(SELECTORS.chatContainer);
    if (!chatContainer) {
      return;
    }

    log('Iniciando monitoramento de chat');

    const chatObserver = new MutationObserver(async (mutations) => {
      for (const mutation of mutations) {
        for (const node of mutation.addedNodes) {
          if (node.nodeType === Node.ELEMENT_NODE) {
            const messageEl = node.closest(SELECTORS.chatMessages) || node.querySelector(SELECTORS.chatMessages);
            if (messageEl) {
              await processNewChatMessage(messageEl);
            }
          }
        }
      }
    });

    chatObserver.observe(chatContainer, {
      childList: true,
      subtree: true
    });
  }

  // Processar nova mensagem de chat
  async function processNewChatMessage(messageEl) {
    const messageText = messageEl.textContent?.trim();
    if (!messageText) return;

    log('Nova mensagem de chat detectada', messageText);

    try {
      const response = await chrome.runtime.sendMessage({
        type: 'CHAT_MESSAGE',
        message: messageText,
        context: {
          url: window.location.href
          // TODO: Extrair mais contexto
        }
      });

      if (response.action === 'reply') {
        await sendChatMessage(response.message);
      }
    } catch (error) {
      log('Erro ao processar mensagem de chat', error);
    }
  }

  // Enviar mensagem no chat
  async function sendChatMessage(message) {
    const input = document.querySelector(SELECTORS.chatInput);
    const sendBtn = document.querySelector(SELECTORS.chatSend);

    if (!input || !sendBtn) {
      log('Elementos do chat não encontrados');
      return;
    }

    await simulateTyping(input, message);
    // sendBtn.click(); // Descomentar quando pronto
    log('Mensagem preparada (envio desabilitado)', message);
  }

  // Observar mudanças na página (para projetos carregados dinamicamente)
  function initProjectObserver() {
    // Verificar novamente se está na categoria permitida (para evitar bypass)
    if (!isAllowedCategory()) {
      log('Categoria não permitida - parando observador');
      return;
    }

    // Verificar se existem projetos na página
    const projectCards = document.querySelectorAll(SELECTORS.projectCard);

    if (projectCards.length === 0) {
      log('Nenhum projeto encontrado ainda - aguardando...');
      // Tentar novamente após um tempo
      setTimeout(() => initProjectObserver(), 2000);
      return;
    }

    log(`Encontrados ${projectCards.length} projetos na página`);

    // Processar projetos imediatamente
    processProjectList();

    // Observar mudanças para novos projetos (scroll infinito, etc)
    const container = document.querySelector('.container.main') || document.body;
    let lastProjectCount = projectCards.length;

    observer = new MutationObserver(async (mutations) => {
      // Verificar categoria antes de processar
      if (!isAllowedCategory()) return;

      // Verificar se já está processando
      if (isProcessingProposal) return;

      // Debounce global para evitar múltiplas chamadas
      if (debounceTimer) {
        clearTimeout(debounceTimer);
      }

      debounceTimer = setTimeout(async () => {
        // Verificar novamente após debounce
        if (isProcessingProposal) return;

        const newCards = document.querySelectorAll(SELECTORS.projectCard);
        if (newCards.length > lastProjectCount) {
          log('Novos projetos detectados');
          lastProjectCount = newCards.length;
          await processProjectList();
        }
      }, 1000); // Aumentado para 1 segundo
    });

    observer.observe(container, {
      childList: true,
      subtree: true
    });
  }

  // Tratar página após proposta enviada (redirecionou para /messages/index/)
  async function handleProposalSent() {
    log('Proposta enviada com sucesso! Página de mensagens detectada.');

    // Verificar se há proposta pendente (significa que acabamos de enviar)
    const stored = await chrome.storage.local.get(['pendingProposal']);

    if (stored.pendingProposal) {
      log('Notificando background e fechando aba...');

      try {
        await chrome.runtime.sendMessage({
          type: 'PROPOSAL_SUBMITTED',
          project: {
            title: stored.pendingProposal.projectTitle,
            slug: stored.pendingProposal.slug
          },
          closeTab: true
        });
        log('Background notificado');
      } catch (e) {
        log('Erro ao notificar background:', e);
        // Limpar manualmente e fechar
        await chrome.storage.local.remove(['pendingProposal', 'processingLock']);
        window.close();
      }
    } else {
      log('Nenhuma proposta pendente - página de chat normal');
    }
  }

  // Utilitários
  function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  function getRandomDelay(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  // Listener de mensagens do background
  chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    switch (request.type) {
      case 'FILL_PROPOSAL':
        fillProposalForm(request.proposal).then(sendResponse);
        return true;

      case 'PING':
        sendResponse({ status: 'alive', page: detectPageType() });
        return false;

      default:
        return false;
    }
  });

  // Inicialização
  async function init() {
    log('Content script carregado');
    log('URL atual:', window.location.href);
    const pageType = detectPageType();
    log('Tipo de página:', pageType);

    switch (pageType) {
      case 'project_list':
        // Só processar se estiver na categoria permitida
        if (isAllowedCategory()) {
          log('Categoria permitida - iniciando monitoramento');
          initProjectObserver();
        }
        break;

      case 'proposal_form':
        // Página do formulário de proposta (/messages/bid/...)
        await initProposalFormPage();
        break;

      case 'project_detail':
        await initProjectDetailPage();
        break;

      case 'proposal_sent':
        // Página após enviar proposta - notificar sucesso e fechar
        await handleProposalSent();
        break;

      case 'chat':
        initChatMonitor();
        break;

      default:
        log('Página não monitorada');
    }
  }

  // Inicializar página do formulário de proposta (/messages/bid/...)
  async function initProposalFormPage() {
    log('Página de formulário de proposta detectada');

    // Aguardar a página carregar
    await sleep(2000);

    // Verificar se há proposta pendente
    const stored = await chrome.storage.local.get(['pendingProposal']);
    const pendingProposal = stored.pendingProposal;

    if (!pendingProposal) {
      log('Nenhuma proposta pendente encontrada');
      return;
    }

    log('Proposta pendente encontrada:', {
      titulo: pendingProposal.projectTitle?.substring(0, 50),
      valor: pendingProposal.amount,
      prazo: pendingProposal.deadline
    });

    // Verificar se o formulário existe
    const form = document.querySelector(SELECTORS.proposalForm);
    log('Formulário encontrado?', !!form);

    if (form) {
      log('Iniciando preenchimento do formulário...');
      const result = await fillProposalForm(pendingProposal);
      log('Resultado do preenchimento:', result);

      // Limpar proposta pendente
      await clearPendingProposal();
      log('Proposta pendente limpa do storage');
    } else {
      log('ERRO: Formulário não encontrado na página');
      // Limpar para não ficar travado
      await clearPendingProposal();
    }
  }

  // Inicializar página de detalhe do projeto (/job/...)
  async function initProjectDetailPage() {
    log('Página de projeto detectada');

    // Aguardar a página carregar completamente
    await sleep(2000);

    // Verificar se há proposta pendente no storage
    const pendingProposal = await getPendingProposal();

    if (pendingProposal) {
      log('Proposta pendente encontrada:', {
        titulo: pendingProposal.projectTitle?.substring(0, 50),
        valor: pendingProposal.amount,
        prazo: pendingProposal.deadline
      });

      // Verificar se o formulário já está visível
      let form = document.querySelector(SELECTORS.proposalForm);
      log('Formulário encontrado na página?', !!form);

      if (!form) {
        // Clicar no botão para abrir o formulário
        log('Procurando botão "Fazer uma proposta"...');
        const clicked = await clickMakeProposalButton();
        if (clicked) {
          log('Botão clicado, aguardando formulário...');
          await sleep(3000);
          form = document.querySelector(SELECTORS.proposalForm);
          log('Formulário após clique?', !!form);
        }
      }

      if (form) {
        log('Iniciando preenchimento do formulário...');
        const result = await fillProposalForm(pendingProposal);
        log('Resultado do preenchimento:', result);

        // Limpar proposta pendente
        await clearPendingProposal();
        log('Proposta pendente limpa do storage');
      } else {
        log('ERRO: Formulário não encontrado após clicar no botão');
        // Limpar proposta pendente para não ficar travado
        await clearPendingProposal();
      }
    } else {
      log('Nenhuma proposta pendente para este projeto');
    }
  }

  // Obter proposta pendente do storage
  async function getPendingProposal() {
    try {
      const url = window.location.href;
      const slugMatch = url.match(/\/job\/([^?]+)/);
      const currentSlug = slugMatch ? slugMatch[1] : null;

      if (!currentSlug) return null;

      const stored = await chrome.storage.local.get(['pendingProposal']);
      if (stored.pendingProposal && stored.pendingProposal.slug === currentSlug) {
        return stored.pendingProposal;
      }
      return null;
    } catch (error) {
      log('Erro ao obter proposta pendente', error);
      return null;
    }
  }

  // Limpar proposta pendente e liberar lock
  async function clearPendingProposal() {
    try {
      await chrome.storage.local.remove(['pendingProposal', 'processingLock']);
      log('Proposta pendente e lock removidos');
    } catch (error) {
      log('Erro ao limpar proposta pendente', error);
    }
  }

  // Aguardar DOM estar pronto
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
