import { formatDistanceToNow } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Search, Filter } from 'lucide-react';

export default function ChatList({ conversations, activeId, setActiveId }) {
  const getBadgeClass = (col) => {
    switch(col) {
      case 'new': return 'badge-new';
      case 'in_progress': return 'badge-progress';
      case 'closed': return 'badge-closed';
      default: return '';
    }
  };

  const getColName = (col) => {
    switch(col) {
      case 'new': return 'Novo';
      case 'in_progress': return 'Em Atendimento';
      case 'closed': return 'Fechado';
      default: return col;
    }
  };

  return (
    <div className="sidebar" style={{ width: '380px' }}>
      <div className="app-header justify-between">
        <h2 style={{ fontSize: '1.2rem', fontWeight: 600 }}>Conversas</h2>
        <div className="flex gap-2">
          <button className="icon-btn"><Search size={20} /></button>
          <button className="icon-btn"><Filter size={20} /></button>
        </div>
      </div>
      
      <div className="flex-1" style={{ overflowY: 'auto' }}>
        {conversations.map(chat => (
          <div 
            key={chat.id} 
            className={`chat-item ${activeId === chat.id ? 'active' : ''}`}
            onClick={() => setActiveId(chat.id)}
          >
            <div className="avatar">
              {chat.avatar}
            </div>
            <div className="chat-info">
              <div className="chat-top">
                <span className="font-semibold text-main truncate" style={{ fontSize: '1rem' }}>
                  {chat.contact_name}
                </span>
                <span className="text-muted text-xs">
                  {formatDistanceToNow(new Date(chat.last_message_at), { addSuffix: true, locale: ptBR })}
                </span>
              </div>
              <div className="chat-bottom">
                <span className="text-muted text-sm truncate" style={{ maxWidth: '200px' }}>
                  {chat.last_message}
                </span>
                <span className={`badge ${getBadgeClass(chat.kanban_column)}`}>
                  {getColName(chat.kanban_column)}
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
