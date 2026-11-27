// src/pages/SalaoBeleza/ModalUpgradeModulo.jsx
import React, { useState } from 'react';
import { toast } from 'react-toastify';
import { solicitarUpgradeModuloSalao } from '../../services/salaoBelezaService';

export default function ModalUpgradeModulo({
  isOpen,
  onClose,
  modulo,
  salao,
  configSalao,
  usuario,
  onSucesso,
}) {
  const [observacao, setObservacao] = useState('');
  const [enviando, setEnviando] = useState(false);

  if (!isOpen || !modulo) return null;

  const nomeSalao = configSalao?.nomeSalao || salao?.nome || 'Meu Salão';
  const nomeUsuario = usuario?.name || usuario?.nome || 'Responsável';
  const telefoneContato = configSalao?.telefone || usuario?.whatsapp || usuario?.telefone || '';

  const handleConfirmar = async (e) => {
    e.preventDefault();
    setEnviando(true);
    try {
      await solicitarUpgradeModuloSalao(salao?.id, {
        salaoNome: nomeSalao,
        moduloId: modulo.ramoId || modulo.id,
        moduloNome: modulo.tag || modulo.titulo,
        moduloIcone: modulo.icone || '✨',
        solicitante: nomeUsuario,
        email: usuario?.email || '',
        telefone: telefoneContato,
        observacao: observacao.trim(),
      });

      toast.success(
        `🚀 Solicitação de Upgrade para "${modulo.tag || modulo.titulo}" enviada com sucesso! O Administrador gerará sua fatura da diferença.`
      );
      if (onSucesso) onSucesso();
      onClose();
    } catch (err) {
      console.error('Erro ao solicitar upgrade:', err);
      toast.error('Erro ao registrar solicitação de upgrade. Tente novamente.');
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0, 0, 0, 0.82)',
        backdropFilter: 'blur(8px)',
        zIndex: 999999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
        animation: 'fadeIn 0.2s ease-out',
        boxSizing: 'border-box',
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !enviando) onClose();
      }}
    >
      <div
        style={{
          background: '#0d131f',
          border: `1px solid ${modulo.borda || 'rgba(236, 72, 153, 0.4)'}`,
          borderRadius: '18px',
          maxWidth: '540px',
          width: '100%',
          boxShadow: `0 24px 60px rgba(0, 0, 0, 0.7), 0 0 35px ${modulo.cor || '#ec4899'}25`,
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          maxHeight: '92vh',
        }}
      >
        {/* Cabeçalho do Modal */}
        <div
          style={{
            background: `linear-gradient(135deg, rgba(15, 23, 42, 0.95), ${modulo.cor || '#ec4899'}22)`,
            borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
            padding: '18px 22px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
              style={{
                width: '46px',
                height: '46px',
                borderRadius: '12px',
                background: 'rgba(15, 23, 42, 0.85)',
                border: `1px solid ${modulo.borda || 'rgba(236, 72, 153, 0.5)'}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '26px',
                boxShadow: `0 4px 14px ${modulo.cor || '#ec4899'}33`,
                flexShrink: 0,
              }}
            >
              {modulo.icone || '🚀'}
            </div>
            <div>
              <span
                style={{
                  fontSize: '10px',
                  fontWeight: 800,
                  textTransform: 'uppercase',
                  letterSpacing: '0.6px',
                  color: modulo.cor || '#ec4899',
                  display: 'block',
                }}
              >
                AQUISIÇÃO & UPGRADE DO SISTEMA
              </span>
              <h3 style={{ margin: '2px 0 0 0', fontSize: '16px', fontWeight: 800, color: '#f8fafc' }}>
                {modulo.tag || modulo.titulo}
              </h3>
            </div>
          </div>

          <button
            type="button"
            disabled={enviando}
            onClick={onClose}
            style={{
              background: 'transparent',
              border: 'none',
              color: '#94a3b8',
              fontSize: '22px',
              cursor: enviando ? 'not-allowed' : 'pointer',
              padding: '4px',
              lineHeight: 1,
            }}
            title="Fechar"
          >
            ✕
          </button>
        </div>

        {/* Corpo do Modal com Scroll Interno se necessário */}
        <form onSubmit={handleConfirmar} style={{ padding: '20px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {/* Card Resumo do Módulo */}
          <div
            style={{
              background: 'rgba(255, 255, 255, 0.03)',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              borderRadius: '12px',
              padding: '14px 16px',
            }}
          >
            <strong style={{ fontSize: '13.5px', color: '#ffffff', display: 'block', marginBottom: '4px' }}>
              {modulo.titulo}
            </strong>
            <p style={{ margin: '0 0 10px 0', fontSize: '12px', color: '#cbd5e1', lineHeight: '1.45' }}>
              {modulo.subtitulo}
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
              {modulo.beneficios?.slice(0, 3).map((b, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11.5px', color: '#e2e8f0' }}>
                  <span style={{ color: modulo.cor || '#10b981', fontWeight: 900 }}>✓</span>
                  <span>{b}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Dados de Identificação */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
              gap: '10px',
              background: 'rgba(15, 23, 42, 0.6)',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              borderRadius: '10px',
              padding: '10px 14px',
              fontSize: '11.5px',
            }}
          >
            <div>
              <span style={{ color: '#94a3b8', display: 'block', fontSize: '10.5px' }}>ESTABELECIMENTO:</span>
              <strong style={{ color: '#f8fafc' }}>{nomeSalao}</strong>
            </div>
            <div>
              <span style={{ color: '#94a3b8', display: 'block', fontSize: '10.5px' }}>SOLICITANTE:</span>
              <strong style={{ color: '#f472b6' }}>{nomeUsuario}</strong>
            </div>
          </div>

          {/* Como Funciona a Liberação & Cobrança da Diferença */}
          <div
            style={{
              background: 'rgba(56, 189, 248, 0.08)',
              border: '1px solid rgba(56, 189, 248, 0.25)',
              borderRadius: '10px',
              padding: '12px 14px',
              fontSize: '11.5px',
              color: '#cbd5e1',
              lineHeight: '1.5',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#38bdf8', fontWeight: 800, marginBottom: '4px' }}>
              <span>💡</span>
              <span>Como Funciona o Pagamento & Liberação:</span>
            </div>
            <ul style={{ margin: '0', paddingLeft: '18px' }}>
              <li>Sua solicitação é encaminhada como um <strong>Chamado Prioritário</strong> para a administração JSA.</li>
              <li>O <strong>Administrador definirá o valor da diferença</strong> de aquisição proporcional e gerará a fatura <strong>Fatura SYS_JSA</strong>.</li>
              <li>A fatura aparecerá no seu painel em <strong>Gestão Financeira</strong> para pagamento via PIX.</li>
              <li>Após a confirmação do pagamento, os procedimentos e recursos deste ramo serão <strong>liberados automaticamente</strong>!</li>
            </ul>
          </div>

          {/* Campo de Observação / Necessidades */}
          <div>
            <label
              style={{
                display: 'block',
                fontSize: '11.5px',
                fontWeight: 700,
                color: '#94a3b8',
                marginBottom: '6px',
                textTransform: 'uppercase',
              }}
            >
              Observações ou pedidos específicos (opcional):
            </label>
            <textarea
              rows={3}
              value={observacao}
              onChange={(e) => setObservacao(e.target.value)}
              placeholder="Ex: Gostaria de cadastrar 2 novos atendentes para este segmento..."
              style={{
                width: '100%',
                boxSizing: 'border-box',
                background: '#090d16',
                border: '1px solid rgba(255, 255, 255, 0.15)',
                borderRadius: '8px',
                padding: '8px 12px',
                color: '#f8fafc',
                fontSize: '12px',
                lineHeight: '1.45',
                resize: 'none',
                outline: 'none',
              }}
            />
          </div>

          {/* Botões de Ação */}
          <div style={{ display: 'flex', gap: '10px', marginTop: '6px' }}>
            <button
              type="button"
              disabled={enviando}
              onClick={onClose}
              style={{
                flex: 1,
                background: 'rgba(255, 255, 255, 0.06)',
                border: '1px solid rgba(255, 255, 255, 0.12)',
                color: '#94a3b8',
                padding: '11px',
                borderRadius: '10px',
                fontSize: '12px',
                fontWeight: 700,
                cursor: enviando ? 'not-allowed' : 'pointer',
              }}
            >
              Voltar
            </button>

            <button
              type="submit"
              disabled={enviando}
              style={{
                flex: 2,
                background: `linear-gradient(135deg, ${modulo.cor || '#ec4899'}, #8b5cf6)`,
                border: 'none',
                color: '#ffffff',
                padding: '11px',
                borderRadius: '10px',
                fontSize: '12.5px',
                fontWeight: 800,
                cursor: enviando ? 'not-allowed' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                boxShadow: `0 4px 16px ${modulo.cor || '#ec4899'}44`,
                opacity: enviando ? 0.75 : 1,
              }}
            >
              <span>🚀</span>
              <span>{enviando ? 'Enviando Solicitação...' : 'Confirmar Solicitação de Upgrade'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
