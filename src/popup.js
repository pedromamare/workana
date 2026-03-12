// Workana Bot - Popup Script

document.addEventListener('DOMContentLoaded', init);

// Estado local
let config = {};

async function init() {
  setupTabs();
  await loadState();
  await loadConfig();
  setupEventListeners();
}

// Sistema de abas
function setupTabs() {
  const tabs = document.querySelectorAll('.tab');
  const contents = document.querySelectorAll('.tab-content');

  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      const targetId = tab.dataset.tab;

      tabs.forEach(t => t.classList.remove('active'));
      contents.forEach(c => c.classList.remove('active'));

      tab.classList.add('active');
      document.getElementById(targetId).classList.add('active');

      // Atualizar dados ao trocar de aba
      if (targetId === 'pending') loadPending();
      if (targetId === 'logs') loadLogs();
    });
  });
}

// Carregar estado do background
async function loadState() {
  try {
    const response = await chrome.runtime.sendMessage({ type: 'GET_STATE' });

    // Toggle
    document.getElementById('toggleEnabled').checked = response.enabled;
    document.getElementById('statusText').textContent = response.enabled ? 'Ativado' : 'Desativado';

    // Stats
    if (response.stats) {
      document.getElementById('proposalsToday').textContent = response.stats.today?.proposals_sent || 0;
      document.getElementById('approvedToday').textContent = response.stats.today?.proposals_approved || 0;
      document.getElementById('chatsToday').textContent = response.stats.today?.chats_responded || 0;
      document.getElementById('totalProposals').textContent = response.stats.total?.proposals_sent || 0;
    }

    // Badge de pendentes
    document.getElementById('pendingBadge').textContent = response.pendingCount || 0;

  } catch (error) {
    console.error('Erro ao carregar estado:', error);
  }
}

// Carregar configurações
async function loadConfig() {
  try {
    config = await chrome.runtime.sendMessage({ type: 'GET_CONFIG' });

    // API
    document.getElementById('apiKey').value = config.API_KEY || '';
    document.getElementById('model').value = config.MODEL || 'gpt-4o-mini';

    // Perfil
    document.getElementById('profileName').value = config.PROFILE?.name || '';
    document.getElementById('profileSkills').value = config.PROFILE?.skills?.join(', ') || '';
    document.getElementById('profileYears').value = config.PROFILE?.experience_years || 5;
    document.getElementById('rateMin').value = config.PROFILE?.hourly_rate_min || 30;
    document.getElementById('rateMax').value = config.PROFILE?.hourly_rate_max || 80;
    document.getElementById('portfolio').value = config.PROFILE?.portfolio_url || '';
    document.getElementById('bio').value = config.PROFILE?.bio || '';

    // Filtros
    document.getElementById('minBudget').value = config.FILTERS?.min_budget || 100;
    document.getElementById('maxProposals').value = config.FILTERS?.max_existing_proposals || 50;
    document.getElementById('includeKeywords').value = config.FILTERS?.include_keywords?.join(', ') || '';
    document.getElementById('excludeKeywords').value = config.FILTERS?.exclude_keywords?.join(', ') || '';

    // Proposta
    document.getElementById('pricingStrategy').value = config.PROPOSAL?.pricing_strategy || 'competitive';
    document.getElementById('minDays').value = config.PROPOSAL?.min_days || 3;
    document.getElementById('deadlineBuffer').value = Math.round((config.PROPOSAL?.deadline_buffer - 1) * 100) || 30;

    // Limites
    document.getElementById('maxPerHour').value = config.RATE_LIMITS?.max_proposals_per_hour || 10;
    document.getElementById('maxPerDay').value = config.RATE_LIMITS?.max_proposals_per_day || 30;

    // Modo
    document.getElementById('dryRun').checked = config.DRY_RUN !== false;

    // Atualizar dashboard
    updateDashboardInfo();

  } catch (error) {
    console.error('Erro ao carregar configurações:', error);
  }
}

// Atualizar info no dashboard
function updateDashboardInfo() {
  document.getElementById('modeText').textContent = config.DRY_RUN ? 'DRY RUN' : 'PRODUÇÃO';
  document.getElementById('limitText').textContent =
    `${config.RATE_LIMITS?.max_proposals_per_day || 30} propostas/dia`;
}

// Salvar configurações
async function saveConfig() {
  const newConfig = {
    API_KEY: document.getElementById('apiKey').value,
    MODEL: document.getElementById('model').value,
    PROFILE: {
      name: document.getElementById('profileName').value,
      skills: parseCSV(document.getElementById('profileSkills').value),
      experience_years: parseInt(document.getElementById('profileYears').value) || 0,
      hourly_rate_min: parseInt(document.getElementById('rateMin').value) || 30,
      hourly_rate_max: parseInt(document.getElementById('rateMax').value) || 80,
      portfolio_url: document.getElementById('portfolio').value,
      bio: document.getElementById('bio').value
    },
    FILTERS: {
      min_budget: parseInt(document.getElementById('minBudget').value) || 100,
      max_existing_proposals: parseInt(document.getElementById('maxProposals').value) || 50,
      include_keywords: parseCSV(document.getElementById('includeKeywords').value),
      exclude_keywords: parseCSV(document.getElementById('excludeKeywords').value)
    },
    PROPOSAL: {
      pricing_strategy: document.getElementById('pricingStrategy').value,
      min_days: parseInt(document.getElementById('minDays').value) || 3,
      deadline_buffer: 1 + (parseInt(document.getElementById('deadlineBuffer').value) || 30) / 100
    },
    RATE_LIMITS: {
      ...config.RATE_LIMITS,
      max_proposals_per_hour: parseInt(document.getElementById('maxPerHour').value) || 10,
      max_proposals_per_day: parseInt(document.getElementById('maxPerDay').value) || 30
    },
    DRY_RUN: document.getElementById('dryRun').checked
  };

  try {
    const response = await chrome.runtime.sendMessage({
      type: 'SAVE_CONFIG',
      config: newConfig
    });

    if (response.success) {
      config = { ...config, ...newConfig };
      updateDashboardInfo();
      showNotification('Configurações salvas!', 'success');
    }
  } catch (error) {
    console.error('Erro ao salvar:', error);
    showNotification('Erro ao salvar', 'error');
  }
}

// Carregar ações pendentes
async function loadPending() {
  try {
    const pending = await chrome.runtime.sendMessage({ type: 'GET_PENDING' });
    const container = document.getElementById('pendingList');

    if (!pending || pending.length === 0) {
      container.innerHTML = '<p class="empty-state">Nenhuma ação pendente</p>';
      return;
    }

    container.innerHTML = pending.map(item => `
      <div class="pending-item" data-id="${item.id}">
        <div class="pending-info">
          <strong>${item.type}</strong>
          <p>${item.description}</p>
          <small>${new Date(item.timestamp).toLocaleString()}</small>
        </div>
        <div class="pending-actions">
          <button class="btn btn-small btn-success" onclick="approveAction('${item.id}')">Aprovar</button>
          <button class="btn btn-small btn-danger" onclick="rejectAction('${item.id}')">Rejeitar</button>
        </div>
      </div>
    `).join('');

  } catch (error) {
    console.error('Erro ao carregar pendentes:', error);
  }
}

// Aprovar ação
async function approveAction(id) {
  try {
    await chrome.runtime.sendMessage({ type: 'APPROVE_ACTION', id });
    await loadPending();
    await loadState();
    showNotification('Ação aprovada', 'success');
  } catch (error) {
    console.error('Erro ao aprovar:', error);
  }
}

// Rejeitar ação
async function rejectAction(id) {
  try {
    await chrome.runtime.sendMessage({ type: 'REJECT_ACTION', id });
    await loadPending();
    await loadState();
    showNotification('Ação rejeitada', 'info');
  } catch (error) {
    console.error('Erro ao rejeitar:', error);
  }
}

// Carregar logs
async function loadLogs() {
  try {
    const logs = await chrome.runtime.sendMessage({ type: 'GET_LOGS' });
    const container = document.getElementById('logsList');

    if (!logs || logs.length === 0) {
      container.innerHTML = '<p class="empty-state">Nenhum log registrado</p>';
      return;
    }

    container.innerHTML = logs.reverse().map(log => `
      <div class="log-item log-${log.level}">
        <span class="log-time">${new Date(log.timestamp).toLocaleTimeString()}</span>
        <span class="log-level">${log.level.toUpperCase()}</span>
        <span class="log-message">${log.message}</span>
        ${log.data ? `<pre class="log-data">${JSON.stringify(log.data, null, 2)}</pre>` : ''}
      </div>
    `).join('');

  } catch (error) {
    console.error('Erro ao carregar logs:', error);
  }
}

// Limpar logs
async function clearLogs() {
  try {
    await chrome.runtime.sendMessage({ type: 'CLEAR_LOGS' });
    await loadLogs();
    showNotification('Logs limpos', 'info');
  } catch (error) {
    console.error('Erro ao limpar logs:', error);
  }
}

// Event listeners
function setupEventListeners() {
  // Toggle
  document.getElementById('toggleEnabled').addEventListener('change', async (e) => {
    const response = await chrome.runtime.sendMessage({ type: 'TOGGLE_ENABLED' });
    document.getElementById('statusText').textContent = response.enabled ? 'Ativado' : 'Desativado';
  });

  // Salvar config
  document.getElementById('saveConfig').addEventListener('click', saveConfig);

  // Logs
  document.getElementById('refreshLogs').addEventListener('click', loadLogs);
  document.getElementById('clearLogs').addEventListener('click', clearLogs);

  // Limpar locks
  document.getElementById('clearLocks').addEventListener('click', clearLocks);
}

// Limpar locks travados
async function clearLocks() {
  try {
    await chrome.storage.local.remove(['pendingProposal', 'processingLock', 'originTabId']);
    showNotification('Locks limpos! Recarregue a página da Workana.', 'success');
  } catch (error) {
    console.error('Erro ao limpar locks:', error);
    showNotification('Erro ao limpar locks', 'error');
  }
}

// Utilitários
function parseCSV(str) {
  return str.split(',').map(s => s.trim()).filter(s => s.length > 0);
}

function showNotification(message, type = 'info') {
  // Criar notificação temporária
  const notification = document.createElement('div');
  notification.className = `notification notification-${type}`;
  notification.textContent = message;
  document.body.appendChild(notification);

  setTimeout(() => {
    notification.classList.add('fade-out');
    setTimeout(() => notification.remove(), 300);
  }, 2000);
}

// Expor funções para onclick inline
window.approveAction = approveAction;
window.rejectAction = rejectAction;
