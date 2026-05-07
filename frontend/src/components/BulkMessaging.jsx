import { useState, useEffect } from 'react';
import { Send, UploadCloud, List, Clock, Pause, Play, Calendar, Timer, FileDown } from 'lucide-react';
import api from '../services/api';


export default function BulkMessaging() {
  const [numbers, setNumbers] = useState([]);
  const [campaigns, setCampaigns] = useState([]);
  const [selectedNumber, setSelectedNumber] = useState('');
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const [phones, setPhones] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  // New Advanced States
  const [scheduleDays, setScheduleDays] = useState([0, 1, 2, 3, 4, 5, 6]);
  const [startHour, setStartHour] = useState('08:00');
  const [endHour, setEndHour] = useState('18:00');
  const [dailyLimit, setDailyLimit] = useState(0);

  const daysOfWeek = [
    { id: 0, label: 'Dom' },
    { id: 1, label: 'Seg' },
    { id: 2, label: 'Ter' },
    { id: 3, label: 'Qua' },
    { id: 4, label: 'Qui' },
    { id: 5, label: 'Sex' },
    { id: 6, label: 'Sab' },
  ];

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchCampaigns, 5000); 
    return () => clearInterval(interval);
  }, []);

  async function fetchData() {
    try {
      const [numsRes, campRes] = await Promise.all([
        api.get('/numbers'),
        api.get('/campaigns')
      ]);
      setNumbers(numsRes.data.data.filter(n => n.status === 'connected'));
      setCampaigns(campRes.data.data);
      if (numsRes.data.data.length > 0) setSelectedNumber(numsRes.data.data[0].id);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  async function fetchCampaigns() {
    try {
      const res = await api.get('/campaigns');
      setCampaigns(res.data.data);
    } catch (err) {
      console.error(err);
    }
  }

  const toggleDay = (dayId) => {
    setScheduleDays(prev => 
      prev.includes(dayId) ? prev.filter(d => d !== dayId) : [...prev, dayId]
    );
  };

  const handlePause = async (id) => {
    try {
      await api.post(`/campaigns/${id}/pause`);
      fetchCampaigns();
    } catch (err) {
      alert('Erro ao pausar');
    }
  };

  const handleResume = async (id) => {
    try {
      await api.post(`/campaigns/${id}/resume`);
      fetchCampaigns();
    } catch (err) {
      alert('Erro ao retomar');
    }
  };

  const downloadReport = async (id, name) => {
    try {
      const res = await api.get(`/campaigns/${id}/report`, { responseType: 'blob' });
      const url = URL.createObjectURL(new Blob([res.data], { type: 'text/csv' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `relatorio_${name || id}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      alert('Erro ao baixar relatório');
    }
  };


  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedNumber || !message || !phones) return alert('Preencha os campos obrigatórios');

    const phoneList = phones.split('\n').map(p => p.trim()).filter(p => p.length > 0);
    if (phoneList.length === 0) return alert('Nenhum número válido');

    setSending(true);
    try {
      await api.post('/campaigns', {
        name,
        number_id: selectedNumber,
        message_body: message,
        phones: phoneList,
        delay_min: 10,
        delay_max: 30,
        schedule_days: scheduleDays,
        schedule_hours: { start: startHour, end: endHour },
        daily_limit: parseInt(dailyLimit, 10)
      });
      setName('');
      setMessage('');
      setPhones('');
      fetchCampaigns();
      alert('Campanha configurada com sucesso!');
    } catch (err) {
      alert('Erro ao iniciar campanha');
    } finally {
      setSending(false);
    }
  };

  if (loading) return <div className="flex-col items-center justify-center flex-1">Carregando painel de disparos...</div>;

  return (
    <div className="flex-col flex-1" style={{ padding: '24px', overflowY: 'auto' }}>
      <div className="app-header mb-4" style={{ paddingLeft: 0 }}>
        <h2>Envio em Massa Profissional</h2>
      </div>

      <div className="flex gap-6">
        {/* Form Column */}
        <div style={{ flex: 1, backgroundColor: 'var(--bg-panel)', padding: '24px', borderRadius: '12px', height: 'fit-content' }}>
          <h3 className="font-semibold mb-6 flex items-center gap-2"><Send size={20} /> Configurar Disparo</h3>
          
          <form onSubmit={handleSubmit} className="flex-col gap-5">
            <div className="flex-col gap-1">
              <label className="text-xs text-muted uppercase font-bold">Aparelho e Mensagem</label>
              <select className="chat-input mb-2" value={selectedNumber} onChange={e => setSelectedNumber(e.target.value)}>
                {numbers.map(n => <option key={n.id} value={n.id}>{n.phone} ({n.status})</option>)}
              </select>
              <input type="text" className="chat-input mb-2" placeholder="Nome da Campanha" value={name} onChange={e => setName(e.target.value)} />
              <textarea className="chat-input px-3 py-2" rows={3} placeholder="Texto da mensagem..." value={message} onChange={e => setMessage(e.target.value)} />
            </div>

            <div className="flex-col gap-2">
              <label className="text-xs text-muted uppercase font-bold flex items-center gap-1"><Calendar size={12}/> Dias de Envio</label>
              <div className="flex gap-1">
                {daysOfWeek.map(day => (
                  <button 
                    key={day.id}
                    type="button"
                    onClick={() => toggleDay(day.id)}
                    style={{ flex: 1, padding: '6px 0', fontSize: '10px', borderRadius: '4px', border: '1px solid rgba(255,255,255,0.1)', cursor: 'pointer', backgroundColor: scheduleDays.includes(day.id) ? 'var(--primary)' : 'transparent', color: scheduleDays.includes(day.id) ? '#fff' : 'var(--text-muted)' }}
                  >
                    {day.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex gap-4">
              <div className="flex-col flex-1 gap-1">
                <label className="text-xs text-muted uppercase font-bold flex items-center gap-1"><Timer size={12}/> Início</label>
                <input type="time" className="chat-input px-2" value={startHour} onChange={e => setStartHour(e.target.value)} />
              </div>
              <div className="flex-col flex-1 gap-1">
                <label className="text-xs text-muted uppercase font-bold flex items-center gap-1"><Timer size={12}/> Fim</label>
                <input type="time" className="chat-input px-2" value={endHour} onChange={e => setEndHour(e.target.value)} />
              </div>
              <div className="flex-col flex-1 gap-1">
                <label className="text-xs text-muted uppercase font-bold">Limite/Dia</label>
                <input type="number" className="chat-input px-2" placeholder="0 = ∞" value={dailyLimit} onChange={e => setDailyLimit(e.target.value)} />
              </div>
            </div>

            <div className="flex-col gap-1">
              <label className="text-xs text-muted uppercase font-bold">Lista de Números</label>
              <textarea className="chat-input px-3 py-2 font-mono text-xs" rows={4} placeholder="5511999999999 (um por linha)" value={phones} onChange={e => setPhones(e.target.value)} />
            </div>

            <button type="submit" disabled={sending} className="btn-primary flex items-center justify-center gap-2 mt-2 py-3" style={{ width: '100%' }}>
              <UploadCloud size={20} />
              {sending ? 'Configurando...' : 'Agendar Envio'}
            </button>
          </form>
        </div>

        {/* List Column */}
        <div style={{ flex: 1.5 }}>
          <h3 className="font-semibold mb-6 flex items-center gap-2"><List size={20} /> Status das Campanhas</h3>
          
          <div className="flex-col gap-4">
            {campaigns.map(c => {
               const progress = c.stats ? Math.round(((c.stats.sent + c.stats.failed) / c.stats.total) * 100) : 0;
               return (
                <div key={c.id} className="card-panel" style={{ padding: '20px' }}>
                  <div className="flex justify-between items-start mb-4">
                    <div>
                      <h4 className="font-bold text-lg">{c.name || 'Sem nome'}</h4>
                      <div className="flex items-center gap-3 text-xs text-muted mt-1">
                        <span className={`badge ${c.status === 'completed' ? 'badge-progress' : c.status === 'paused' ? 'badge-new' : 'badge-new'}`} style={{ backgroundColor: c.status === 'paused' ? '#f59e0b' : undefined }}>
                          {c.status.toUpperCase()}
                        </span>
                        <span>{c.schedule_hours.start} - {c.schedule_hours.end}</span>
                        {c.daily_limit > 0 && <span className="text-primary font-bold">Limite: {c.daily_limit}/dia</span>}
                      </div>
                    </div>
                    
                    <div className="flex gap-2 items-center">
                      {c.status === 'processing' && (
                        <button onClick={() => handlePause(c.id)} className="icon-btn text-yellow-500" title="Pausar"><Pause size={20} /></button>
                      )}
                      {c.status === 'paused' && (
                        <button onClick={() => handleResume(c.id)} className="icon-btn text-green-500" title="Retomar"><Play size={20} /></button>
                      )}
                      <button
                        onClick={() => downloadReport(c.id, c.name)}
                        className="icon-btn"
                        title="Baixar relatório CSV"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        <FileDown size={18} />
                      </button>
                      <div className="text-right ml-2">
                        <span className="text-2xl font-bold">{progress}%</span>
                      </div>
                    </div>
                  </div>


                  <div className="progress-bar mb-4" style={{ height: '8px' }}>
                    <div className="progress-fill" style={{ width: `${progress}%` }} />
                  </div>

                  <div className="flex justify-between items-end border-t border-white border-opacity-5 pt-4">
                    <div className="flex gap-6">
                      <div className="flex-col">
                        <span className="text-[10px] text-muted uppercase font-bold">Enviados</span>
                        <span className="text-lg font-bold">{c.stats?.sent || 0}</span>
                      </div>
                      <div className="flex-col">
                        <span className="text-[10px] text-muted uppercase font-bold">Erros</span>
                        <span className="text-lg font-bold text-red-500">{c.stats?.failed || 0}</span>
                      </div>
                    </div>
                    <span className="text-xs text-muted">Total: {c.stats?.total || 0}</span>
                  </div>
                </div>
               );
            })}
            {campaigns.length === 0 && <p className="p-8 text-center text-muted card-panel">Nenhuma campanha registrada.</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
