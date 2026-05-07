import { useState, useEffect } from 'react';
import { ShieldAlert, CreditCard, Users, CheckCircle, Ban } from 'lucide-react';

export default function SuperAdmin() {
  const [tenants, setTenants] = useState([
    { id: 1, name: 'Acme LTDA', plan: 'Pro', status: 'active', dt_due: '2026-05-10', users: 5 },
    { id: 2, name: 'Loja do Zé', plan: 'Starter', status: 'overdue', dt_due: '2026-03-25', users: 1 },
    { id: 3, name: 'Tech Solutions', plan: 'Enterprise', status: 'active', dt_due: '2026-11-20', users: 12 },
  ]);

  const toggleStatus = (id) => {
    setTenants(prev => prev.map(t => {
      if (t.id === id) {
        return { ...t, status: t.status === 'active' ? 'blocked' : 'active' };
      }
      return t;
    }));
  };

  return (
    <div className="flex-col flex-1" style={{ padding: '24px', overflowY: 'auto' }}>
      <div className="app-header mb-4" style={{ paddingLeft: 0 }}>
        <h2 className="flex items-center gap-2">
          <ShieldAlert size={28} className="text-main" />
          <span>Gestão Super Admin</span>
        </h2>
      </div>

      <div className="flex gap-4 mb-6">
        <div style={{ flex: 1, padding: '20px', backgroundColor: 'var(--bg-panel)', borderRadius: '12px' }}>
          <h3 className="text-muted text-sm uppercase tracking-wider mb-2">Total Tenants</h3>
          <span style={{ fontSize: '2rem', fontWeight: 'bold' }}>{tenants.length}</span>
        </div>
        <div style={{ flex: 1, padding: '20px', backgroundColor: 'var(--bg-panel)', borderRadius: '12px' }}>
          <h3 className="text-muted text-sm uppercase tracking-wider mb-2">Faturamento Estimado</h3>
          <span style={{ fontSize: '2rem', fontWeight: 'bold', color: 'var(--primary)' }}>R$ 1.450,00</span>
        </div>
        <div style={{ flex: 1, padding: '20px', backgroundColor: 'var(--bg-panel)', borderRadius: '12px' }}>
          <h3 className="text-muted text-sm uppercase tracking-wider mb-2">Inadimplentes</h3>
          <span style={{ fontSize: '2rem', fontWeight: 'bold', color: '#ef4444' }}>
            {tenants.filter(t => t.status === 'overdue').length}
          </span>
        </div>
      </div>

      {/* Evolution API Configuration */}
      <div className="mb-6 card-panel" style={{ padding: '24px' }}>
        <div className="flex items-center gap-2 mb-4">
          <ShieldAlert size={20} className="text-primary" />
          <h3 className="font-bold" style={{ fontSize: '1.1rem' }}>Integração Evolution API (Global)</h3>
        </div>
        <p className="text-sm text-muted mb-4">
          Configure a URL base e a Global API Key da sua instância da Evolution API. Todos os tenants utilizarão esta instância para conectar os números do WhatsApp.
        </p>
        <div className="flex gap-4">
          <div className="flex-col flex-1">
            <label className="text-sm font-medium mb-1 text-muted">Evolution API URL</label>
            <input 
              type="text" 
              className="chat-input shadow" 
              placeholder="https://evo.suaempresa.com"
            />
          </div>
          <div className="flex-col flex-1">
            <label className="text-sm font-medium mb-1 text-muted">Global API Key</label>
            <input 
              type="password" 
              className="chat-input shadow" 
              placeholder="••••••••••••••••"
            />
          </div>
        </div>
        <div className="mt-4 flex justify-end">
          <button className="btn-primary" style={{ padding: '10px 24px' }}>
            Salvar Configurações Evo
          </button>
        </div>
      </div>

      <div style={{ backgroundColor: 'var(--bg-panel)', borderRadius: '12px', padding: '1px' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
              <th style={{ padding: '16px' }}>Tenant (Empresa)</th>
              <th style={{ padding: '16px' }}>Plano</th>
              <th style={{ padding: '16px' }}>Usuários</th>
              <th style={{ padding: '16px' }}>Vencimento</th>
              <th style={{ padding: '16px' }}>Status</th>
              <th style={{ padding: '16px' }}>Ações</th>
            </tr>
          </thead>
          <tbody>
            {tenants.map(t => (
              <tr key={t.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.02)' }}>
                <td style={{ padding: '16px', fontWeight: 500 }}>{t.name}</td>
                <td style={{ padding: '16px' }}>{t.plan}</td>
                <td style={{ padding: '16px' }}><Users size={16} className="inline mr-1 text-muted"/>{t.users}</td>
                <td style={{ padding: '16px', color: t.status === 'overdue' ? '#ef4444' : 'inherit' }}>{t.dt_due}</td>
                <td style={{ padding: '16px' }}>
                  <span className={`badge ${t.status === 'active' ? 'badge-progress' : t.status === 'overdue' ? 'badge-new' : ''}`} style={{ backgroundColor: t.status === 'blocked' ? '#374151' : undefined }}>
                    {t.status.toUpperCase()}
                  </span>
                </td>
                <td style={{ padding: '16px' }}>
                  <button 
                    onClick={() => toggleStatus(t.id)} 
                    title={t.status === 'active' ? 'Bloquear Serviço' : 'Reativar Serviço'}
                    className="icon-btn" style={{ color: t.status === 'active' ? '#ef4444' : 'var(--primary)' }}
                  >
                    {t.status === 'active' ? <Ban size={20} /> : <CheckCircle size={20} />}
                  </button>
                  <button className="icon-btn" title="Faturas Stripe" style={{ marginLeft: '8px' }}>
                    <CreditCard size={20} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
