// src/pages/Uniformes/ModalAlertaEstoqueBaixo.jsx
import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import ModalPortal from '../../components/Visual Geral do Sistema/ModalPortal.jsx';
import '../../components/Visual Geral do Sistema/TelaEmManutencaoView.css';
import '../../components/Visual Geral do Sistema/modal.css';

export default function ModalAlertaEstoqueBaixo({
  isOpen,
  onClose,
  departamentosCriticos = [],
  nomeUsuario = 'Usuário',
  onAbrirEntrada,
}) {
  const navigate = useNavigate();

  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === 'Escape' && isOpen) {
        onClose?.();
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <ModalPortal>
      <div
        className="modal-overlay"
        onClick={onClose}
        role="dialog"
        aria-modal="true"
        style={{
          zIndex: 999999,
          background: 'rgba(0, 0, 0, 0.85)',
          backdropFilter: 'blur(10px)',
          WebkitBackdropFilter: 'blur(10px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '20px',
        }}
      >
        <div
          className="maintenance-screen-card"
          onClick={(e) => e.stopPropagation()}
          style={{
            maxWidth: '720px',
            width: '100%',
            border: '1.5px solid rgba(245, 158, 11, 0.55)',
            boxShadow: '0 25px 60px rgba(0, 0, 0, 0.85), 0 0 35px rgba(245, 158, 11, 0.25)',
            background: 'linear-gradient(145deg, rgba(26, 32, 44, 0.98) 0%, rgba(15, 23, 42, 0.99) 100%)',
            borderRadius: '20px',
            padding: '32px 28px',
            textAlign: 'center',
            position: 'relative',
            maxHeight: '90vh',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          {/* Barra Luminosa Superior em Gradiente Âmbar / Vermelho */}
          <div
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              height: '4px',
              background: 'linear-gradient(90deg, #f59e0b, #fbbf24, #ef4444)',
              borderRadius: '20px 20px 0 0',
            }}
          />

          {/* Botão Fechar no Canto Superior */}
          <button
            type="button"
            onClick={onClose}
            style={{
              position: 'absolute',
              top: '16px',
              right: '18px',
              background: 'transparent',
              border: 'none',
              color: '#94a3b8',
              fontSize: '22px',
              cursor: 'pointer',
              padding: '4px 8px',
              borderRadius: '6px',
              transition: 'color 0.2s ease',
            }}
            title="Fechar Alerta"
            onMouseEnter={(e) => (e.currentTarget.style.color = '#ef4444')}
            onMouseLeave={(e) => (e.currentTarget.style.color = '#94a3b8')}
          >
            ✕
          </button>

          {/* Cabeçalho com Ícone e Pulso Luminoso */}
          <div style={{ flexShrink: 0 }}>
            <div className="maintenance-icon-wrapper" style={{ margin: '0 auto 12px auto' }}>
              <div
                className="maintenance-pulse-ring"
                style={{
                  borderColor: '#f59e0b',
                  background: 'rgba(245, 158, 11, 0.2)',
                }}
              />
              <span
                className="maintenance-icon"
                style={{
                  fontSize: '38px',
                  filter: 'drop-shadow(0 4px 12px rgba(245, 158, 11, 0.5))',
                }}
              >
                ⚠️
              </span>
            </div>

            {/* Badge Superior */}
            <div
              className="maintenance-status-chip"
              style={{
                borderColor: 'rgba(245, 158, 11, 0.45)',
                background: 'rgba(245, 158, 11, 0.15)',
                color: '#fbbf24',
                margin: '0 auto 10px auto',
              }}
            >
              <span className="maintenance-chip-dot" style={{ background: '#f59e0b' }} />
              <span>Alerta de Estoque Baixo (Limite: ≤ 10 unidades)</span>
            </div>

            {/* Título Principal */}
            <h1
              className="maintenance-screen-title"
              style={{
                fontSize: '22px',
                fontWeight: 800,
                margin: '0 0 8px 0',
                background: 'linear-gradient(135deg, #ffffff 0%, #fde68a 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
              }}
            >
              Atenção: Departamentos com Estoque Baixo!
            </h1>

            {/* Subtítulo com Nome do Usuário */}
            <p
              className="maintenance-screen-subtitle"
              style={{
                fontSize: '13px',
                color: '#cbd5e1',
                lineHeight: '1.4',
                margin: '0 0 16px 0',
              }}
            >
              Olá, <strong style={{ color: '#38bdf8' }}>{nomeUsuario}</strong>! Identificamos departamentos com estoque
              igual ou inferior a <strong style={{ color: '#f59e0b' }}>10 unidades</strong>. Abaixo está a relação
              detalhada dos setores e os tamanhos específicos com o valor do estoque atual:
            </p>
          </div>

          {/* Lista Rolável de Departamentos Críticos e Tamanhos */}
          <div
            className="maintenance-info-box"
            style={{
              textAlign: 'left',
              flex: '1 1 auto',
              overflowY: 'auto',
              marginBottom: '18px',
              paddingRight: '6px',
            }}
          >
            <div
              style={{
                fontSize: '11.5px',
                fontWeight: 800,
                color: '#94a3b8',
                textTransform: 'uppercase',
                marginBottom: '10px',
                letterSpacing: '0.5px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <span>Departamentos Afetados ({departamentosCriticos.length}):</span>
              <span style={{ color: '#fbbf24' }}>Limite de Alerta: ≤ 10 un</span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {departamentosCriticos.map((dep, idx) => {
                const totalGeral = Number(dep.totalGeral) || 0;
                const totalNovos = Number(dep.totalNovos) || 0;
                const totalUsados = Number(dep.totalUsados) || 0;
                const tamanhosMap = dep.tamanhos || {};
                const tamanhosEntries = Object.entries(tamanhosMap);

                return (
                  <div
                    key={idx}
                    style={{
                      background: 'rgba(15, 23, 42, 0.85)',
                      border: '1.5px solid rgba(245, 158, 11, 0.45)',
                      borderRadius: '12px',
                      padding: '12px 16px',
                      boxShadow: '0 4px 16px rgba(0, 0, 0, 0.35)',
                    }}
                  >
                    {/* Linha Principal do Departamento */}
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        borderBottom: '1px solid #1e293b',
                        paddingBottom: '8px',
                        marginBottom: '10px',
                        flexWrap: 'wrap',
                        gap: '8px',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <span style={{ fontSize: '22px' }}>👕</span>
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <strong style={{ color: '#f8fafc', fontSize: '14.5px' }}>{dep.departamento}</strong>
                            <span
                              style={{
                                fontSize: '11px',
                                background: totalGeral <= 5 ? 'rgba(239, 68, 68, 0.25)' : 'rgba(245, 158, 11, 0.2)',
                                color: totalGeral <= 5 ? '#f87171' : '#fbbf24',
                                border: `1px solid ${totalGeral <= 5 ? 'rgba(239, 68, 68, 0.5)' : 'rgba(245, 158, 11, 0.5)'}`,
                                padding: '2px 8px',
                                borderRadius: '10px',
                                fontWeight: 800,
                              }}
                            >
                              {totalGeral <= 5 ? '🔴 Crítico' : '⚠️ Baixo'}
                            </span>
                          </div>
                          <div style={{ fontSize: '11.5px', color: '#94a3b8', marginTop: '2px' }}>
                            Total Geral: <strong>{totalGeral} un</strong> ({totalNovos} Novos • {totalUsados} Usados)
                          </div>
                        </div>
                      </div>

                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: '10px', color: '#94a3b8', textTransform: 'uppercase', fontWeight: 700 }}>
                          Estoque Atual
                        </div>
                        <span
                          style={{
                            background: totalGeral <= 5 ? 'rgba(239, 68, 68, 0.25)' : 'rgba(245, 158, 11, 0.25)',
                            color: totalGeral <= 5 ? '#f87171' : '#fbbf24',
                            border: `1px solid ${totalGeral <= 5 ? '#ef4444' : '#f59e0b'}`,
                            padding: '4px 12px',
                            borderRadius: '8px',
                            fontWeight: 800,
                            fontSize: '13.5px',
                            display: 'inline-block',
                          }}
                        >
                          {totalGeral} {totalGeral === 1 ? 'unidade' : 'unidades'}
                        </span>
                      </div>
                    </div>

                    {/* Relação dos Tamanhos Específicos e Valor do Estoque Atual */}
                    <div>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          marginBottom: '8px',
                        }}
                      >
                        <span
                          style={{
                            fontSize: '11.5px',
                            fontWeight: 700,
                            color: '#38bdf8',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '5px',
                          }}
                        >
                          <span>📏</span> Tamanhos em Específico e Estoque Atual:
                        </span>
                        <span style={{ fontSize: '11px', color: '#64748b' }}>
                          {tamanhosEntries.length} tamanho(s) registrado(s)
                        </span>
                      </div>

                      <div
                        style={{
                          display: 'grid',
                          gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))',
                          gap: '8px',
                        }}
                      >
                        {tamanhosEntries.length === 0 ? (
                          <span
                            style={{
                              fontSize: '11.5px',
                              color: '#94a3b8',
                              fontStyle: 'italic',
                              gridColumn: '1 / -1',
                            }}
                          >
                            Nenhum tamanho com peças em estoque atualmente (Total: 0 un).
                          </span>
                        ) : (
                          tamanhosEntries.map(([tam, dados]) => {
                            const qtdTam = Number(dados?.total ?? dados) || 0;
                            const novosTam = Number(dados?.novos) || 0;
                            const usadosTam = Number(dados?.usados) || 0;
                            const esgotado = qtdTam === 0;
                            const critico = qtdTam <= 2;
                            const baixo = qtdTam <= 5;

                            return (
                              <div
                                key={tam}
                                style={{
                                  background: esgotado
                                    ? 'rgba(239, 68, 68, 0.12)'
                                    : critico
                                    ? 'rgba(239, 68, 68, 0.08)'
                                    : baixo
                                    ? 'rgba(245, 158, 11, 0.08)'
                                    : 'rgba(30, 41, 59, 0.5)',
                                  border: `1px solid ${
                                    esgotado
                                      ? '#ef4444'
                                      : critico
                                      ? 'rgba(239, 68, 68, 0.5)'
                                      : baixo
                                      ? 'rgba(245, 158, 11, 0.4)'
                                      : '#334155'
                                  }`,
                                  borderRadius: '8px',
                                  padding: '6px 10px',
                                  display: 'flex',
                                  flexDirection: 'column',
                                  gap: '2px',
                                }}
                              >
                                <div
                                  style={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                  }}
                                >
                                  <strong style={{ fontSize: '12px', color: '#f8fafc' }}>
                                    {tam.startsWith('Boné') ? '🧢 Boné' : `Tam. ${tam}`}
                                  </strong>
                                  <span
                                    style={{
                                      fontSize: '11.5px',
                                      fontWeight: 800,
                                      color: esgotado
                                        ? '#f87171'
                                        : critico
                                        ? '#f87171'
                                        : baixo
                                        ? '#fbbf24'
                                        : '#34d399',
                                    }}
                                  >
                                    {qtdTam} un
                                  </span>
                                </div>
                                <div style={{ fontSize: '10.5px', color: '#94a3b8' }}>
                                  {novosTam} novos • {usadosTam} usados
                                </div>
                                <div style={{ marginTop: '2px' }}>
                                  <span
                                    style={{
                                      fontSize: '9.5px',
                                      fontWeight: 800,
                                      padding: '1px 5px',
                                      borderRadius: '4px',
                                      display: 'inline-block',
                                      background: esgotado
                                        ? 'rgba(239, 68, 68, 0.25)'
                                        : critico
                                        ? 'rgba(239, 68, 68, 0.2)'
                                        : baixo
                                        ? 'rgba(245, 158, 11, 0.2)'
                                        : 'rgba(16, 185, 129, 0.2)',
                                      color: esgotado
                                        ? '#f87171'
                                        : critico
                                        ? '#fca5a5'
                                        : baixo
                                        ? '#fbbf24'
                                        : '#34d399',
                                    }}
                                  >
                                    {esgotado
                                      ? '🚫 Esgotado'
                                      : critico
                                      ? '⚠️ Crítico'
                                      : baixo
                                      ? '🟡 Baixo'
                                      : '🟢 Normal'}
                                  </span>
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div
              style={{
                marginTop: '14px',
                paddingTop: '12px',
                borderTop: '1px solid #1e293b',
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                fontSize: '12px',
                color: '#34d399',
              }}
            >
              <span style={{ fontSize: '18px' }}>📲</span>
              <span>
                O <strong>Bot do WhatsApp</strong> enviou uma notificação para o seu celular informando a baixa do
                estoque. Novos avisos serão enviados a cada nova redução para menos de 10 unidades.
              </span>
            </div>
          </div>

          {/* Botões de Ação */}
          <div
            className="maintenance-screen-actions"
            style={{
              display: 'flex',
              gap: '12px',
              justifyContent: 'center',
              flexWrap: 'wrap',
              flexShrink: 0,
            }}
          >
            {onAbrirEntrada && (
              <button
                type="button"
                className="btn-maintenance-check"
                onClick={() => {
                  onClose?.();
                  onAbrirEntrada?.();
                }}
                style={{
                  background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                  borderColor: '#38bdf8',
                  color: '#ffffff',
                  boxShadow: '0 4px 14px rgba(2, 132, 199, 0.4)',
                }}
              >
                📥 Inserir Entrada / Repor Estoque
              </button>
            )}

            <button
              type="button"
              className="btn-maintenance-back"
              onClick={() => {
                onClose?.();
                navigate('/whatsapp');
              }}
              style={{
                background: '#1e293b',
                color: '#cbd5e1',
                border: '1px solid #334155',
              }}
            >
              💬 Ver na Central WhatsApp
            </button>

            <button
              type="button"
              className="btn-maintenance-back"
              onClick={onClose}
              style={{
                background: '#0f172a',
                color: '#94a3b8',
                border: '1px solid #334155',
              }}
            >
              ✕ Entendido / Fechar Alerta
            </button>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}
