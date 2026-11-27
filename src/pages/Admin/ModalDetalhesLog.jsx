// src/pages/Admin/ModalDetalhesLog.jsx
import React from 'react';
import ModalPortal from '../../components/Visual Geral do Sistema/ModalPortal.jsx';
import { toast } from 'react-toastify';

export default function ModalDetalhesLog({ isOpen, onClose, log }) {
  if (!isOpen || !log) return null;

  const dataHora = log.formattedDate || (log.ts ? new Date(log.ts).toLocaleString('pt-BR') : '-');
  const usuarioNome = log.userName || 'Usuário do Sistema';
  const usuarioEmail = log.userEmail || 'sem_email@sistema.com';
  const usuarioLogin = log.userLogin || 'usuario';
  const filial = log.filial || 'Filial 1';
  const modulo = log.modulo || log.type || 'Sistema';
  const tela = log.tela || log.screen || 'Geral';
  const acao = log.acao || 'Ação';
  const titulo = log.title || 'Evento do Sistema';
  const descricao = log.descricao || log.title || 'Ação realizada no sistema.';
  const ip = log.ip || 'Não registrado';
  const dispositivo = log.dispositivo || 'Navegador Web';

  let detailsContent = null;
  if (log.details) {
    if (typeof log.details === 'object') {
      detailsContent = JSON.stringify(log.details, null, 2);
    } else {
      try {
        const parsed = JSON.parse(log.details);
        detailsContent = JSON.stringify(parsed, null, 2);
      } catch {
        detailsContent = String(log.details);
      }
    }
  }

  const handleCopiar = () => {
    const texto = `[LOG #${log.id}] ${dataHora}
Módulo: ${modulo} | Tela: ${tela}
Ação: ${acao} | Filial: ${filial}
Usuário: ${usuarioNome} (@${usuarioLogin} / ${usuarioEmail})
Título: ${titulo}
Descrição: ${descricao}
IP: ${ip} | Dispositivo: ${dispositivo}
Detalhes: ${detailsContent || 'Sem dados adicionais'}`;

    navigator.clipboard.writeText(texto);
    toast.success('Detalhes do log copiados para a área de transferência!');
  };

  return (
    <ModalPortal>
      <div className="log-modal-backdrop" onClick={onClose}>
        <div className="log-modal-content" onClick={(e) => e.stopPropagation()}>
          {/* Cabeçalho */}
          <div className="log-modal-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <span style={{ fontSize: '24px' }}>📋</span>
              <div>
                <h3 className="log-modal-title">Detalhes do Evento de Auditoria</h3>
                <span className="log-modal-subtitle">ID do Registro: #{log.id} • {dataHora}</span>
              </div>
            </div>
            <button type="button" className="log-modal-close-btn" onClick={onClose} title="Fechar">
              ✕
            </button>
          </div>

          {/* Corpo do Modal */}
          <div className="log-modal-body">
            {/* Linha de Badges Rápidos */}
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '18px' }}>
              <span className="log-badge-modulo">🏢 {filial}</span>
              <span className="log-badge-modulo" style={{ background: '#1e293b', color: '#38bdf8' }}>
                🌐 {modulo}
              </span>
              <span className="log-badge-modulo" style={{ background: '#1e293b', color: '#a855f7' }}>
                🖥️ {tela}
              </span>
              <span className="log-badge-acao">⚡ {acao}</span>
            </div>

            {/* Seção do Usuário */}
            <div className="log-modal-section">
              <h4 className="log-modal-section-title">👤 Colaborador Responsável</h4>
              <div className="log-modal-user-box">
                <div className="log-modal-user-avatar">
                  {usuarioNome.charAt(0).toUpperCase()}
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: '15px', fontWeight: 'bold', color: '#f8fafc' }}>
                    {usuarioNome}
                  </div>
                  <div style={{ fontSize: '12px', color: '#94a3b8', display: 'flex', gap: '12px', flexWrap: 'wrap', marginTop: '2px' }}>
                    <span><strong>Login:</strong> @{usuarioLogin}</span>
                    <span><strong>E-mail:</strong> {usuarioEmail}</span>
                    <span><strong>Filial:</strong> {filial}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* O que foi feito / Descrição */}
            <div className="log-modal-section">
              <h4 className="log-modal-section-title">📝 O que foi Feito / Alterado</h4>
              <div className="log-modal-desc-box">
                <div style={{ fontSize: '14px', fontWeight: 600, color: '#38bdf8', marginBottom: '6px' }}>
                  {titulo}
                </div>
                <div style={{ fontSize: '13px', color: '#e2e8f0', lineHeight: '1.5' }}>
                  {descricao}
                </div>
              </div>
            </div>

            {/* Detalhes / Payload Técnico */}
            {detailsContent && (
              <div className="log-modal-section">
                <h4 className="log-modal-section-title">⚙️ Parâmetros & Dados Alterados</h4>
                <pre className="log-modal-code-box">
                  <code>{detailsContent}</code>
                </pre>
              </div>
            )}

            {/* Metadados Técnicos */}
            <div className="log-modal-section">
              <h4 className="log-modal-section-title">🔒 Metadados de Segurança</h4>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '10px' }}>
                <div className="log-modal-meta-box">
                  <span style={{ color: '#64748b', fontSize: '11px', textTransform: 'uppercase' }}>Endereço IP</span>
                  <span style={{ color: '#cbd5e1', fontSize: '13px', fontWeight: 600 }}>{ip}</span>
                </div>
                <div className="log-modal-meta-box">
                  <span style={{ color: '#64748b', fontSize: '11px', textTransform: 'uppercase' }}>Navegador / Dispositivo</span>
                  <span style={{ color: '#cbd5e1', fontSize: '12px', wordBreak: 'break-all' }}>{dispositivo}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Rodapé */}
          <div className="log-modal-footer">
            <button type="button" className="log-modal-btn-copy" onClick={handleCopiar}>
              📋 Copiar Detalhes
            </button>
            <button type="button" className="log-modal-btn-close" onClick={onClose}>
              Fechar
            </button>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}
