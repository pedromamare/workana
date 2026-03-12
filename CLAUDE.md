# Workana Auto Proposal Bot - Chrome Extension

## Visão Geral do Projeto

Extensão Chrome que automatiza o envio de propostas na plataforma Workana e gerencia negociações via chat usando IA (Claude/OpenAI).

### Objetivos Principais

1. **Monitorar novos projetos** na Workana que matchem com o perfil do freelancer
2. **Gerar propostas personalizadas** usando LLM, incluindo valor e prazo adequados
3. **Enviar propostas automaticamente** (ou semi-automaticamente com aprovação)
4. **Monitorar chat** e responder/negociar usando IA
5. **Dashboard de controle** para visualizar atividade, aprovar ações pendentes e ajustar configurações

---

## Stack Técnica

- **Chrome Extension Manifest V3**
- **Vanilla JavaScript** (sem frameworks para manter leve)
- **Chrome Storage API** para persistência local
- **Anthropic API** (Claude) ou **OpenAI API** para geração de conteúdo
- **CSS puro** para estilização da popup

---

## Arquitetura

```
workana-bot/
├── manifest.json           # Configuração da extensão
├── config/
│   └── settings.js         # Configurações do usuário (perfil, filtros, limites)
├── src/
│   ├── background.js       # Service worker - coordena tudo, chama APIs
│   ├── content.js          # Injeta na Workana - scraping e interação DOM
│   ├── popup.html          # Interface da extensão
│   ├── popup.js            # Lógica da popup
│   └── styles.css          # Estilos da popup e injeções
├── assets/
│   ├── icon16.png
│   ├── icon48.png
│   └── icon128.png
└── CLAUDE.md               # Este arquivo
```

### Fluxo de Dados

```
[Workana Page] 
    ↓ (content.js extrai dados)
[Background Service Worker]
    ↓ (processa, aplica filtros)
[API de IA] ← (gera proposta/resposta)
    ↓
[Background] 
    ↓ (envia comando)
[Content Script]
    ↓ (preenche formulário/chat)
[Workana Page]
```

---

## Funcionalidades Detalhadas

### 1. Monitoramento de Projetos

O content script deve:
- Detectar quando o usuário está na página de listagem de projetos (`/jobs`, `/projects`)
- Usar MutationObserver para detectar novos projetos carregados dinamicamente
- Extrair de cada projeto:
  - Título
  - Budget (valor numérico e texto original)
  - Descrição
  - Skills/tags requeridas
  - Número de propostas já enviadas
  - Link para o projeto
  - Idioma (se disponível)

### 2. Sistema de Filtros

Antes de processar um projeto, verificar:
- Budget mínimo configurado
- Máximo de propostas já existentes
- Keywords obrigatórias (pelo menos uma deve estar presente)
- Keywords de exclusão (nenhuma pode estar presente)
- Categorias de interesse

### 3. Geração de Proposta com IA

O LLM recebe:
- **Dados do projeto**: título, descrição, budget, skills
- **Perfil do freelancer**: nome, skills, experiência, taxa horária, bio, portfolio
- **Estratégia de pricing**: competitiva, premium ou budget
- **Regras**: prazo mínimo, buffer de segurança

O LLM deve retornar JSON com:
```json
{
  "should_apply": true,
  "reason": "Projeto alinhado com skills de React Native",
  "amount": 500,
  "deadline": 14,
  "message": "Olá! Vi seu projeto e tenho experiência direta com...",
  "confidence": 0.85
}
```

### 4. Preenchimento do Formulário de Proposta

**IMPORTANTE**: Os seletores CSS precisam ser descobertos inspecionando o DOM real da Workana.

Campos obrigatórios a preencher:
- **Valor/Amount**: input numérico com o preço proposto
- **Prazo/Deadline**: input numérico com dias para entrega
- **Mensagem/Descrição**: textarea com a proposta personalizada

O preenchimento deve:
- Simular digitação humana (caractere por caractere com delays)
- Disparar eventos `input` e `change` para ativar validações do site
- Aguardar entre campos
- NÃO submeter automaticamente no início (manter comentado para testes)

### 5. Sistema de Chat/Negociação

Monitorar a página de mensagens:
- Detectar novas mensagens do cliente
- Extrair histórico da conversa
- Extrair contexto do projeto associado

Tipos de mensagem e comportamento:
| Tipo | Ação Automática | Requer Aprovação |
|------|-----------------|------------------|
| Saudação | ✅ Responder | ❌ |
| Pedido de portfolio | ✅ Enviar link | ❌ |
| Verificar disponibilidade | ✅ Confirmar | ❌ |
| Pergunta simples | ✅ Responder | ❌ |
| Negociação de preço | ❌ | ✅ |
| Mudança de prazo | ❌ | ✅ |
| Mudança de escopo | ❌ | ✅ |
| Aceitar contrato | ❌ | ✅ |

### 6. Rate Limiting (Anti-detecção)

Para não parecer bot:
- Delay aleatório entre propostas (30s a 2min)
- Máximo de propostas por hora (configurável, sugestão: 10)
- Máximo de propostas por dia (configurável, sugestão: 30)
- Simular velocidade de digitação humana
- Herdar sessão autenticada do browser (não fazer login programático)

### 7. Interface da Popup

Abas:
1. **Dashboard**: Status (ligado/desligado), estatísticas do dia, últimas ações
2. **Configurações**: API key, perfil, filtros, limites
3. **Pendentes**: Ações aguardando aprovação (negociações)
4. **Logs**: Histórico de atividades para debug

---

## Configurações do Usuário

```javascript
{
  // API
  AI_PROVIDER: 'anthropic', // ou 'openai'
  API_KEY: 'sk-...',
  
  // Perfil
  PROFILE: {
    name: 'Pedro',
    skills: ['React Native', 'Node.js', 'APIs', ...],
    experience_years: 5,
    hourly_rate_min: 30,
    hourly_rate_max: 80,
    portfolio_url: 'https://...',
    bio: '...'
  },
  
  // Filtros
  FILTERS: {
    min_budget: 100,
    max_existing_proposals: 50,
    include_keywords: ['react', 'mobile', 'app', ...],
    exclude_keywords: ['wordpress', 'logo', ...]
  },
  
  // Proposta
  PROPOSAL: {
    pricing_strategy: 'competitive',
    min_days: 3,
    deadline_buffer: 1.3
  },
  
  // Chat
  CHAT: {
    mode: 'semi-auto',
    max_auto_discount: 10
  },
  
  // Rate Limits
  RATE_LIMITS: {
    proposal_delay_min: 30000,
    proposal_delay_max: 120000,
    max_proposals_per_hour: 10,
    max_proposals_per_day: 30
  }
}
```

---

## Prompts para o LLM

### Prompt de Geração de Proposta

```
Você é um assistente que ajuda freelancers a criar propostas competitivas para a plataforma Workana.

PERFIL DO FREELANCER:
- Nome: {name}
- Skills: {skills}
- Experiência: {years} anos
- Taxa horária: ${min}-${max}/hora
- Portfolio: {url}

ESTRATÉGIA: {pricing_strategy}

PROJETO:
- Título: {title}
- Budget: {budget}
- Descrição: {description}
- Skills pedidas: {required_skills}

REGRAS:
1. O valor deve ser realista para o escopo
2. Prazo mínimo: {min_days} dias
3. Adicionar {buffer}% de segurança no prazo
4. Mensagem máxima: 1500 caracteres
5. Ser profissional mas pessoal
6. Destacar experiência relevante
7. Se o projeto não for adequado, retornar should_apply: false

Responda APENAS em JSON válido:
{
  "should_apply": boolean,
  "reason": "string",
  "amount": number,
  "deadline": number,
  "message": "string",
  "confidence": number
}
```

### Prompt de Negociação

```
Você é {name}, freelancer negociando na Workana.

PERFIL:
- Skills: {skills}
- Taxa: ${min}-${max}/hora

PROJETO: {project_title}
PROPOSTA ORIGINAL: ${amount} em {days} dias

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
  "message_type": "greeting|price_negotiation|...",
  "requires_approval": boolean,
  "suggested_response": "string",
  "internal_notes": "string"
}
```

---

## Seletores DOM (DESCOBERTOS)

**NOTA**: A Workana usa Vue.js. Os dados dos projetos vêm em JSON no atributo `:results-initials` do componente `<search>`.

### Método Principal: Extrair do JSON do Vue

```javascript
// Extrair dados diretamente do JSON (mais confiável)
const searchEl = document.querySelector('search');
const rawData = searchEl.getAttribute(':results-initials');
const data = JSON.parse(rawData.replace(/&quot;/g, '"'));
const projects = data.results; // Array de projetos
```

### Estrutura do Projeto no JSON

```javascript
{
  "slug": "nome-do-projeto",              // ID único
  "title": "<a href='...'><span>Título</span></a>",
  "url": "/e/hash",                       // URL do autor
  "authorName": "Nome do Cliente",
  "description": "Descrição (HTML)",
  "budget": "R$ 2.700 - 5.000",           // ou "Menos de R$ 270"
  "isHourly": false,
  "deadline": null,
  "postedDate": "há 20 horas",
  "totalBids": "Propostas: 49",
  "skills": [{"anchorText": "JavaScript", ...}, ...],
  "rating": {"value": "4.50", "label": "..."},
  "hasVerifiedPaymentMethod": true,
  "isUrgent": false,
  "isSearchFeatured": true,
  "freelancerAuthDialog": {
    "callbackRoute": "/messages/bid/slug-do-projeto?ref=projects"
  }
}
```

### Seletores CSS (Fallback)

```javascript
const SELECTORS = {
  // Container principal de busca (Vue component)
  searchComponent: 'search',
  searchResultsContainer: '.search-results',
  jobResultsComponent: 'job-results',

  // Listagem de projetos (após Vue renderizar)
  projectCard: '.project-item, .media, [class*="result-item"]',
  projectTitle: 'a[href*="/job/"] span',
  projectBudget: '[class*="budget"], .text-strong',
  projectSkills: 'a[href*="?skills="]',
  projectLink: 'a[href*="/job/"]',

  // Botão para fazer proposta
  bidButton: 'freelancer-auth-dialog button, .btn-inverse',
  bidLink: 'a[href*="/messages/bid/"]',

  // Formulário de proposta (a descobrir na página de proposta)
  proposalForm: 'form[class*="proposal"], form[class*="bid"]',
  proposalAmount: 'input[name="amount"], input[type="number"]',
  proposalDeadline: 'input[name="deadline"], input[name="days"]',
  proposalMessage: 'textarea[name="message"], textarea',
  proposalSubmit: 'button[type="submit"], .btn-primary',

  // Chat/Mensagens (a descobrir)
  chatContainer: '.chat-container, .messages-container',
  chatMessages: '.message, [class*="message-item"]',
  chatInput: 'textarea[class*="chat"], textarea[class*="message"]',
  chatSend: 'button[class*="send"], button[type="submit"]'
};
```

### Testar no Console

```javascript
// Verificar se content script carregou
console.log('[WorkanaBot] teste');

// Extrair projetos do Vue
const search = document.querySelector('search');
const data = JSON.parse(search.getAttribute(':results-initials').replace(/&quot;/g, '"'));
console.log('Projetos:', data.results.length);
data.results.forEach(p => console.log(p.slug, p.budget));
```

---

## Modo de Desenvolvimento

### Setup Inicial

1. Clonar/criar o projeto
2. Abrir `chrome://extensions/`
3. Ativar "Modo do desenvolvedor"
4. Clicar "Carregar sem compactação"
5. Selecionar a pasta do projeto

### Debug

- **Background**: chrome://extensions → "Service Worker" → clique para abrir DevTools
- **Content Script**: DevTools da página da Workana → Console (filtrar por `[WorkanaBot]`)
- **Popup**: Clique direito no ícone → "Inspecionar popup"

### Testando sem Enviar de Verdade

O código deve ter flags para:
1. Preencher formulário mas NÃO clicar submit
2. Logar proposta que SERIA enviada
3. Modo "dry run" para testar filtros

---

## Checklist de Implementação

### Fase 1: Estrutura Base
- [ ] Criar manifest.json válido
- [ ] Criar popup básica funcional
- [ ] Content script carregando na Workana
- [ ] Background service worker rodando
- [ ] Comunicação entre componentes funcionando

### Fase 2: Descoberta de DOM
- [ ] Identificar seletores da lista de projetos
- [ ] Identificar seletores do formulário de proposta
- [ ] Identificar campos obrigatórios (valor, prazo, mensagem)
- [ ] Testar extração de dados

### Fase 3: Integração com IA
- [ ] Configurar chamada à API Anthropic
- [ ] Testar geração de proposta
- [ ] Implementar parsing do JSON de resposta
- [ ] Adicionar fallbacks para erros

### Fase 4: Automação de Proposta
- [ ] Implementar preenchimento do formulário
- [ ] Simular digitação humana
- [ ] Testar em modo dry-run
- [ ] Adicionar rate limiting

### Fase 5: Sistema de Chat
- [ ] Identificar seletores do chat
- [ ] Implementar monitoramento de mensagens
- [ ] Integrar geração de resposta com IA
- [ ] Sistema de aprovação para negociações

### Fase 6: Polish
- [ ] Dashboard com estatísticas
- [ ] Notificações
- [ ] Configurações editáveis na popup
- [ ] Tratamento de erros robusto
- [ ] Logs para debug

---

## Riscos e Mitigações

| Risco | Mitigação |
|-------|-----------|
| Ban da conta Workana | Rate limiting agressivo, comportamento humanizado |
| Mudanças no DOM da Workana | Seletores configuráveis, fallbacks |
| Proposta com valor errado | Guardrails de min/max, aprovação manual inicial |
| Aceitar contrato ruim | Sempre requerer aprovação para compromissos |
| API key exposta | Armazenar em chrome.storage, nunca no código |

---

## Notas Importantes

1. **Comece em modo semi-automático**: Aprovar manualmente as primeiras 10-20 propostas para calibrar o LLM
2. **Monitore de perto**: Verificar diariamente se as propostas estão coerentes
3. **Ajuste os filtros**: Ser restritivo no início e relaxar conforme ganha confiança
4. **Backup da conta**: Ter email de recuperação configurado caso algo dê errado
5. **Termos de serviço**: Automação provavelmente viola os termos da Workana - use por sua conta e risco

---

## Comandos Úteis para Debug

```javascript
// No console da Workana - testar seletores
document.querySelectorAll('.SUA_CLASSE').length

// Verificar se content script carregou
console.log('[WorkanaBot] teste');

// Enviar mensagem pro background
chrome.runtime.sendMessage({type: 'GET_STATE'}, r => console.log(r));

// Ver storage
chrome.storage.local.get(null, r => console.log(r));
```