import { MessageSquare, Users, KanbanSquare, Settings, LogOut, Smartphone, ShieldAlert, Send, BarChart2, Bot } from 'lucide-react';

export default function Sidebar({ setView, currentView }) {
  const navItems = [
    { id: 'inbox', icon: <MessageSquare size={20} />, label: 'Chats' },
    { id: 'kanban', icon: <KanbanSquare size={20} />, label: 'Kanban' },
    { id: 'bulk', icon: <Send size={20} />, label: 'Envio Massa' },
    { id: 'analytics', icon: <BarChart2 size={20} />, label: 'Analytics' },
    { id: 'chatbot', icon: <Bot size={20} />, label: 'Chatbot' },
    { id: 'contacts', icon: <Users size={20} />, label: 'Contatos' },
    { id: 'connections', icon: <Smartphone size={20} />, label: 'Conexões' }
  ];


  return (
    <div style={{ 
      width: '68px', minWidth: '68px', 
      display: 'flex', flexDirection: 'column',
      alignItems: 'center', 
      padding: '16px 0', 
      justifyContent: 'space-between',
      background: 'linear-gradient(180deg, var(--bg-sidebar) 0%, #0a0d12 100%)',
      borderRight: '1px solid var(--border-color)'
    }}>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
        {/* Logo */}
        <div style={{ 
          width: 40, height: 40, 
          borderRadius: 'var(--radius-sm)',
          background: 'linear-gradient(135deg, var(--primary) 0%, #00a87e 100%)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          color: '#fff', fontWeight: 800, fontSize: '1rem',
          marginBottom: '20px',
          boxShadow: '0 4px 16px rgba(0, 200, 150, 0.3)'
        }}>
          CW
        </div>
        
        {navItems.map(item => (
          <button 
            key={item.id} 
            className="icon-btn"
            style={{ 
              color: currentView === item.id ? 'var(--primary)' : 'var(--text-muted)',
              background: currentView === item.id ? 'var(--primary-dim)' : 'transparent',
              width: 42, height: 42,
              borderRadius: 'var(--radius-sm)',
              position: 'relative'
            }}
            onClick={() => setView(item.id)}
            title={item.label}
          >
            {item.icon}
            {currentView === item.id && (
              <div style={{
                position: 'absolute', left: -10, top: '50%', transform: 'translateY(-50%)',
                width: 3, height: 20, borderRadius: 2,
                background: 'var(--primary)'
              }} />
            )}
          </button>
        ))}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
        <button 
          className="icon-btn"
          style={{ 
            color: currentView === 'superadmin' ? 'var(--accent)' : 'var(--text-muted)',
            background: currentView === 'superadmin' ? 'var(--accent-dim)' : 'transparent',
            width: 42, height: 42, borderRadius: 'var(--radius-sm)'
          }}
          onClick={() => setView('superadmin')} 
          title="Super Admin"
        >
          <ShieldAlert size={20} />
        </button>
        <button 
          className="icon-btn"
          title="Configurações" 
          onClick={() => setView('settings')}
          style={{ 
            color: currentView === 'settings' ? 'var(--primary)' : 'var(--text-muted)',
            background: currentView === 'settings' ? 'var(--primary-dim)' : 'transparent',
            width: 42, height: 42, borderRadius: 'var(--radius-sm)'
          }}
        >
          <Settings size={20} />
        </button>
        <div style={{ width: '60%', height: 1, background: 'var(--border-color)', margin: '4px 0' }} />
        <button className="icon-btn" title="Sair" style={{ width: 42, height: 42, borderRadius: 'var(--radius-sm)' }}>
          <LogOut size={20} />
        </button>
      </div>
    </div>
  );
}
