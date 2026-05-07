import { useState, useEffect } from 'react';
import { BarChart2, MessageSquare, Send, Users, Clock, TrendingUp, Award } from 'lucide-react';
import api from '../services/api';

function MiniSparkline({ data, color = 'var(--primary)' }) {
  if (!data || data.length === 0) return null;
  const max = Math.max(...data, 1);
  const h = 48;
  const w = 120;
  const pts = data.map((v, i) => {
    const x = (i / (data.length - 1)) * w;
    const y = h - (v / max) * h;
    return `${x},${y}`;
  }).join(' ');

  return (
    <svg width={w} height={h} style={{ overflow: 'visible' }}>
      <polyline
        points={pts}
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <polyline
        points={`0,${h} ${pts} ${w},${h}`}
        fill={color}
        fillOpacity="0.08"
        stroke="none"
      />
    </svg>
  );
}

function KpiCard({ icon, label, value, sub, sparkData, color }) {
  return (
    <div className="card-panel" style={{ flex: 1, minWidth: 160, padding: '20px', display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div className="flex justify-between items-start">
        <div style={{ width: 36, height: 36, borderRadius: 8, background: `${color}22`, display: 'flex', alignItems: 'center', justifyContent: 'center', color }}>
          {icon}
        </div>
        {sparkData && <MiniSparkline data={sparkData} color={color} />}
      </div>
      <div>
        <p className="text-xs text-muted uppercase font-bold tracking-wider">{label}</p>
        <p style={{ fontSize: '1.75rem', fontWeight: 800, lineHeight: 1.1, color: 'var(--text-primary)' }}>{value}</p>
        {sub && <p className="text-xs text-muted mt-1">{sub}</p>}
      </div>
    </div>
  );
}

export default function Analytics() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/analytics/overview')
      .then(res => { setData(res.data.data); setLoading(false); })
      .catch(() => { setError('Erro ao carregar métricas.'); setLoading(false); });
  }, []);

  if (loading) return (
    <div className="flex-col flex-1" style={{ padding: 32 }}>
      <div className="flex gap-4 mb-6">
        {[...Array(4)].map((_, i) => <div key={i} className="skeleton" style={{ flex: 1, height: 110, borderRadius: 12 }} />)}
      </div>
      <div className="skeleton" style={{ height: 200, borderRadius: 12 }} />
    </div>
  );

  if (error) return (
    <div className="flex-col flex-1 items-center justify-center" style={{ padding: 32, color: '#ef4444' }}>
      <TrendingUp size={40} style={{ opacity: 0.3, marginBottom: 12 }} />
      <p>{error}</p>
    </div>
  );

  const { conversations, message_volume, campaigns, top_agents, avg_response_minutes } = data;
  const sentSeries = message_volume.map(d => d.sent);
  const recvSeries = message_volume.map(d => d.received);

  const totalSent = message_volume.reduce((a, d) => a + d.sent, 0);
  const totalRecv = message_volume.reduce((a, d) => a + d.received, 0);

  const statusColor = { pending: '#f59e0b', processing: 'var(--primary)', completed: '#22c55e', paused: '#f59e0b', cancelled: '#6b7280' };

  return (
    <div className="flex-col flex-1" style={{ padding: '28px', overflowY: 'auto' }}>
      {/* HEADER */}
      <div className="flex items-center gap-3 mb-6">
        <div style={{ width: 44, height: 44, borderRadius: 'var(--radius-sm)', background: 'var(--primary-dim)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary)' }}>
          <BarChart2 size={24} />
        </div>
        <div>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 700, letterSpacing: '-0.02em' }}>Dashboard Analytics</h2>
          <p className="text-sm text-muted">Métricas dos últimos 30 dias</p>
        </div>
      </div>

      {/* KPI CARDS */}
      <div className="flex gap-4 mb-6" style={{ flexWrap: 'wrap' }}>
        <KpiCard
          icon={<MessageSquare size={18} />}
          label="Conversas ativas"
          value={conversations.open.toLocaleString('pt-BR')}
          sub={`${conversations.total.toLocaleString('pt-BR')} no total · ${conversations.new_this_week} esta semana`}
          color="var(--primary)"
        />
        <KpiCard
          icon={<Send size={18} />}
          label="Mensagens enviadas"
          value={totalSent.toLocaleString('pt-BR')}
          sub="últimos 30 dias"
          sparkData={sentSeries}
          color="#6366f1"
        />
        <KpiCard
          icon={<MessageSquare size={18} />}
          label="Mensagens recebidas"
          value={totalRecv.toLocaleString('pt-BR')}
          sub="últimos 30 dias"
          sparkData={recvSeries}
          color="var(--accent)"
        />
        <KpiCard
          icon={<Clock size={18} />}
          label="Tempo médio resposta"
          value={avg_response_minutes > 0 ? `${avg_response_minutes}min` : '—'}
          sub="primeira resposta"
          color="#f59e0b"
        />
      </div>

      <div className="flex gap-6" style={{ flexWrap: 'wrap' }}>
        {/* CAMPAIGNS TABLE */}
        <div className="card-panel" style={{ flex: 2, minWidth: 300, padding: '20px' }}>
          <h3 className="font-bold mb-4 flex items-center gap-2">
            <Send size={16} className="text-primary" /> Campanhas Recentes
          </h3>
          {campaigns.length === 0 ? (
            <p className="text-sm text-muted text-center py-4">Nenhuma campanha registrada.</p>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                  <th style={{ padding: '8px 0', textAlign: 'left', color: 'var(--text-muted)', fontWeight: 600 }}>Nome</th>
                  <th style={{ padding: '8px 0', textAlign: 'center', color: 'var(--text-muted)', fontWeight: 600 }}>Status</th>
                  <th style={{ padding: '8px 0', textAlign: 'right', color: 'var(--text-muted)', fontWeight: 600 }}>Entrega</th>
                  <th style={{ padding: '8px 0', textAlign: 'right', color: 'var(--text-muted)', fontWeight: 600 }}>Enviados</th>
                </tr>
              </thead>
              <tbody>
                {campaigns.map(c => (
                  <tr key={c.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.03)' }}>
                    <td style={{ padding: '10px 0', fontWeight: 500, maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.name || '—'}</td>
                    <td style={{ padding: '10px 0', textAlign: 'center' }}>
                      <span style={{ fontSize: '0.65rem', fontWeight: 700, padding: '2px 8px', borderRadius: 99, background: `${statusColor[c.status] || '#6b7280'}22`, color: statusColor[c.status] || '#6b7280' }}>
                        {c.status.toUpperCase()}
                      </span>
                    </td>
                    <td style={{ padding: '10px 0', textAlign: 'right' }}>
                      <span style={{ color: c.stats.delivery_rate >= 80 ? '#22c55e' : c.stats.delivery_rate >= 50 ? '#f59e0b' : '#ef4444', fontWeight: 700 }}>
                        {c.stats.total > 0 ? `${c.stats.delivery_rate}%` : '—'}
                      </span>
                    </td>
                    <td style={{ padding: '10px 0', textAlign: 'right', color: 'var(--text-secondary)' }}>
                      {c.stats.sent} / {c.stats.total}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* TOP AGENTS */}
        <div className="card-panel" style={{ flex: 1, minWidth: 220, padding: '20px' }}>
          <h3 className="font-bold mb-4 flex items-center gap-2">
            <Award size={16} className="text-primary" /> Top Atendentes
          </h3>
          {top_agents.length === 0 ? (
            <p className="text-sm text-muted text-center py-4">Sem dados.</p>
          ) : (
            <div className="flex-col gap-3">
              {top_agents.map((agent, idx) => {
                const max = top_agents[0]?.messages_sent || 1;
                const pct = Math.round((agent.messages_sent / max) * 100);
                return (
                  <div key={agent.id}>
                    <div className="flex justify-between items-center mb-1">
                      <div className="flex items-center gap-2">
                        <div style={{ width: 22, height: 22, borderRadius: '50%', background: 'var(--primary-dim)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.6rem', fontWeight: 800, color: 'var(--primary)' }}>
                          {idx + 1}
                        </div>
                        <span className="text-sm font-semibold" style={{ maxWidth: 110, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{agent.name}</span>
                      </div>
                      <span className="text-xs text-muted">{agent.messages_sent.toLocaleString('pt-BR')}</span>
                    </div>
                    <div className="progress-bar" style={{ height: 4 }}>
                      <div className="progress-fill" style={{ width: `${pct}%`, background: idx === 0 ? 'var(--primary)' : 'rgba(255,255,255,0.15)' }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
