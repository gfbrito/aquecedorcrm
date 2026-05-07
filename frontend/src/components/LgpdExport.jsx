import { useState, useEffect, useRef } from 'react';
import { Shield, Download, Clock, CheckCircle, AlertCircle, Loader } from 'lucide-react';
import api from '../services/api';

export default function LgpdExport() {
  const [jobId, setJobId] = useState(null);
  const [status, setStatus] = useState(null); // null | 'pending' | 'processing' | 'completed' | 'failed'
  const [downloadUrl, setDownloadUrl] = useState(null);
  const [requesting, setRequesting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const pollRef = useRef(null);

  // Clean up on unmount
  useEffect(() => () => clearInterval(pollRef.current), []);

  const requestExport = async () => {
    setRequesting(true);
    setErrorMsg('');
    setDownloadUrl(null);
    try {
      const res = await api.post('/lgpd/export');
      const id = res.data.data.id;
      setJobId(id);
      setStatus('pending');
      startPolling(id);
    } catch (err) {
      setErrorMsg('Erro ao solicitar exportação. Tente novamente.');
    } finally {
      setRequesting(false);
    }
  };

  const startPolling = (id) => {
    clearInterval(pollRef.current);
    pollRef.current = setInterval(async () => {
      try {
        const res = await api.get(`/lgpd/export/${id}`);
        const job = res.data.data;
        setStatus(job.status);
        if (job.status === 'completed') {
          setDownloadUrl(`/lgpd/export/${id}/download`);
          clearInterval(pollRef.current);
        } else if (job.status === 'failed') {
          setErrorMsg(job.error_message || 'Falha na exportação.');
          clearInterval(pollRef.current);
        }
      } catch {
        clearInterval(pollRef.current);
      }
    }, 3000);
  };

  const handleDownload = () => {
    if (!downloadUrl) return;
    const link = document.createElement('a');
    link.href = api.defaults.baseURL + downloadUrl;
    link.download = `lgpd_export_${jobId}.zip`;
    // Use the token in the header instead
    api.get(downloadUrl, { responseType: 'blob' }).then(res => {
      const url = URL.createObjectURL(new Blob([res.data], { type: 'application/zip' }));
      link.href = url;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    });
  };

  const statusConfig = {
    pending:    { icon: <Clock size={16} />,         color: '#f59e0b', label: 'Na fila...' },
    processing: { icon: <Loader size={16} className="spin" />, color: 'var(--primary)', label: 'Gerando arquivo...' },
    completed:  { icon: <CheckCircle size={16} />,   color: '#22c55e', label: 'Pronto para download!' },
    failed:     { icon: <AlertCircle size={16} />,   color: '#ef4444', label: 'Falhou' },
  };

  const currentStatus = status ? statusConfig[status] : null;

  return (
    <div className="panel-card">
      <div className="flex items-center gap-3 mb-4">
        <div style={{ width: 36, height: 36, borderRadius: 'var(--radius-sm)', background: 'rgba(239,68,68,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#ef4444' }}>
          <Shield size={20} />
        </div>
        <div>
          <h3 style={{ fontWeight: 700, fontSize: '1rem' }}>Privacidade & LGPD</h3>
          <p className="text-xs text-muted">Exporte todos os dados do seu tenant em formato ZIP</p>
        </div>
      </div>

      <p className="text-sm" style={{ color: 'var(--text-secondary)', lineHeight: 1.6, marginBottom: 16 }}>
        Em conformidade com a <strong>LGPD (Lei 13.709/2018)</strong>, você pode solicitar uma exportação completa de todos os dados armazenados nesta conta: conversas, mensagens, usuários e campanhas.
      </p>

      {currentStatus && (
        <div className="flex items-center gap-2 mb-4 px-4 py-3" style={{ background: 'var(--bg-elevated)', borderRadius: 8, border: `1px solid ${currentStatus.color}33` }}>
          <span style={{ color: currentStatus.color }}>{currentStatus.icon}</span>
          <span style={{ fontSize: '0.875rem', color: currentStatus.color, fontWeight: 600 }}>{currentStatus.label}</span>
          {status === 'processing' && <span className="text-xs text-muted ml-2">Isso pode levar alguns segundos...</span>}
        </div>
      )}

      {errorMsg && (
        <p className="text-xs mb-4" style={{ color: '#ef4444' }}>{errorMsg}</p>
      )}

      <div className="flex gap-3">
        <button
          onClick={requestExport}
          disabled={requesting || status === 'pending' || status === 'processing'}
          className="btn-primary"
          style={{ flex: 1, padding: '12px', fontSize: '0.875rem' }}
        >
          {requesting ? <Loader size={16} className="spin" /> : <Shield size={16} />}
          {requesting ? 'Solicitando...' : 'Solicitar Exportação'}
        </button>

        {status === 'completed' && (
          <button
            onClick={handleDownload}
            className="btn-primary"
            style={{ flex: 1, padding: '12px', fontSize: '0.875rem', background: 'linear-gradient(135deg, #22c55e, #16a34a)' }}
          >
            <Download size={16} />
            Baixar ZIP
          </button>
        )}
      </div>

      <p className="text-xs text-muted mt-3">
        O arquivo gerado expira em <strong>1 hora</strong> após a geração.
      </p>
    </div>
  );
}
