import { useState, useEffect } from 'react';
import { Smartphone, Plus, RefreshCw, Trash2, QrCode, Flame, Bot, X, Sparkles } from 'lucide-react';
import api from '../services/api';
import { useSocket } from '../contexts/SocketContext';

function PromptModal({ number, onClose }) {
  const [prompts, setPrompts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newTag, setNewTag] = useState('');
  const [newName, setNewName] = useState('');
  const [newPrompt, setNewPrompt] = useState('');
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);

  useEffect(() => {
    fetchPrompts();
  }, [number.id]);

  async function fetchPrompts() {
    try {
      const res = await api.get(`/numbers/${number.id}/prompts`);
      setPrompts(res.data.data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  async function handleAdd(e) {
    e.preventDefault();
    if (!newTag || !newPrompt) return;
    setSaving(true);
    try {
      const res = await api.post(`/numbers/${number.id}/prompts`, {
        tagName: newTag,
        promptText: newPrompt
      });
      setPrompts([res.data.data, ...prompts]);
      setNewTag('');
      setNewName('');
      setNewPrompt('');
      setShowForm(false);
    } catch (err) {
      alert('Erro ao salvar prompt');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id) {
    if (!confirm('Deseja remover este prompt?')) return;
    try {
      await api.delete(`/numbers/prompts/${id}`);
      setPrompts(prompts.filter(p => p.id !== id));
    } catch (err) {
      alert('Erro ao excluir');
    }
  }

  return (
    <div className="modal-overlay">
      <div className="modal-content" style={{ maxWidth: '620px' }}>
        {/* ─── HEADER ─── */}
        <div className="modal-header">
          <div className="flex items-center gap-3">
            <div style={{ 
              width: 42, height: 42, borderRadius: 'var(--radius-sm)', 
              background: 'linear-gradient(135deg, var(--primary) 0%, #00a87e 100%)', 
              display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff',
              boxShadow: '0 4px 16px rgba(0, 200, 150, 0.3)'
            }}>
              <Bot size={22} />
            </div>
            <div>
              <h3 style={{ fontSize: '1.2rem', fontWeight: 800, letterSpacing: '-0.03em', color: 'var(--primary)' }}>Expert AI Config</h3>
              <span className="text-xs text-muted">Manage your specialized AI Experts and their unique prompts based on tags.</span>
            </div>
          </div>
          <button onClick={onClose} className="icon-btn" style={{ width: 36, height: 36 }}><X size={18} /></button>
        </div>

        {/* ─── BODY ─── */}
        <div className="modal-body" style={{ padding: '24px 28px' }}>
          
          {/* EXPERTS HEADING */}
          <h4 style={{ fontWeight: 700, fontSize: '1rem', marginBottom: 16, letterSpacing: '-0.01em' }}>Experts</h4>

          {/* EXPERT CARDS */}
          <div className="flex-col" style={{ gap: 16 }}>
            {loading ? (
              <>
                <div className="skeleton" style={{ height: 120 }} />
                <div className="skeleton" style={{ height: 120 }} />
              </>
            ) : prompts.map(p => (
              <div key={p.id} style={{ 
                border: '1px solid rgba(0,200,150,0.15)', 
                borderRadius: 'var(--radius-lg)',
                overflow: 'hidden',
                background: 'linear-gradient(180deg, rgba(0,200,150,0.03) 0%, transparent 100%)'
              }}>
                {/* Card Header */}
                <div className="flex items-center justify-between" style={{ 
                  padding: '12px 16px', 
                  borderBottom: '1px solid rgba(0,200,150,0.08)'
                }}>
                  <span style={{ fontSize: '0.8125rem' }}>
                    Tag: <strong style={{ color: 'var(--primary)', fontWeight: 700 }}>{p.tag_name}</strong>
                  </span>
                  <button 
                    onClick={() => handleDelete(p.id)} 
                    className="icon-btn" 
                    style={{ width: 28, height: 28, color: 'var(--text-muted)', fontSize: '0.75rem' }}
                    title="Remover"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>

                {/* Card Body */}
                <div style={{ padding: '14px 16px' }}>
                  <h5 style={{ fontWeight: 700, fontSize: '0.9375rem', marginBottom: 8, letterSpacing: '-0.01em' }}>
                    {p.tag_name.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')} Expert
                  </h5>
                  <div style={{ 
                    padding: '12px 14px', 
                    background: 'var(--bg-elevated)', 
                    border: '1px solid var(--border-color)', 
                    borderRadius: 'var(--radius-sm)',
                    fontSize: '0.8125rem',
                    lineHeight: 1.6,
                    color: 'var(--text-secondary)'
                  }}>
                    {p.prompt_text}
                  </div>
                </div>
              </div>
            ))}

            {!loading && prompts.length === 0 && (
              <div style={{ textAlign: 'center', padding: '32px 16px' }}>
                <Bot size={36} style={{ color: 'var(--text-muted)', opacity: 0.25, marginBottom: 8 }} />
                <p className="text-muted text-sm">Nenhum especialista configurado.</p>
                <p className="text-xs text-muted mt-1">Clique em "Novo Expert" para começar.</p>
              </div>
            )}
          </div>

          {/* ADD FORM (toggleable) */}
          {showForm && (
            <form onSubmit={handleAdd} style={{ 
              marginTop: 20, padding: '20px', 
              border: '1px solid var(--border-color)', 
              borderRadius: 'var(--radius-lg)',
              background: 'var(--bg-card)'
            }}>
              <div className="flex items-center gap-2 mb-4">
                <Sparkles size={16} className="text-primary" />
                <h4 className="font-semibold text-sm">Novo Especialista</h4>
              </div>
              <input 
                type="text" className="chat-input" 
                placeholder="Nome da Tag (ex: Aluno-Premium)" 
                value={newTag} onChange={e => setNewTag(e.target.value)}
                style={{ width: '100%', marginBottom: 8 }}
              />
              <input 
                type="text" className="chat-input" 
                placeholder="Título do Expert (ex: Performance Marketing Mentor)" 
                value={newName} onChange={e => setNewName(e.target.value)}
                style={{ width: '100%', marginBottom: 8 }}
              />
              <textarea 
                className="chat-input" rows={3} 
                placeholder="System Prompt: Descreva a missão e personalidade do expert..." 
                value={newPrompt} onChange={e => setNewPrompt(e.target.value)}
                style={{ width: '100%' }}
              />
              <div className="flex gap-3 mt-4">
                <button type="button" onClick={() => setShowForm(false)} style={{ 
                  flex: 1, padding: '10px', borderRadius: 'var(--radius-sm)', 
                  border: '1px solid var(--border-color)', background: 'transparent', 
                  color: 'var(--text-secondary)', fontWeight: 600, fontSize: '0.875rem', cursor: 'pointer',
                  fontFamily: 'inherit'
                }}>
                  Cancelar
                </button>
                <button type="submit" disabled={saving} className="btn-primary" style={{ flex: 1 }}>
                  {saving ? 'Salvando...' : 'Salvar Expert'}
                </button>
              </div>
            </form>
          )}
        </div>

        {/* ─── FOOTER ─── */}
        <div style={{ 
          padding: '16px 28px', 
          borderTop: '1px solid var(--border-color)', 
          display: 'flex', gap: 12,
          background: 'rgba(0,0,0,0.15)'
        }}>
          <button onClick={onClose} style={{ 
            flex: 1, padding: '11px', borderRadius: 'var(--radius-sm)', 
            border: '1px solid var(--border-color)', background: 'var(--bg-elevated)', 
            color: 'var(--text-main)', fontWeight: 600, fontSize: '0.875rem', cursor: 'pointer',
            fontFamily: 'inherit', transition: 'all 0.15s'
          }}>
            Fechar
          </button>
          <button onClick={() => setShowForm(true)} className="btn-primary" style={{ flex: 1 }}>
            <Plus size={16} />
            Novo Expert
          </button>
        </div>
      </div>
    </div>
  );
}


export default function Connections() {
  const { socket } = useSocket();
  const [numbers, setNumbers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newPhone, setNewPhone] = useState('');
  const [qrCodes, setQrCodes] = useState({});
  const [selectedForPrompt, setSelectedForPrompt] = useState(null);

  useEffect(() => {
    fetchNumbers();
  }, []);

  useEffect(() => {
    if (!socket) return;
    
    const handleSessionUpdate = (data) => {
      const { numberId, status, qr_code } = data;

      // Handle QR code updates
      if (status === 'qr' && qr_code) {
        setQrCodes(prev => ({ ...prev, [numberId]: qr_code }));
        setNumbers(prev => prev.map(n => 
          n.id === numberId ? { ...n, status: 'connecting' } : n
        ));
      }

      // Handle status updates (connected, disconnected, deleted)
      if (['connected', 'disconnected', 'deleted'].includes(status)) {
        setNumbers(prev => prev.map(n => 
          n.id === numberId ? { ...n, status: status === 'deleted' ? 'disconnected' : status } : n
        ));
        if (status === 'connected') {
          setQrCodes(prev => { const q = { ...prev }; delete q[numberId]; return q; });
        }
      }
    };

    socket.on('session_update', handleSessionUpdate);
    return () => {
      socket.off('session_update', handleSessionUpdate);
    };
  }, [socket]);

  async function fetchNumbers() {
    try {
      setLoading(true);
      const res = await api.get('/numbers');
      setNumbers(res.data.data || []);
    } catch (err) {
      console.error('Error fetching numbers:', err);
    } finally {
      setLoading(false);
    }
  }

  async function handleAddNumber(e) {
    e.preventDefault();
    if (!newPhone) return;
    try {
      const res = await api.post('/numbers', { phone: newPhone });
      setNumbers([...numbers, res.data.data]);
      setNewPhone('');
    } catch (err) {
      alert('Erro ao adicionar número');
    }
  }

  async function handleConnect(id) {
    try {
      await api.post(`/numbers/${id}/connect`);
      setNumbers(prev => prev.map(n => n.id === id ? { ...n, status: 'connecting' } : n));
    } catch (err) {
      alert('Erro ao conectar');
    }
  }

  async function handleDisconnect(id) {
    try {
      await api.post(`/numbers/${id}/disconnect`);
      setNumbers(prev => prev.map(n => n.id === id ? { ...n, status: 'disconnected' } : n));
    } catch (err) {
      alert('Erro ao desconectar');
    }
  }

  async function handleToggleWarming(id, currentStatus) {
    try {
      await api.patch(`/numbers/${id}/warming`, { warming_active: !currentStatus });
      setNumbers(prev => prev.map(n => n.id === id ? { ...n, warming_active: !currentStatus } : n));
    } catch (err) {
      alert('Erro ao alterar aquecimento');
    }
  }

  const statusConfig = {
    connected: { label: 'Conectado', badge: 'badge-new', dot: '#00c896' },
    connecting: { label: 'Conectando...', badge: 'badge-progress', dot: '#fbbf24' },
    disconnected: { label: 'Desconectado', badge: 'badge-closed', dot: '#636d7a' },
  };

  return (
    <div className="flex-col flex-1" style={{ padding: '32px', overflowY: 'auto' }}>
      <div className="flex items-center gap-3 mb-6">
        <div style={{ width: 44, height: 44, borderRadius: 'var(--radius-sm)', background: 'var(--primary-dim)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary)' }}>
          <Smartphone size={24} />
        </div>
        <div>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 700, letterSpacing: '-0.02em' }}>Aparelhos / Conexões</h2>
          <p className="text-sm text-muted">{numbers.length} número(s) cadastrado(s)</p>
        </div>
      </div>

      <div style={{ maxWidth: '800px' }}>
        {/* ADD FORM */}
        <form onSubmit={handleAddNumber} className="flex gap-3 mb-6">
          <input 
            type="text" 
            className="chat-input"
            placeholder="Número do WhatsApp (ex: 5511999999999)" 
            value={newPhone}
            onChange={(e) => setNewPhone(e.target.value)}
            style={{ flex: 1 }}
          />
          <button type="submit" className="btn-primary" style={{ whiteSpace: 'nowrap' }}>
            <Plus size={18} />
            Adicionar
          </button>
        </form>

        {/* NUMBER LIST */}
        <div className="flex-col gap-3">
          {loading ? (
            <>
              <div className="skeleton" style={{ height: 80 }} />
              <div className="skeleton" style={{ height: 80 }} />
            </>
          ) : numbers.map(num => {
            const sc = statusConfig[num.status] || statusConfig.disconnected;
            return (
              <div key={num.id} className="panel-card" style={{ padding: '18px 20px' }}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div style={{ 
                      width: 48, height: 48, borderRadius: '50%', 
                      background: num.status === 'connected' 
                        ? 'linear-gradient(135deg, rgba(0,200,150,0.15) 0%, rgba(0,200,150,0.05) 100%)' 
                        : 'var(--bg-elevated)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      color: num.status === 'connected' ? 'var(--primary)' : 'var(--text-muted)',
                      border: `1.5px solid ${num.status === 'connected' ? 'rgba(0,200,150,0.2)' : 'var(--border-color)'}`,
                      position: 'relative'
                    }}>
                      <Smartphone size={22} />
                      <div style={{
                        position: 'absolute', bottom: 1, right: 1,
                        width: 10, height: 10, borderRadius: '50%',
                        background: sc.dot,
                        border: '2px solid var(--bg-card)'
                      }} />
                    </div>
                    <div>
                      <h3 style={{ fontWeight: 600, fontSize: '0.9375rem' }}>{num.phone}</h3>
                      <span className={`badge ${sc.badge}`} style={{ marginTop: 4, display: 'inline-block' }}>
                        {sc.label}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {qrCodes[num.id] && num.status === 'connecting' && (
                      <div className="flex-col items-center" style={{ marginRight: 12 }}>
                        <span className="text-xs text-muted mb-1">Escaneie o QR</span>
                        <img src={qrCodes[num.id]} alt="QR Code" style={{ width: 110, height: 110, borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-color)' }} />
                      </div>
                    )}
                    
                    {num.status === 'connected' && (
                      <button className="icon-btn" title="Agente Especialista" onClick={() => setSelectedForPrompt(num)} style={{ color: 'var(--primary)' }}>
                        <Bot size={18} />
                      </button>
                    )}

                    {num.status !== 'connected' && num.status !== 'connecting' && (
                      <button className="icon-btn" title="Conectar" onClick={() => handleConnect(num.id)}>
                        <QrCode size={18} />
                      </button>
                    )}

                    {num.status === 'connected' && (
                      <button 
                        className="icon-btn" 
                        title={num.warming_active ? "Desativar Aquecimento" : "Ativar Aquecimento"} 
                        onClick={() => handleToggleWarming(num.id, num.warming_active)}
                        style={{ color: num.warming_active ? '#f97316' : undefined }}
                      >
                        <Flame size={18} />
                      </button>
                    )}

                    {(num.status === 'connected' || num.status === 'connecting') && (
                      <button className="icon-btn" title="Desconectar" onClick={() => handleDisconnect(num.id)}>
                        <RefreshCw size={18} />
                      </button>
                    )}
                    
                    <button className="icon-btn" title="Remover" style={{ color: '#ef4444' }}>
                      <Trash2 size={18} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
          {numbers.length === 0 && !loading && (
            <div className="panel-card text-center" style={{ padding: '48px 24px' }}>
              <Smartphone size={40} style={{ color: 'var(--text-muted)', opacity: 0.3, margin: '0 auto 12px' }} />
              <p className="text-muted text-sm">Nenhum aparelho configurado.</p>
            </div>
          )}
        </div>
      </div>

      {selectedForPrompt && (
        <PromptModal 
          number={selectedForPrompt} 
          onClose={() => setSelectedForPrompt(null)} 
        />
      )}
    </div>
  );
}
