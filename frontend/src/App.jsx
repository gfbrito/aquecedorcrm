import { useState, useEffect } from 'react';
import Sidebar from './components/Sidebar';
import ChatList from './components/ChatList';
import ChatThread from './components/ChatThread';
import CrmPanel from './components/CrmPanel';
import Login from './components/Login';
import Register from './components/Register';
import Connections from './components/Connections';
import KanbanBoard from './components/KanbanBoard';
import SuperAdmin from './components/SuperAdmin';
import Settings from './components/Settings';
import BulkMessaging from './components/BulkMessaging';
import Analytics from './components/Analytics';
import ChatbotRules from './components/ChatbotRules';
import { useAuth } from './contexts/AuthContext';
import { useSocket } from './contexts/SocketContext';
import api from './services/api';
import './App.css';


function App() {
  const { signed, loading: authLoading } = useAuth();
  const { socket } = useSocket();

  const [currentView, setCurrentView] = useState('inbox');
  const [activeChatId, setActiveChatId] = useState(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const [showRegister, setShowRegister] = useState(false);
  
  // Mock State for Preview
  const [loading, setLoading] = useState(false);
  const [conversations, setConversations] = useState([]);
  const [messages, setMessages] = useState({});

  useEffect(() => {
    if (!signed) return;

    fetchConversations();
  }, [signed]);

  // Socket Live Listeners
  useEffect(() => {
    if (!socket) return;

    const handleMessageReceived = (data) => {
      console.log('[App] New message from WebSocket:', data);
      
      const { conversationId, message } = data;
      
      // Upsert message
      setMessages(prev => ({
        ...prev,
        [conversationId]: [...(prev[conversationId] || []), message]
      }));

      // Update conversation snippet and pull to top
      setConversations(prev => {
        let updated = false;
        const newConversations = prev.map(c => {
          if (c.id === conversationId) {
            updated = true;
            return {
              ...c, 
              last_message: message.body,
              last_message_at: message.created_at || message.timestamp
            };
          }
          return c;
        });

        if (!updated) {
          // If conversation wasn't found in current memory, we could either 
          // fetch it or optimistically add it. For now, we refetch to keep it clean.
          fetchConversations();
        }

        return newConversations.sort((a, b) => new Date(b.last_message_at) - new Date(a.last_message_at));
      });
    };

    socket.on('message_received', handleMessageReceived);

    return () => {
      socket.off('message_received', handleMessageReceived);
    };
  }, [socket]);

  // Fetch full conversation history on click
  useEffect(() => {
    if (activeChatId && !messages[activeChatId]) {
      api.get(`/conversations/${activeChatId}`).then(res => {
        setMessages(p => ({ ...p, [activeChatId]: res.data.data.messages || [] }));
      }).catch(err => console.error(err));
    }
  }, [activeChatId]);

  async function fetchConversations() {
    try {
      setLoading(true);
      const res = await api.get('/conversations');
      setConversations(res.data.data || []);
    } catch (err) {
      console.error('Error fetching conversations:', err);
    } finally {
      setLoading(false);
    }
  }

  const activeConversation = conversations.find(c => c.id === activeChatId);
  const activeMessages = messages[activeChatId] || [];

  const handleSendMessage = async (convoId, text, type = 'text', mediaData = null) => {
    try {
      // API call to backend queue
      const payload = {
        body: text,
        type: type
      };
      if (mediaData) {
        payload.mediaData = mediaData;
      }
      const res = await api.post(`/conversations/${convoId}/messages`, payload);

      const messageObj = res.data.data;
      
      // Optimistic UI insert
      setMessages(prev => ({
        ...prev,
        [convoId]: [...(prev[convoId] || []), messageObj]
      }));

      setConversations(prev => prev.map(c => 
        c.id === convoId 
          ? { ...c, last_message: text, last_message_at: new Date().toISOString() }
          : c
      ));

    } catch (err) {
      console.error('Failed to send message:', err);
      // fallback error handling could go here
    }
  };

  const handleUpdateKanban = async (convoId, column) => {
    try {
      // Optimistic UI
      setConversations(prev => prev.map(c => 
        c.id === convoId ? { ...c, kanban_column: column } : c
      ));
      
      // Persist in DB
      await api.patch(`/conversations/${convoId}`, { kanban_column: column });
    } catch (err) {
      console.error('Failed to update stage:', err);
      fetchConversations(); // restore previous state
    }
  };

  if (authLoading) {
    return <div className="app-container flex items-center justify-center">Verificando sessão...</div>;
  }

  if (!signed) {
    if (showRegister) return <Register onBack={() => setShowRegister(false)} />;
    return <Login onShowRegister={() => setShowRegister(true)} />;
  }


  return (
    <div className="app-container">
      <Sidebar setView={setCurrentView} currentView={currentView} />
      
      {currentView === 'inbox' && (
        <ChatList 
          conversations={conversations} 
          activeId={activeChatId} 
          setActiveId={(id) => {
            setActiveChatId(id);
            if (!panelOpen) setPanelOpen(true);
          }} 
        />
      )}

      {currentView === 'kanban' && <KanbanBoard />}

      {currentView === 'analytics' && <Analytics />}

      {currentView === 'chatbot' && <ChatbotRules />}

      {currentView === 'superadmin' && <SuperAdmin />}


      {currentView === 'settings' && <Settings />}

      {currentView === 'bulk' && <BulkMessaging />}

      {currentView === 'contacts' && (
        <div className="flex-col items-center justify-center flex-1" style={{ padding: '24px' }}>
          <h2>Gestão de Leads</h2>
          <p className="text-muted mt-2">Listagem de clientes e integrações futuras.</p>
        </div>
      )}

      {currentView === 'connections' && <Connections />}

      {/* Main Thread Area */}
      {currentView === 'inbox' && (
        <ChatThread 
          conversation={activeConversation}
          messages={activeMessages}
          onSendMessage={handleSendMessage}
          setPanelOpen={setPanelOpen}
        />
      )}

      {/* CRM Side Panel */}
      {currentView === 'inbox' && panelOpen && activeConversation && (
        <CrmPanel 
          conversation={activeConversation}
          closePanel={() => setPanelOpen(false)}
          onUpdateKanban={handleUpdateKanban}
        />
      )}
    </div>
  );
}

export default App;
