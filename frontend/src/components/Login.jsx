import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { LogIn } from 'lucide-react';

export default function Login({ onShowRegister }) {
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleLogin(e) {
    e.preventDefault();
    setError('');
    
    if (!email || !password) {
      return setError('Preencha os campos');
    }

    setLoading(true);
    const { success, error: msg } = await signIn({ email, password });
    
    if (!success) {
      setError(msg);
      setLoading(false);
    }
    // If success, AuthContext will handle state redirection natively
  }

  return (
    <div className="app-container flex items-center justify-center">
      <div 
        style={{
          width: '100%',
          maxWidth: '400px',
          padding: '40px 32px',
          backgroundColor: 'var(--bg-panel)',
          borderRadius: 'var(--radius-lg)',
          boxShadow: 'var(--shadow-float)'
        }}
        className="flex-col"
      >
        <div className="flex-col items-center" style={{ marginBottom: '32px' }}>
          <div className="avatar" style={{ background: 'rgba(0,168,132,0.1)', color: 'var(--primary)', width: '64px', height: '64px', marginBottom: '16px' }}>
            <LogIn size={32} />
          </div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 600 }}>Entrar no CRM</h1>
          <p className="text-muted text-sm mt-2">Plataforma SaaS Multitenant</p>
        </div>

        {error && (
          <div style={{ padding: '12px', background: 'rgba(239, 68, 68, 0.1)', color: '#ef4444', borderRadius: 'var(--radius-sm)', marginBottom: '20px', fontSize: '0.875rem' }}>
            {error}
          </div>
        )}

        <form onSubmit={handleLogin} className="flex-col" style={{ gap: '16px' }}>
          <div className="flex-col">
            <label className="text-sm font-medium mb-1 text-muted">E-mail Corporativo</label>
            <input 
              type="email" 
              className="chat-input shadow" 
              placeholder="lucas@exemplo.com"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
            />
          </div>
          
          <div className="flex-col">
            <label className="text-sm font-medium mb-1 text-muted">Senha de Acesso</label>
            <input 
              type="password" 
              className="chat-input shadow" 
              placeholder="••••••••"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
            />
          </div>
          
          <button 
             type="submit" 
             disabled={loading}
             style={{
               marginTop: '8px',
               width: '100%',
               padding: '14px',
               backgroundColor: 'var(--primary)',
               color: '#fff',
               border: 'none',
               borderRadius: 'var(--radius-sm)',
               fontSize: '1rem',
               fontWeight: 600,
               cursor: loading ? 'not-allowed' : 'pointer',
               opacity: loading ? 0.7 : 1,
               transition: 'all 0.2s'
             }}
          >
            {loading ? 'Entrando...' : 'Acessar Workspace'}
          </button>
        </form>

        {onShowRegister && (
          <button
            onClick={onShowRegister}
            className="flex items-center justify-center gap-2 text-sm text-muted mt-5"
            style={{ background: 'none', border: 'none', cursor: 'pointer', width: '100%' }}
          >
            Ainda não tem conta? <strong style={{ color: 'var(--primary)' }}>Criar conta grátis</strong>
          </button>
        )}
      </div>
    </div>
  );
}

