// src/pages/Os/ModalSelecionarTermo.jsx
import React, { useState, useEffect, useMemo } from 'react';
import { toast } from 'react-toastify';
import { MODELOS_TERMOS, MODELO_PERSONALIZADO_PADRAO } from '../../data/termosCondicoes';
import ModalPortal from '../../components/Visual Geral do Sistema/ModalPortal.jsx';
import '../../components/Visual Geral do Sistema/modal.css';

export default function ModalSelecionarTermo({
  isOpen,
  onClose,
  termoSelecionadoId = 'conscientizacao',
  termoAtualTexto = '',
  textoBotaoConfirmar = '💾 Confirmar e Salvar OS',
  onConfirmar,
}) {
  const [idEscolhido, setIdEscolhido] = useState(termoSelecionadoId || 'conscientizacao');

  // Estado para termo personalizado
  const [modalPersonalizadoAberto, setModalPersonalizadoAberto] = useState(false);
  const [prazoPersonalizado, setPrazoPersonalizado] = useState(() => {
    return localStorage.getItem('os_termo_personalizado_prazo') || '30 Dias';
  });
  const [textoPersonalizado, setTextoPersonalizado] = useState(() => {
    return (termoAtualTexto && termoSelecionadoId === 'personalizado')
      ? termoAtualTexto
      : localStorage.getItem('os_termo_personalizado_texto') || MODELO_PERSONALIZADO_PADRAO.texto;
  });

  // Campos temporários para edição no modal personalizado
  const [tempPrazo, setTempPrazo] = useState(prazoPersonalizado);
  const [tempTexto, setTempTexto] = useState(textoPersonalizado);

  useEffect(() => {
    if (isOpen) {
      setIdEscolhido(termoSelecionadoId || 'conscientizacao');
      if (termoAtualTexto && termoSelecionadoId === 'personalizado') {
        setTextoPersonalizado(termoAtualTexto);
        setTempTexto(termoAtualTexto);
      }
    }
  }, [isOpen, termoSelecionadoId, termoAtualTexto]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen && !modalPersonalizadoAberto) {
        onClose?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, modalPersonalizadoAberto]);

  // Modelo dinâmico personalizado
  const modeloPersonalizado = useMemo(() => ({
    id: 'personalizado',
    titulo: 'Personalizado',
    subtitulo: prazoPersonalizado ? `Prazo: ${prazoPersonalizado} • Termos e garantias customizados` : 'Termos, garantias e prazos customizados pelo usuário',
    icone: '✍️',
    badge: prazoPersonalizado || 'Personalizado',
    badgeCor: '#a855f7',
    texto: textoPersonalizado,
    prazo: prazoPersonalizado,
  }), [prazoPersonalizado, textoPersonalizado]);

  // Todos os modelos (3 pré-definidos + 1 Personalizado)
  const todosModelos = useMemo(() => [
    ...MODELOS_TERMOS,
    modeloPersonalizado,
  ], [modeloPersonalizado]);

  if (!isOpen) return null;

  const modeloAtual = todosModelos.find((m) => m.id === idEscolhido) || todosModelos[0];

  const handleSelecionarModelo = (modelo) => {
    setIdEscolhido(modelo.id);
    if (modelo.id === 'personalizado') {
      setTempPrazo(prazoPersonalizado);
      setTempTexto(textoPersonalizado);
      setModalPersonalizadoAberto(true);
    }
  };

  const handleAbrirEdicaoPersonalizado = (e) => {
    e?.stopPropagation();
    setIdEscolhido('personalizado');
    setTempPrazo(prazoPersonalizado);
    setTempTexto(textoPersonalizado);
    setModalPersonalizadoAberto(true);
  };

  const handleSalvarPersonalizado = (e) => {
    e?.preventDefault();
    if (!tempTexto.trim()) {
      toast.warn('Por favor, preencha os termos e garantias antes de salvar.');
      return;
    }
    const prazoFinal = tempPrazo.trim() || 'Personalizado';
    setPrazoPersonalizado(prazoFinal);
    setTextoPersonalizado(tempTexto.trim());
    localStorage.setItem('os_termo_personalizado_prazo', prazoFinal);
    localStorage.setItem('os_termo_personalizado_texto', tempTexto.trim());
    setIdEscolhido('personalizado');
    setModalPersonalizadoAberto(false);
    toast.success('Termo e prazo personalizado atualizados com sucesso!');
  };

  const handleRestaurarPadrao = () => {
    setTempPrazo(MODELO_PERSONALIZADO_PADRAO.prazo);
    setTempTexto(MODELO_PERSONALIZADO_PADRAO.texto);
  };

  const handleConfirmar = () => {
    onConfirmar?.(modeloAtual);
  };

  return (
    <ModalPortal>
      <div
        className="modal-overlay"
        style={{
          zIndex: 999999,
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'center',
          padding: '16px',
          boxSizing: 'border-box',
          overflowY: 'auto',
        }}
        onClick={onClose}
      >
        <div
          className="modal-box"
          style={{
            maxWidth: '740px',
            width: 'min(740px, 95vw)',
            padding: '24px 26px',
            borderRadius: '16px',
            background: '#18181b',
            border: '1px solid #27272a',
            boxShadow: '0 25px 60px rgba(0, 0, 0, 0.8), 0 0 25px rgba(255, 82, 82, 0.12)',
            display: 'flex',
            flexDirection: 'column',
            gap: '16px',
            marginTop: '10px',
            boxSizing: 'border-box',
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Cabeçalho */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              borderBottom: '1px solid #27272a',
              paddingBottom: '14px',
            }}
          >
            <div>
              <h3
                style={{
                  margin: 0,
                  color: '#fff',
                  fontSize: '1.25rem',
                  fontWeight: 800,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                }}
              >
                <span>📜</span> Selecionar Termo de Garantia / Condições
              </h3>
              <p style={{ margin: '6px 0 0 0', color: '#a1a1aa', fontSize: '0.88rem' }}>
                Escolha qual termo será anexado à Ordem de Serviço e impresso no PDF:
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#a1a1aa',
                fontSize: '1.4rem',
                cursor: 'pointer',
                lineHeight: 1,
                padding: '4px 8px',
                borderRadius: '6px',
                transition: 'all 0.2s',
              }}
              title="Fechar"
            >
              ✕
            </button>
          </div>

          {/* Lista de Modelos (Incluindo Personalizado) */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {todosModelos.map((modelo) => {
              const isSelected = modelo.id === idEscolhido;
              const isPersonalizado = modelo.id === 'personalizado';
              return (
                <div
                  key={modelo.id}
                  onClick={() => handleSelecionarModelo(modelo)}
                  style={{
                    padding: '14px 16px',
                    borderRadius: '12px',
                    background: isSelected
                      ? isPersonalizado
                        ? 'rgba(168, 85, 247, 0.12)'
                        : 'rgba(255, 82, 82, 0.08)'
                      : '#1e1e24',
                    border: isSelected
                      ? isPersonalizado
                        ? '2px solid #a855f7'
                        : '2px solid #ff5252'
                      : '1px solid #2e2e38',
                    cursor: 'pointer',
                    transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '14px',
                    boxShadow: isSelected
                      ? isPersonalizado
                        ? '0 4px 16px rgba(168, 85, 247, 0.25)'
                        : '0 4px 14px rgba(255, 82, 82, 0.2)'
                      : '0 2px 6px rgba(0,0,0,0.2)',
                  }}
                >
                  {/* Radio Button Customizado */}
                  <div
                    style={{
                      width: '20px',
                      height: '20px',
                      borderRadius: '50%',
                      border: `2px solid ${
                        isSelected
                          ? isPersonalizado
                            ? '#a855f7'
                            : '#ff5252'
                          : '#52525b'
                      }`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                      background: isSelected
                        ? isPersonalizado
                          ? '#a855f7'
                          : '#ff5252'
                        : 'transparent',
                      transition: 'all 0.2s',
                    }}
                  >
                    {isSelected && (
                      <div
                        style={{
                          width: '8px',
                          height: '8px',
                          borderRadius: '50%',
                          background: '#fff',
                        }}
                      />
                    )}
                  </div>

                  {/* Ícone */}
                  <span style={{ fontSize: '1.5rem', flexShrink: 0 }}>{modelo.icone}</span>

                  {/* Textos */}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <span
                        style={{
                          fontWeight: 700,
                          fontSize: '0.98rem',
                          color: isSelected ? '#fff' : '#e4e4e7',
                        }}
                      >
                        {modelo.titulo}
                      </span>
                      <span
                        style={{
                          fontSize: '0.74rem',
                          fontWeight: 700,
                          padding: '2px 8px',
                          borderRadius: '12px',
                          background: `${modelo.badgeCor}22`,
                          color: modelo.badgeCor,
                          border: `1px solid ${modelo.badgeCor}44`,
                        }}
                      >
                        {modelo.badge}
                      </span>
                    </div>
                    <div
                      style={{
                        fontSize: '0.82rem',
                        color: '#a1a1aa',
                        marginTop: '3px',
                      }}
                    >
                      {modelo.subtitulo}
                    </div>
                  </div>

                  {/* Botão de Edição Rápida para o Termo Personalizado */}
                  {isPersonalizado && (
                    <button
                      type="button"
                      onClick={handleAbrirEdicaoPersonalizado}
                      style={{
                        background: isSelected ? 'rgba(168, 85, 247, 0.25)' : 'rgba(255, 255, 255, 0.08)',
                        border: `1px solid ${isSelected ? '#a855f7' : 'rgba(255, 255, 255, 0.15)'}`,
                        color: isSelected ? '#c084fc' : '#e4e4e7',
                        padding: '6px 12px',
                        borderRadius: '8px',
                        fontSize: '0.8rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        transition: 'all 0.2s',
                        flexShrink: 0,
                      }}
                      title="Editar termos, garantias e prazos customizados"
                    >
                      <span>✏️</span> Editar
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* Prévia do Termo Selecionado */}
          <div
            style={{
              background: '#121214',
              border: '1px solid #27272a',
              borderRadius: '10px',
              padding: '14px 16px',
              marginTop: '2px',
            }}
          >
            <div
              style={{
                fontSize: '0.8rem',
                fontWeight: 700,
                color: '#71717a',
                textTransform: 'uppercase',
                letterSpacing: '0.5px',
                marginBottom: '8px',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <span>👁️</span> Texto que será impresso no PDF da OS:
            </div>
            <pre
              style={{
                margin: 0,
                fontSize: '0.84rem',
                lineHeight: 1.55,
                color: '#e4e4e7',
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word',
                fontFamily: 'inherit',
                maxHeight: '140px',
                overflowY: 'auto',
              }}
            >
              {modeloAtual.texto}
            </pre>
          </div>

          {/* Botões de Ação */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'flex-end',
              gap: '12px',
              marginTop: '6px',
              paddingTop: '12px',
              borderTop: '1px solid #27272a',
            }}
          >
            <button
              type="button"
              className="cancela"
              onClick={onClose}
              style={{
                padding: '10px 20px',
                borderRadius: '8px',
                border: '1px solid #3f3f46',
                background: '#27272a',
                color: '#e4e4e7',
                fontWeight: 600,
                cursor: 'pointer',
                fontSize: '0.9rem',
                transition: 'all 0.2s',
              }}
            >
              Cancelar
            </button>
            <button
              type="button"
              className="salve"
              onClick={handleConfirmar}
              style={{
                padding: '10px 24px',
                borderRadius: '8px',
                border: 'none',
                background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                color: '#ffffff',
                fontWeight: 700,
                cursor: 'pointer',
                fontSize: '0.92rem',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                boxShadow: '0 4px 14px rgba(16, 185, 129, 0.3)',
                transition: 'all 0.2s',
              }}
            >
              {textoBotaoConfirmar}
            </button>
          </div>
        </div>
      </div>

      {/* Submodal para Edição de Termos e Garantias Personalizados */}
      {modalPersonalizadoAberto && (
        <ModalPortal>
          <div
            className="submodal-overlay"
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              background: 'rgba(0, 0, 0, 0.85)',
              backdropFilter: 'blur(10px)',
              WebkitBackdropFilter: 'blur(10px)',
              display: 'flex',
              alignItems: 'flex-start',
              justifyContent: 'center',
              zIndex: 1000000,
              padding: '16px',
              boxSizing: 'border-box',
              overflowY: 'auto',
            }}
            onClick={() => setModalPersonalizadoAberto(false)}
          >
            <div
              className="modal-box"
              style={{
                maxWidth: '620px',
                width: 'min(620px, 95vw)',
                padding: '24px',
                borderRadius: '16px',
                background: '#18181b',
                border: '1px solid rgba(168, 85, 247, 0.4)',
                boxShadow: '0 25px 60px rgba(0, 0, 0, 0.9), 0 0 35px rgba(168, 85, 247, 0.2)',
                display: 'flex',
                flexDirection: 'column',
                gap: '16px',
                marginTop: '15px',
                boxSizing: 'border-box',
                animation: 'modalFadeIn 0.2s ease-out',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header do Submodal */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  borderBottom: '1px solid #27272a',
                  paddingBottom: '12px',
                }}
              >
                <div>
                  <h3
                    style={{
                      margin: 0,
                      color: '#ffffff',
                      fontSize: '1.2rem',
                      fontWeight: 800,
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                    }}
                  >
                    <span>✍️</span> Personalizar Termos e Garantia
                  </h3>
                  <p style={{ margin: '4px 0 0 0', color: '#a1a1aa', fontSize: '0.84rem' }}>
                    Defina o prazo de garantia e o texto que será impresso no PDF da OS.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setModalPersonalizadoAberto(false)}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: '#a1a1aa',
                    fontSize: '1.3rem',
                    cursor: 'pointer',
                    lineHeight: 1,
                    padding: '4px',
                  }}
                  title="Fechar"
                >
                  ✕
                </button>
              </div>

              {/* Formulário */}
              <form onSubmit={handleSalvarPersonalizado} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                {/* Campo Prazo */}
                <div>
                  <label
                    style={{
                      display: 'block',
                      color: '#e4e4e7',
                      fontSize: '0.85rem',
                      fontWeight: 700,
                      marginBottom: '6px',
                    }}
                  >
                    ⏱️ Prazo da Garantia
                  </label>
                  <input
                    type="text"
                    value={tempPrazo}
                    onChange={(e) => setTempPrazo(e.target.value)}
                    placeholder="Ex: 30 Dias / 90 Dias / 6 Meses / Sem Garantia"
                    style={{
                      width: '100%',
                      background: '#121214',
                      border: '1px solid #3f3f46',
                      borderRadius: '8px',
                      padding: '10px 14px',
                      color: '#f4f4f5',
                      fontSize: '0.9rem',
                      fontWeight: 600,
                      outline: 'none',
                      boxSizing: 'border-box',
                      transition: 'border-color 0.2s',
                    }}
                    onFocus={(e) => (e.target.style.borderColor = '#a855f7')}
                    onBlur={(e) => (e.target.style.borderColor = '#3f3f46')}
                  />
                  <small style={{ color: '#71717a', fontSize: '0.75rem', marginTop: '4px', display: 'block' }}>
                    Este prazo será exibido em destaque no card e no badge do termo.
                  </small>
                </div>

                {/* Campo Texto dos Termos e Garantias */}
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                    <label
                      style={{
                        color: '#e4e4e7',
                        fontSize: '0.85rem',
                        fontWeight: 700,
                      }}
                    >
                      📝 Termos, Condições e Garantia (Texto para o PDF)
                    </label>
                    <button
                      type="button"
                      onClick={handleRestaurarPadrao}
                      style={{
                        background: 'transparent',
                        border: 'none',
                        color: '#a855f7',
                        fontSize: '0.76rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        textDecoration: 'underline',
                      }}
                      title="Preencher com o modelo sugerido padrão"
                    >
                      💡 Inserir Modelo Sugerido
                    </button>
                  </div>
                  <textarea
                    rows={7}
                    value={tempTexto}
                    onChange={(e) => setTempTexto(e.target.value)}
                    placeholder="Digite os termos detalhados de garantia, responsabilidades e condições contratuais da OS..."
                    style={{
                      width: '100%',
                      background: '#121214',
                      border: '1px solid #3f3f46',
                      borderRadius: '8px',
                      padding: '12px 14px',
                      color: '#f4f4f5',
                      fontSize: '0.86rem',
                      lineHeight: 1.55,
                      outline: 'none',
                      resize: 'vertical',
                      boxSizing: 'border-box',
                      fontFamily: 'inherit',
                      transition: 'border-color 0.2s',
                    }}
                    onFocus={(e) => (e.target.style.borderColor = '#a855f7')}
                    onBlur={(e) => (e.target.style.borderColor = '#3f3f46')}
                    required
                  />
                  <small style={{ color: '#71717a', fontSize: '0.75rem', marginTop: '4px', display: 'block' }}>
                    O texto acima será integralmente inserido no contrato da OS e no campo de termos do PDF emitido.
                  </small>
                </div>

                {/* Ações do Submodal */}
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'flex-end',
                    gap: '10px',
                    marginTop: '8px',
                    paddingTop: '12px',
                    borderTop: '1px solid #27272a',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setModalPersonalizadoAberto(false)}
                    style={{
                      padding: '9px 18px',
                      borderRadius: '8px',
                      border: '1px solid #3f3f46',
                      background: '#27272a',
                      color: '#e4e4e7',
                      fontWeight: 600,
                      cursor: 'pointer',
                      fontSize: '0.88rem',
                    }}
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    style={{
                      padding: '9px 22px',
                      borderRadius: '8px',
                      border: 'none',
                      background: 'linear-gradient(135deg, #a855f7 0%, #7e22ce 100%)',
                      color: '#ffffff',
                      fontWeight: 700,
                      cursor: 'pointer',
                      fontSize: '0.9rem',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      boxShadow: '0 4px 14px rgba(168, 85, 247, 0.35)',
                    }}
                  >
                    ✓ Salvar Termo Personalizado
                  </button>
                </div>
              </form>
            </div>
          </div>
        </ModalPortal>
      )}
    </ModalPortal>
  );
}
