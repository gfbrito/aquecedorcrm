import { useState, useRef } from 'react';
import { format } from 'date-fns';
import { Paperclip, Smile, Send, MoreVertical, Phone, Mic, Square, Image as ImageIcon, File } from 'lucide-react';

export default function ChatThread({ conversation, messages, onSendMessage, setPanelOpen }) {
  const [recording, setRecording] = useState(false);
  const fileInputRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);

  if (!conversation) {
    return (
      <div className="main-chat flex-col items-center justify-center">
        <div style={{ padding: '24px', backgroundColor: 'var(--bg-panel)', borderRadius: '12px', textAlign: 'center' }}>
          <h2 style={{ fontSize: '1.5rem', marginBottom: '8px' }}>CRM WhatsApp</h2>
          <p className="text-muted">Selecione uma conversa ao lado para iniciar o atendimento.</p>
        </div>
      </div>
    );
  }

  const handleSend = (e) => {
    e.preventDefault();
    const val = e.target.msg.value;
    if (!val.trim()) return;
    onSendMessage(conversation.id, val, 'text');
    e.target.msg.value = '';
  };

  const getBase64 = (file) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result);
    reader.onerror = error => reject(error);
  });

  const handleFileChange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    try {
      const base64 = await getBase64(file);
      const isImage = file.type.startsWith('image/');
      const type = isImage ? 'image' : 'document';
      
      onSendMessage(conversation.id, file.name, type, base64);
      e.target.value = null; // reset
    } catch (err) {
      console.error('File read error', err);
    }
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const base64 = await getBase64(audioBlob);
        onSendMessage(conversation.id, 'Áudio Gravado', 'audio', base64);
        stream.getTracks().forEach(track => track.stop()); // Stop mic
      };

      mediaRecorder.start();
      setRecording(true);
    } catch (err) {
      console.error('Microphone error', err);
      alert('Não foi possível acessar o microfone.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setRecording(false);
    }
  };

  // Fun helper: Message body renderer for media
  const renderMessageBody = (msg) => {
    if (msg.type === 'image') return <div className="flex items-center gap-2"><ImageIcon size={16}/><span>[Imagem] {msg.body}</span></div>;
    if (msg.type === 'audio') return <div className="flex items-center gap-2"><Mic size={16}/><span>[Áudio] {msg.body}</span></div>;
    if (msg.type === 'document') return <div className="flex items-center gap-2"><File size={16}/><span>[Documento] {msg.body}</span></div>;
    return <span>{msg.body}</span>;
  };

  return (
    <div className="main-chat">
      <div className="app-header justify-between">
        <div className="flex items-center gap-3">
          <div className="avatar" style={{ width: '40px', height: '40px' }}>
            {conversation.avatar}
          </div>
          <div className="flex-col">
            <span className="font-semibold" style={{ fontSize: '1rem' }}>{conversation.contact_name}</span>
            <span className="text-muted text-xs">{conversation.contact_phone}</span>
          </div>
        </div>

        <div className="flex gap-2">
          <button className="icon-btn"><Phone size={20} /></button>
          <button className="icon-btn" onClick={() => setPanelOpen(p => !p)} title="CRM Painel">
            <MoreVertical size={20} />
          </button>
        </div>
      </div>

      <div className="chat-messages">
        {messages.map((msg) => (
          <div key={msg.id} className={`msg-wrapper ${msg.direction}`}>
            <div className="msg-bubble shadow">
              {renderMessageBody(msg)}
              <span className="msg-time">
                {format(new Date(msg.timestamp || new Date()), 'HH:mm')}
              </span>
            </div>
          </div>
        ))}
      </div>

      <div className="chat-input-area">
        <input 
          type="file" 
          ref={fileInputRef} 
          style={{ display: 'none' }} 
          onChange={handleFileChange} 
        />
        
        <button className="icon-btn" onClick={() => fileInputRef.current?.click()} title="Anexar arquivo">
          <Paperclip size={22} />
        </button>

        {recording ? (
          <button className="icon-btn" style={{ color: '#ef4444' }} onClick={stopRecording} title="Parar gravação">
            <Square size={22} />
          </button>
        ) : (
          <button className="icon-btn" onClick={startRecording} title="Gravar áudio">
            <Mic size={22} />
          </button>
        )}
        
        <form onSubmit={handleSend} className="flex-1 flex items-center gap-2 ml-2">
          <input 
            type="text" 
            name="msg" 
            className="chat-input shadow" 
            placeholder={recording ? "Gravando áudio..." : "Digite uma mensagem..."}
            disabled={recording}
            autoComplete="off"
            autoFocus 
          />
          <button type="submit" disabled={recording} className="icon-btn" style={{ 
            backgroundColor: recording ? 'var(--text-muted)' : 'var(--primary)', 
            color: '#fff', 
            borderRadius: '50%' 
          }}>
            <Send size={18} style={{ marginLeft: '2px', marginBottom: '2px' }}/>
          </button>
        </form>
      </div>
    </div>
  );
}
