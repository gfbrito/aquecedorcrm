import { useState, useEffect } from 'react';
import { Settings as SettingsIcon, Save, Bot, ArrowRightLeft, Sparkles } from 'lucide-react';
import api from '../services/api';
import LgpdExport from './LgpdExport';


export default function Settings() {
  const [provider, setProvider] = useState('openai');
  const [token, setToken] = useState('');
  const [redirectActive, setRedirectActive] = useState(false);
  const [redirectMessage, setRedirectMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get('/settings').then(res => {
      const data = res.data.data;
      if (data.ai_provider) setProvider(data.ai_provider);
      if (data.ai_token) setToken(data.ai_token);
      if (data.redirect_active !== undefined) setRedirectActive(data.redirect_active);
      if (data.redirect_message) setRedirectMessage(data.redirect_message);
      setLoading(false);
    }).catch(err => {
      console.error(err);
      setLoading(false);
    });
  }, []);

  const handleSave = async (e) => {
    e?.preventDefault();
    setSaving(true);
    try {
      await api.patch('/settings', { 
        ai_provider: provider, 
        ai_token: token.includes('***') ? undefined : token,
        redirect_active: redirectActive,
        redirect_message: redirectMessage
      });
      alert('Configurações salvas com sucesso!');
    } catch (err) {
      alert('Erro ao salvar as configurações.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex-col flex-1 items-center justify-center" style={{ padding: '32px' }}>
        <div className="skeleton" style={{ width: 300, height: 20, marginBottom: 16 }} />
        <div className="skeleton" style={{ width: 400, height: 200 }} />
      </div>
    );
  }

  return (
    <div className="flex-col flex-1" style={{ padding: '32px', overflowY: 'auto' }}>
      {/* HEADER */}
      <div className="flex items-center gap-3 mb-8">
        <div style={{ width: 44, height: 44, borderRadius: 'var(--radius-sm)', background: 'var(--accent-dim)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--accent)' }}>
          <SettingsIcon size={24} />
        </div>
        <div>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 700, letterSpacing: '-0.02em' }}>Configurações</h2>
          <p className="text-sm text-muted">Personalize o comportamento do sistema</p>
        </div>
      </div>

      <div style={{ maxWidth: '620px', display: 'flex', flexDirection: 'column', gap: '24px' }}>
        
        {/* ═══ AI CONFIG ═══ */}
        <div className="panel-card">
          <div className="flex items-center gap-3 mb-2">
            <div style={{ width: 36, height: 36, borderRadius: 'var(--radius-sm)', background: 'var(--primary-dim)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary)' }}>
              <Bot size={20} />
            </div>
            <div>
              <h3 style={{ fontWeight: 700, fontSize: '1rem' }}>Inteligência Artificial</h3>
              <p className="text-xs text-muted">Agente Especialista & Aquecimento de Chips</p>
            </div>
          </div>

          <div style={{ marginTop: 20 }} className="flex-col gap-4">
            <div className="flex-col gap-2">
              <label className="text-sm font-semibold" style={{ color: 'var(--text-secondary)' }}>Provedor de AI</label>
              <select className="chat-input" value={provider} onChange={e => setProvider(e.target.value)}>
                <option value="openai">OpenAI (ChatGPT)</option>
                <option value="gemini">Google Gemini</option>
              </select>
            </div>

            <div className="flex-col gap-2">
              <label className="text-sm font-semibold" style={{ color: 'var(--text-secondary)' }}>API Key / Token</label>
              <input 
                type="password" 
                className="chat-input" 
                placeholder="sk-proj-..." 
                value={token}
                onChange={e => setToken(e.target.value)}
              />
              <span className="text-xs text-muted">Sua chave é armazenada de forma segura e usada apenas nos servidores.</span>
            </div>
          </div>
        </div>

        {/* ═══ REDIRECT CONFIG ═══ */}
        <div className="panel-card">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-3">
              <div style={{ width: 36, height: 36, borderRadius: 'var(--radius-sm)', background: 'var(--accent-dim)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--accent)' }}>
                <ArrowRightLeft size={20} />
              </div>
              <div>
                <h3 style={{ fontWeight: 700, fontSize: '1rem' }}>Roteamento Inteligente</h3>
                <p className="text-xs text-muted">Sticky Chip — fidelização por número</p>
              </div>
            </div>
            <input 
              type="checkbox" 
              className="toggle-switch"
              checked={redirectActive} 
              onChange={e => setRedirectActive(e.target.checked)} 
            />
          </div>

          <div style={{ marginTop: 20, opacity: redirectActive ? 1 : 0.4, pointerEvents: redirectActive ? 'auto' : 'none', transition: 'opacity 0.3s' }} className="flex-col gap-4">
            <p className="text-sm text-secondary" style={{ lineHeight: 1.6 }}>
              Redirecione automaticamente contatos que já falaram com um chip para o número "principal" deles, evitando atendimento duplicado.
            </p>

            <div className="flex-col gap-2">
              <label className="text-sm font-semibold" style={{ color: 'var(--text-secondary)' }}>Mensagem de Redirecionamento</label>
              <textarea 
                className="chat-input" 
                rows={4} 
                placeholder="Digite a mensagem que será enviada..." 
                value={redirectMessage}
                onChange={e => setRedirectMessage(e.target.value)}
              />
              <div className="flex items-center gap-2 mt-1">
                <Sparkles size={12} className="text-primary" />
                <span className="text-xs text-muted">
                  Use <code style={{ background: 'var(--bg-elevated)', padding: '2px 6px', borderRadius: 4, fontSize: '0.6875rem' }}>{"{{number}}"}</code> para inserir o link wa.me automaticamente.
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* ═══ LGPD ═══ */}
        <LgpdExport />

        {/* ═══ SAVE BUTTON ═══ */}
        <button 
          onClick={handleSave}
          disabled={saving}
          className="btn-primary"
          style={{ width: '100%', padding: '14px' }}
        >
          <Save size={18} />
          {saving ? 'Salvando...' : 'Salvar Todas as Configurações'}
        </button>
      </div>
    </div>
  );
}
