import { useState, useEffect } from 'react';
import { Bot, Plus, Trash2, Edit3, ToggleLeft, ToggleRight, X, Save, Clock } from 'lucide-react';
import api from '../services/api';

const MATCH_LABELS = { contains: 'Contém', exact: 'Exato', starts_with: 'Começa com' };

function RuleModal({ rule, onClose, onSaved }) {
  const isNew = !rule?.id;
  const [keyword, setKeyword] = useState(rule?.keyword || '');
  const [matchType, setMatchType] = useState(rule?.match_type || 'contains');
  const [responseText, setResponseText] = useState(rule?.response_text || '');
  const [priority, setPriority] = useState(rule?.priority ?? 0);
  const [onlyOutside, setOnlyOutside] = useState(rule?.only_outside_hours || false);
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!keyword.trim() || !responseText.trim()) return alert('Preencha palavra-chave e resposta.');
    setSaving(true);
    try {
      if (isNew) {
        await api.post('/chatbot/rules', { keyword, match_type: matchType, response_text: responseText, priority: parseInt(priority), only_outside_hours: onlyOutside });
      } else {
        await api.put(`/chatbot/rules/${rule.id}`, { keyword, match_type: matchType, response_text: responseText, priority: parseInt(priority), only_outside_hours: onlyOutside });
      }
      onSaved();
      onClose();
    } catch {
      alert('Erro ao salvar regra.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(4px)' }}>
      <div className="card-panel" style={{ width: '100%', maxWidth: 480, padding: '28px', position: 'relative' }}>
        <button onClick={onClose} className="icon-btn" style={{ position: 'absolute', top: 16, right: 16 }}><X size={18} /></button>
        <h3 className="font-bold mb-5 flex items-center gap-2"><Bot size={18} className="text-primary" /> {isNew ? 'Nova Regra' : 'Editar Regra'}</h3>

        <div className="flex-col gap-4">
          <div className="flex gap-3">
            <div className="flex-col flex-1 gap-1">
              <label className="text-xs text-muted uppercase font-bold">Tipo de Match</label>
              <select className="chat-input" value={matchType} onChange={e => setMatchType(e.target.value)}>
                <option value="contains">Contém</option>
                <option value="exact">Exato</option>
                <option value="starts_with">Começa com</option>
              </select>
            </div>
            <div className="flex-col gap-1" style={{ width: 90 }}>
              <label className="text-xs text-muted uppercase font-bold">Prioridade</label>
              <input type="number" className="chat-input" value={priority} onChange={e => setPriority(e.target.value)} min={0} />
            </div>
          </div>

          <div className="flex-col gap-1">
            <label className="text-xs text-muted uppercase font-bold">Palavra-chave</label>
            <input type="text" className="chat-input" placeholder='Ex: "preço", "horário"' value={keyword} onChange={e => setKeyword(e.target.value)} />
          </div>

          <div className="flex-col gap-1">
            <label className="text-xs text-muted uppercase font-bold">Resposta Automática</label>
            <textarea className="chat-input px-3 py-2" rows={4} placeholder="Olá! Nossos preços são..." value={responseText} onChange={e => setResponseText(e.target.value)} />
          </div>

          <label className="flex items-center gap-3 cursor-pointer" style={{ padding: '12px', background: 'var(--bg-elevated)', borderRadius: 8 }}>
            <input type="checkbox" checked={onlyOutside} onChange={e => setOnlyOutside(e.target.checked)} style={{ width: 16, height: 16, accentColor: 'var(--primary)' }} />
            <div>
              <p className="text-sm font-semibold flex items-center gap-1"><Clock size={14} /> Apenas fora do horário comercial</p>
              <p className="text-xs text-muted">Responde somente fora de seg–sex 08h–18h</p>
            </div>
          </label>

          <button onClick={handleSave} disabled={saving} className="btn-primary" style={{ padding: '12px' }}>
            <Save size={16} />{saving ? 'Salvando...' : 'Salvar Regra'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function ChatbotRules() {
  const [rules, setRules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalRule, setModalRule] = useState(null); // null = closed, {} = new, {id,...} = edit

  useEffect(() => { fetchRules(); }, []);

  async function fetchRules() {
    setLoading(true);
    try {
      const res = await api.get('/chatbot/rules');
      setRules(res.data.data);
    } catch { }
    setLoading(false);
  }

  const toggleActive = async (rule) => {
    try {
      await api.put(`/chatbot/rules/${rule.id}`, { active: !rule.active });
      setRules(prev => prev.map(r => r.id === rule.id ? { ...r, active: !r.active } : r));
    } catch { alert('Erro ao alterar status'); }
  };

  const deleteRule = async (id) => {
    if (!confirm('Remover esta regra?')) return;
    try {
      await api.delete(`/chatbot/rules/${id}`);
      setRules(prev => prev.filter(r => r.id !== id));
    } catch { alert('Erro ao remover'); }
  };

  return (
    <div className="flex-col flex-1" style={{ padding: '28px', overflowY: 'auto' }}>
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div style={{ width: 44, height: 44, borderRadius: 'var(--radius-sm)', background: 'var(--primary-dim)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary)' }}>
            <Bot size={24} />
          </div>
          <div>
            <h2 style={{ fontSize: '1.25rem', fontWeight: 700, letterSpacing: '-0.02em' }}>Chatbot Automático</h2>
            <p className="text-sm text-muted">Respostas automáticas por palavra-chave (sem IA)</p>
          </div>
        </div>
        <button onClick={() => setModalRule({})} className="btn-primary" style={{ padding: '10px 16px', fontSize: '0.875rem' }}>
          <Plus size={16} /> Nova Regra
        </button>
      </div>

      {loading ? (
        <div className="flex-col gap-3">
          {[...Array(3)].map((_, i) => <div key={i} className="skeleton" style={{ height: 72, borderRadius: 12 }} />)}
        </div>
      ) : rules.length === 0 ? (
        <div className="card-panel flex-col items-center justify-center" style={{ padding: '48px', gap: 12 }}>
          <Bot size={48} style={{ opacity: 0.2 }} />
          <p className="text-muted text-sm">Nenhuma regra configurada.</p>
          <button onClick={() => setModalRule({})} className="btn-primary" style={{ marginTop: 8, padding: '8px 20px', fontSize: '0.875rem' }}>
            <Plus size={14} /> Criar primeira regra
          </button>
        </div>
      ) : (
        <div className="flex-col gap-3">
          {rules.map(rule => (
            <div key={rule.id} className="card-panel" style={{ padding: '16px 20px', display: 'flex', alignItems: 'center', gap: 16, opacity: rule.active ? 1 : 0.5, transition: 'opacity 0.2s' }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="flex items-center gap-2 mb-1">
                  <span style={{ fontSize: '0.65rem', fontWeight: 700, padding: '2px 8px', borderRadius: 99, background: 'var(--primary-dim)', color: 'var(--primary)' }}>
                    {MATCH_LABELS[rule.match_type]}
                  </span>
                  {rule.only_outside_hours && (
                    <span style={{ fontSize: '0.65rem', fontWeight: 700, padding: '2px 8px', borderRadius: 99, background: 'rgba(245,158,11,0.15)', color: '#f59e0b' }}>
                      <Clock size={9} style={{ display: 'inline', marginRight: 2 }} />Fora horário
                    </span>
                  )}
                  <span className="text-xs text-muted">P:{rule.priority}</span>
                </div>
                <p className="font-bold text-sm" style={{ marginBottom: 2 }}>"{rule.keyword}"</p>
                <p className="text-xs text-muted" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{rule.response_text}</p>
              </div>
              <div className="flex items-center gap-2">
                <button onClick={() => toggleActive(rule)} className="icon-btn" title={rule.active ? 'Desativar' : 'Ativar'} style={{ color: rule.active ? 'var(--primary)' : 'var(--text-muted)' }}>
                  {rule.active ? <ToggleRight size={24} /> : <ToggleLeft size={24} />}
                </button>
                <button onClick={() => setModalRule(rule)} className="icon-btn" title="Editar"><Edit3 size={16} /></button>
                <button onClick={() => deleteRule(rule.id)} className="icon-btn" title="Remover" style={{ color: '#ef4444' }}><Trash2 size={16} /></button>
              </div>
            </div>
          ))}
        </div>
      )}

      {modalRule !== null && (
        <RuleModal rule={modalRule} onClose={() => setModalRule(null)} onSaved={fetchRules} />
      )}
    </div>
  );
}
