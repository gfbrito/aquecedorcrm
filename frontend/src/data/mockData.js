export const mockNumbers = [
  { id: '1', phone: '+55 11 99999-9999', status: 'connected' }
];

export const mockConversations = [
  {
    id: 'c1',
    contact_name: 'Lucas Silva',
    contact_phone: '+55 11 98888-1111',
    status: 'open',
    kanban_column: 'new',
    tags: ['lead frio', 'produto-a'],
    last_message: 'Bom dia, gostaria de saber os valores.',
    last_message_at: '2026-03-31T09:30:00Z',
    unread: 2,
    avatar: 'LS'
  },
  {
    id: 'c2',
    contact_name: 'Marina Souza',
    contact_phone: '+55 11 97777-2222',
    status: 'open',
    kanban_column: 'in_progress',
    tags: ['negociacao'],
    last_message: 'Pode me mandar o PDF do contrato?',
    last_message_at: '2026-03-31T10:15:00Z',
    unread: 0,
    avatar: 'MS'
  },
  {
    id: 'c3',
    contact_name: 'Dr. Roberto',
    contact_phone: '+55 11 96666-3333',
    status: 'closed',
    kanban_column: 'closed',
    tags: ['pago', 'cliente-vip'],
    last_message: 'Muito obrigado, pagamento efetuado!',
    last_message_at: '2026-03-30T16:45:00Z',
    unread: 0,
    avatar: 'DR'
  }
];

export const mockMessages = {
  'c1': [
    { id: 'm1', body: 'Olá! Como posso ajudar?', type: 'text', direction: 'outbound', status: 'read', timestamp: '2026-03-31T09:25:00Z' },
    { id: 'm2', body: 'Bom dia, gostaria de saber os valores.', type: 'text', direction: 'inbound', status: 'received', timestamp: '2026-03-31T09:30:00Z' },
    { id: 'm3', body: 'Vocês têm plano anual?', type: 'text', direction: 'inbound', status: 'received', timestamp: '2026-03-31T09:30:30Z' }
  ],
  'c2': [
    { id: 'm4', body: 'Olá Marina, tudo bem? Segue a proposta.', type: 'text', direction: 'outbound', status: 'read', timestamp: '2026-03-31T10:10:00Z' },
    { id: 'm5', body: 'Pode me mandar o PDF do contrato?', type: 'text', direction: 'inbound', status: 'received', timestamp: '2026-03-31T10:15:00Z' }
  ],
  'c3': [
    { id: 'm6', body: 'Segue a fatura de renovação.', type: 'text', direction: 'outbound', status: 'read', timestamp: '2026-03-30T10:00:00Z' },
    { id: 'm7', body: 'Muito obrigado, pagamento efetuado!', type: 'text', direction: 'inbound', status: 'received', timestamp: '2026-03-30T16:45:00Z' }
  ]
};

export const mockCampaigns = [
  { 
    id: 'camp-1', 
    name: 'Promoção Verão', 
    status: 'processing', 
    created_at: new Date().toISOString(),
    schedule_hours: { start: '08:00', end: '19:00' },
    daily_limit: 100,
    stats: { sent: 45, failed: 2, total: 250 }
  },
  { 
    id: 'camp-2', 
    name: 'Cobrança Mensalidade', 
    status: 'completed', 
    created_at: new Date(Date.now() - 86400000).toISOString(),
    schedule_hours: { start: '09:00', end: '18:00' },
    daily_limit: 50,
    stats: { sent: 120, failed: 5, total: 125 }
  }
];

export const mockAiSettings = {
  ai_provider: 'openai',
  ai_token: 'sk-proj-**********************',
  redirect_active: true,
  redirect_message: 'Olá! Notei que você já tem um atendimento em andamento no nosso outro número. Por favor, continue seu atendimento por lá para que eu possa te ajudar melhor: https://wa.me/{{number}}'
};

export const mockExpertPrompts = [
  { 
    id: 'p1', 
    number_id: '1', 
    tag_name: 'expert-marketing', 
    prompt_text: 'Você é o Prof. Roberto, especialista em tráfego pago e lançamentos. Sua missão é conduzir o aluno pelas etapas do curso, sempre sendo motivador e técnico quando necessário.',
    is_active: true 
  },
  { 
    id: 'p2', 
    number_id: '1', 
    tag_name: 'expert-vendas', 
    prompt_text: 'Você é uma assistente de vendas de alta performance. Seu objetivo é tratar o contato com exclusividade, tirar dúvidas sobre o checkout e enviar o link de pagamento do Stripe.',
    is_active: true 
  }
];
