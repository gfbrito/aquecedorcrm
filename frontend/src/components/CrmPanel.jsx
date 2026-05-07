import { useState, useEffect } from 'react';
import { Tag, User, KanbanSquare, StickyNote, X } from 'lucide-react';
import api from '../services/api';

export default function CrmPanel({ conversation, closePanel, onUpdateKanban }) {
  const [users, setUsers] = useState([]);
  const [assigning, setAssigning] = useState(false);

  useEffect(() => {
    api.get('/users').then(res => setUsers(res.data.data)).catch(err => console.error(err));
  }, []);

  if (!conversation) return null;

  const handleAssignUser = async (userId) => {
    setAssigning(true);
    try {
      await api.patch(`/conversations/${conversation.id}`, { 
        assigned_user_id: userId ? parseInt(userId, 10) : null 
      });
      // In full flow, this would visually update conversation state via context/props
    } catch (err) {
      console.error(err);
    } finally {
      setAssigning(false);
    }
  };

  return (
    <div className="crm-panel">
      <div className="app-header justify-between">
        <span className="font-semibold px-2">Detalhes (CRM)</span>
        <button className="icon-btn" onClick={closePanel}><X size={20} /></button>
      </div>

      <div className="flex-col" style={{ padding: '24px 16px', gap: '24px', overflowY: 'auto' }}>
        
        {/* Contato Box */}
        <div className="flex-col items-center" style={{ gap: '12px' }}>
          <div className="avatar" style={{ width: '80px', height: '80px', fontSize: '2rem' }}>
            {conversation.avatar}
          </div>
          <div className="flex-col items-center">
            <h3 style={{ fontSize: '1.25rem' }}>{conversation.contact_name}</h3>
            <span className="text-muted">{conversation.contact_phone}</span>
          </div>
        </div>

        {/* Info CRM */}
        <div className="flex-col" style={{ gap: '16px' }}>

          <div style={{ padding: '16px', backgroundColor: 'rgba(255,255,255,0.03)', borderRadius: 'var(--radius-md)' }}>
            <div className="flex items-center gap-2 mb-3">
              <User size={16} className="text-muted"/>
              <span className="font-semibold text-sm">Responsável</span>
            </div>
            <select 
              className="chat-input" 
              style={{ padding: '8px 12px', fontSize: '0.875rem' }}
              defaultValue={conversation.assigned_user_id || ''}
              onChange={(e) => handleAssignUser(e.target.value)}
              disabled={assigning}
            >
              <option value="">Nenhum</option>
              {users.map(u => (
                <option key={u.id} value={u.id}>{u.name}</option>
              ))}
            </select>
          </div>

          <div style={{ padding: '16px', backgroundColor: 'rgba(255,255,255,0.03)', borderRadius: 'var(--radius-md)' }}>
            <div className="flex items-center gap-2 mb-3">
              <KanbanSquare size={16} className="text-muted"/>
              <span className="font-semibold text-sm">Fase do Funil</span>
            </div>
            <select 
              className="chat-input" 
              style={{ padding: '8px 12px', fontSize: '0.875rem' }}
              value={conversation.kanban_column || 'new'}
              onChange={(e) => onUpdateKanban(conversation.id, e.target.value)}
            >
              <option value="new">Novo (Caixa de Entrada)</option>
              <option value="in_progress">Em Atendimento</option>
              <option value="closed">Fechado</option>
            </select>
          </div>

          <div style={{ padding: '16px', backgroundColor: 'rgba(255,255,255,0.03)', borderRadius: 'var(--radius-md)' }}>
            <div className="flex items-center gap-2 mb-3">
              <Tag size={16} className="text-muted"/>
              <span className="font-semibold text-sm">Tags ({conversation.tags ? conversation.tags.length : 0})</span>
            </div>
            <div className="flex" style={{ gap: '8px', flexWrap: 'wrap' }}>
              {(conversation.tags || []).map(t => (
                <span key={t} style={{ 
                  backgroundColor: 'rgba(0,168,132,0.1)', 
                  color: 'var(--primary)', 
                  padding: '4px 8px', 
                  borderRadius: '12px', 
                  fontSize: '0.75rem',
                  fontWeight: 500
                }}>
                  #{t}
                </span>
              ))}
            </div>
          </div>

          <div style={{ padding: '16px', backgroundColor: 'rgba(255,255,255,0.03)', borderRadius: 'var(--radius-md)' }}>
            <div className="flex items-center gap-2 mb-3">
              <StickyNote size={16} className="text-muted"/>
              <span className="font-semibold text-sm">Notas Internas</span>
            </div>
            <textarea 
              className="chat-input" 
              style={{ minHeight: '80px', padding: '10px', fontSize: '0.875rem', resize: 'vertical' }}
              placeholder="Adicionar nota..."
              defaultValue=""
            />
            <button style={{ 
              marginTop: '8px', 
              width: '100%', 
              padding: '8px', 
              backgroundColor: '#2a2f32', 
              border: 'none', 
              borderRadius: 'var(--radius-sm)', 
              color: 'var(--text-main)',
              cursor: 'pointer'
            }}>Salvar Nota</button>
          </div>

        </div>
      </div>
    </div>
  );
}
