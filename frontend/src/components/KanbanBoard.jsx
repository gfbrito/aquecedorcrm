import { useState, useEffect } from 'react';
import { DndContext, useDroppable, useDraggable, closestCenter } from '@dnd-kit/core';
import api from '../services/api';
import { formatDistanceToNow } from 'date-fns';
import { ptBR } from 'date-fns/locale';

function DraggableCard({ conversation }) {
  const { attributes, listeners, setNodeRef, transform } = useDraggable({
    id: conversation.id.toString(),
    data: conversation
  });

  const style = transform ? {
    transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`,
    zIndex: 999,
  } : undefined;

  return (
    <div 
      ref={setNodeRef} 
      style={{ ...style, cursor: 'grab', padding: '16px', backgroundColor: 'var(--bg-panel)', borderRadius: '8px', marginBottom: '12px', border: '1px solid rgba(255,255,255,0.05)' }} 
      {...listeners} 
      {...attributes}
      className="shadow"
    >
      <div className="flex items-center gap-3 mb-3">
        <div className="avatar" style={{ width: '32px', height: '32px', fontSize: '0.9rem' }}>{conversation.avatar}</div>
        <div style={{ flex: 1, overflow: 'hidden' }}>
          <h4 className="font-semibold text-sm truncate">{conversation.contact_name}</h4>
          <span className="text-xs text-muted truncate block">{conversation.contact_phone}</span>
        </div>
      </div>
      <p className="text-xs text-muted truncate">{conversation.last_message || 'Nova conversa...'}</p>
      <div className="flex justify-between items-center mt-3">
        <span className="text-xs" style={{ color: 'var(--primary)', fontWeight: 600 }}>#{conversation.id}</span>
        <span className="text-[10px] text-muted">{conversation.last_message_at ? formatDistanceToNow(new Date(conversation.last_message_at), { addSuffix: true, locale: ptBR }) : ''}</span>
      </div>
    </div>
  );
}

function DroppableColumn({ id, title, conversations }) {
  const { isOver, setNodeRef } = useDroppable({ id });

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', backgroundColor: isOver ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.02)', borderRadius: '12px', overflow: 'hidden', border: '1px solid rgba(255,255,255,0.05)' }}>
      <div style={{ padding: '16px', borderBottom: '1px solid rgba(255,255,255,0.05)', backgroundColor: 'var(--bg-panel)' }}>
        <h3 className="font-semibold">{title} <span className="text-muted ml-2 text-sm">({conversations.length})</span></h3>
      </div>
      <div ref={setNodeRef} style={{ padding: '16px', flex: 1, overflowY: 'auto' }}>
        {conversations.map(c => <DraggableCard key={c.id} conversation={c} />)}
      </div>
    </div>
  );
}

export default function KanbanBoard() {
  const [conversations, setConversations] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchConversations();
  }, []);

  async function fetchConversations() {
    try {
      const res = await api.get('/conversations');
      setConversations(res.data.data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  const handleDragEnd = async (event) => {
    const { active, over } = event;
    if (!over) return;

    const conversationId = parseInt(active.id, 10);
    const newColumn = over.id;

    const conversation = conversations.find(c => c.id === conversationId);
    if (!conversation || conversation.kanban_column === newColumn) return;

    // Optimistic Update
    setConversations(prev => prev.map(c => c.id === conversationId ? { ...c, kanban_column: newColumn } : c));

    try {
      await api.patch(`/conversations/${conversationId}`, { kanban_column: newColumn });
    } catch (err) {
      console.error(err);
      fetchConversations(); // restore on error
    }
  };

  const cols = [
    { id: 'new', title: 'Novos Leads' },
    { id: 'in_progress', title: 'Em Atendimento' },
    { id: 'closed', title: 'Fechados / Resolvidos' }
  ];

  if (loading) return <div className="flex-col items-center justify-center flex-1">Carregando painel Kanban...</div>;

  return (
    <div className="flex-col flex-1" style={{ padding: '24px', height: '100%' }}>
      <div className="app-header mb-4" style={{ paddingLeft: 0 }}>
        <h2>Painel Kanban (Funil)</h2>
      </div>

      <div className="flex gap-6" style={{ height: 'calc(100% - 70px)' }}>
        <DndContext collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          {cols.map(col => (
            <DroppableColumn 
              key={col.id} 
              id={col.id} 
              title={col.title} 
              conversations={conversations.filter(c => (c.kanban_column || 'new') === col.id)} 
            />
          ))}
        </DndContext>
      </div>
    </div>
  );
}
