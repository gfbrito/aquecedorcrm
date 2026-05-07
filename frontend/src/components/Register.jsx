import { useState } from 'react';
import { UserPlus, ArrowLeft } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import api from '../services/api';

export default function Register({ onBack }) {
  const { signIn } = useAuth();
  const [companyName, setCompanyName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleRegister(e) {
    e.preventDefault();
    setError('');

    if (!companyName.trim() || !email || !password) return setError('Preencha todos os campos.');
    if (password.length < 8) return setError('A senha deve ter no mínimo 8 caracteres.');
    if (password !== confirm) return setError('As senhas não coincidem.');

    setLoading(true);
    try {
      const res = await api.post('/onboarding/register', {
        company_name: companyName,
        email,
        password,
        plan: 'free',
      });
      const { access_token, refresh_token, user } = res.data;

      // Inject into AuthContext directly
      localStorage.setItem('@crm:token', access_token);
      localStorage.setItem('@crm:refresh', refresh_token);
      localStorage.setItem('@crm:user', JSON.stringify(user));
      api.defaults.headers['Authorization'] = `Bearer ${access_token}`;

      // Use signIn to update context state
      await signIn({ email, password });
    } catch (err) {
      setError(err?.response?.data?.error || 'Erro ao criar conta. Tente novamente.');
      setLoading(false);
    }
  }

  return (
    <div className="app-container flex items-center justify-center">
      <div
        style={{
          width: '100%',
          maxWidth: '420px',
          padding: '40px 32px',
          backgroundColor: 'var(--bg-panel)',
          borderRadius: 'var(--radius-lg)',
          boxShadow: 'var(--shadow-float)',
        }}
        className="flex-col"
      >
        {/* Header */}
        <div className="flex-col items-center" style={{ marginBottom: '32px' }}>
          <div className="avatar" style={{ background: 'rgba(0,168,132,0.1)', color: 'var(--primary)', width: '64px', height: '64px', marginBottom: '16px' }}>
            <UserPlus size={32} />
          </div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 700, letterSpacing: '-0.02em' }}>Criar Conta Grátis</h1>
          <p className="text-muted text-sm mt-2">Começa agora, sem cartão de crédito</p>
        </div>

        {error && (
          <div style={{ padding: '12px', background: 'rgba(239,68,68,0.1)', color: '#ef4444', borderRadius: 'var(--radius-sm)', marginBottom: '20px', fontSize: '0.875rem' }}>
            {error}
          </div>
        )}

        <form onSubmit={handleRegister} className="flex-col" style={{ gap: '16px' }}>
          <div className="flex-col">
            <label className="text-sm font-medium mb-1 text-muted">Nome da Empresa</label>
            <input
              type="text"
              className="chat-input shadow"
              placeholder="Minha Empresa Ltda."
              value={companyName}
              onChange={e => setCompanyName(e.target.value)}
              required
            />
          </div>

          <div className="flex-col">
            <label className="text-sm font-medium mb-1 text-muted">E-mail</label>
            <input
              type="email"
              className="chat-input shadow"
              placeholder="admin@empresa.com"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="flex gap-3">
            <div className="flex-col flex-1">
              <label className="text-sm font-medium mb-1 text-muted">Senha</label>
              <input
                type="password"
                className="chat-input shadow"
                placeholder="Mín. 8 caracteres"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
              />
            </div>
            <div className="flex-col flex-1">
              <label className="text-sm font-medium mb-1 text-muted">Confirmar</label>
              <input
                type="password"
                className="chat-input shadow"
                placeholder="••••••••"
                value={confirm}
                onChange={e => setConfirm(e.target.value)}
                required
              />
            </div>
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
              transition: 'all 0.2s',
            }}
          >
            {loading ? 'Criando conta...' : 'Criar Workspace'}
          </button>
        </form>

        <button
          onClick={onBack}
          className="flex items-center justify-center gap-2 text-sm text-muted mt-5"
          style={{ background: 'none', border: 'none', cursor: 'pointer', width: '100%' }}
        >
          <ArrowLeft size={14} /> Já tenho conta — fazer login
        </button>
      </div>
    </div>
  );
}
