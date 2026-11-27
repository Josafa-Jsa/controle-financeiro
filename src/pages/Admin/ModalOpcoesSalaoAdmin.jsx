// src/pages/Admin/ModalOpcoesSalaoAdmin.jsx
/**
 * MODAL DE GERENCIAMENTO DE OPÇÕES, RAMOS E BLOQUEIO DO SALÃO
 * JSA Soluções Tecnológicas © 2026
 *
 * Permite ao Admin configurar:
 * - Status Operacional: Ativo vs Bloqueado por falta de pagamento
 * - Ramos Liberados (Cílios, Botox, Barbearia, Nails, Cabelo, Spa)
 * - Ramo Principal (Vitrine)
 * - Dados cadastrais do estabelecimento
 * - Botão Salvar para persistir todas as opções
 */

import React, { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import {
  RAMOS_SALOES,
  atualizarSalaoNoCatalogo,
  aplicarRamosAoCatalogoSalao,
  alternarBloqueioSalao,
} from '../../services/salaoBelezaService';

export default function ModalOpcoesSalaoAdmin({ isOpen, onClose, salao, onSalvo }) {
  if (!isOpen || !salao) return null;

  // Estados locais editáveis
  const [nome, setNome] = useState(salao.nome || '');
  const [responsavel, setResponsavel] = useState(salao.responsavel || '');
  const [telefone, setTelefone] = useState(salao.telefone || '');
  const [cidade, setCidade] = useState(salao.cidade || '');
  const [slogan, setSlogan] = useState(salao.slogan || '');

  // Bloqueio por falta de pagamento
  const [estaBloqueado, setEstaBloqueado] = useState(
    Boolean(salao.bloqueado || salao.bloqueadoPorFaltaPagamento)
  );
  const [motivoBloqueio, setMotivoBloqueio] = useState(
    salao.motivoBloqueio || 'Falta de Pagamento da Mensalidade SYS_JSA'
  );

  // Ramos de Atuação
  const [ramosAtivos, setRamosAtivos] = useState(() => {
    if (Array.isArray(salao.ramosAtivos) && salao.ramosAtivos.length > 0) {
      return [...salao.ramosAtivos];
    }
    return ['cilios', 'esmaltacao', 'cabelo'];
  });

  // Ramo Principal
  const [ramoPrincipal, setRamoPrincipal] = useState(
    salao.ramoPrincipal || (Array.isArray(salao.ramosAtivos) && salao.ramosAtivos[0]) || 'cilios'
  );

  const [salvando, setSalvando] = useState(false);

  // Sincroniza se o salão prop mudar
  useEffect(() => {
    if (salao) {
      setNome(salao.nome || '');
      setResponsavel(salao.responsavel || '');
      setTelefone(salao.telefone || '');
      setCidade(salao.cidade || '');
      setSlogan(salao.slogan || '');
      setEstaBloqueado(Boolean(salao.bloqueado || salao.bloqueadoPorFaltaPagamento));
      setMotivoBloqueio(salao.motivoBloqueio || 'Falta de Pagamento da Mensalidade SYS_JSA');
      const r = Array.isArray(salao.ramosAtivos) && salao.ramosAtivos.length > 0
        ? [...salao.ramosAtivos]
        : ['cilios', 'esmaltacao', 'cabelo'];
      setRamosAtivos(r);
      setRamoPrincipal(salao.ramoPrincipal || r[0] || 'cilios');
    }
  }, [salao]);

  const handleToggleRamo = (ramoId) => {
    if (ramosAtivos.includes(ramoId)) {
      if (ramosAtivos.length === 1) {
        toast.warn('⚠️ O salão precisa manter ao menos 1 ramo de atuação liberado.');
        return;
      }
      const filtrados = ramosAtivos.filter((r) => r !== ramoId);
      setRamosAtivos(filtrados);
      if (ramoPrincipal === ramoId) {
        setRamoPrincipal(filtrados[0] || 'cilios');
      }
    } else {
      const novos = [...ramosAtivos, ramoId];
      setRamosAtivos(novos);
    }
  };

  const handleSalvar = () => {
    if (!nome.trim()) {
      toast.warn('Por favor, informe o nome do salão.');
      return;
    }
    if (ramosAtivos.length === 0) {
      toast.warn('Selecione ao menos 1 ramo de atuação para o salão.');
      return;
    }

    setSalvando(true);
    try {
      // 1. Atualiza dados cadastrais e status no catálogo
      const camposAtualizados = {
        nome: nome.trim(),
        responsavel: responsavel.trim(),
        telefone: telefone.trim(),
        cidade: cidade.trim(),
        slogan: slogan.trim(),
        bloqueado: estaBloqueado,
        bloqueadoPorFaltaPagamento: estaBloqueado,
        motivoBloqueio: estaBloqueado ? motivoBloqueio : null,
        dataBloqueio: estaBloqueado ? (salao.dataBloqueio || new Date().toISOString()) : null,
        ramosAtivos,
        ramoPrincipal: ramosAtivos.includes(ramoPrincipal) ? ramoPrincipal : ramosAtivos[0],
      };

      atualizarSalaoNoCatalogo(salao.id, camposAtualizados);

      // 2. Aplica os ramos aos procedimentos e catalogo
      aplicarRamosAoCatalogoSalao(
        salao.id,
        ramosAtivos,
        ramosAtivos.includes(ramoPrincipal) ? ramoPrincipal : ramosAtivos[0]
      );

      // 3. Atualiza bloqueio com trigger de evento
      alternarBloqueioSalao(salao.id, estaBloqueado, motivoBloqueio);

      toast.success(`✨ Opções do salão "${nome}" salvas com sucesso!`);
      if (onSalvo) {
        onSalvo({ ...salao, ...camposAtualizados });
      }
      onClose();
    } catch (err) {
      console.error('Erro ao salvar opções do salão:', err);
      toast.error('❌ Erro ao salvar opções. Tente novamente.');
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div
      className="filial-modal-overlay"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(5, 7, 15, 0.88)',
        backdropFilter: 'blur(10px)',
        zIndex: 99999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
      }}
    >
      <div
        className="filial-modal-card"
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: '740px',
          width: '100%',
          maxHeight: '92vh',
          background: 'linear-gradient(155deg, #0d1222 0%, #161e36 100%)',
          borderRadius: '20px',
          border: '1.5px solid rgba(236, 72, 153, 0.45)',
          boxShadow: '0 25px 60px rgba(0, 0, 0, 0.85), 0 0 35px rgba(236, 72, 153, 0.2)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          animation: 'fadeInUp 0.25s ease-out',
        }}
      >
        {/* Cabeçalho */}
        <div
          style={{
            padding: '18px 24px',
            background: 'linear-gradient(90deg, rgba(236, 72, 153, 0.18) 0%, rgba(139, 92, 246, 0.15) 100%)',
            borderBottom: '1px solid rgba(236, 72, 153, 0.25)',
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
                background: '#0b132b',
                border: '1.5px solid rgba(236, 72, 153, 0.5)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '22px',
                flexShrink: 0,
              }}
            >
              ⚙️
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: '1.15rem', color: '#f8fafc', fontWeight: 800 }}>
                Gerenciar Opções & Ramos: {salao.nome}
              </h3>
              <p style={{ margin: '2px 0 0', fontSize: '0.8rem', color: '#94a3b8' }}>
                Defina os ramos autorizados, dados cadastrais e o status de bloqueio por falta de pagamento.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            style={{
              background: 'rgba(255, 255, 255, 0.08)',
              border: 'none',
              borderRadius: '50%',
              color: '#94a3b8',
              width: '32px',
              height: '32px',
              cursor: 'pointer',
              fontSize: '16px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            ✕
          </button>
        </div>

        {/* Corpo do Modal */}
        <div style={{ padding: '20px 24px', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: '20px' }}>
          
          {/* 1. SEÇÃO DE BLOQUEIO POR FALTA DE PAGAMENTO */}
          <div
            style={{
              padding: '16px',
              borderRadius: '14px',
              background: estaBloqueado
                ? 'linear-gradient(135deg, rgba(239, 68, 68, 0.15) 0%, rgba(153, 27, 27, 0.25) 100%)'
                : 'linear-gradient(135deg, rgba(16, 185, 129, 0.12) 0%, rgba(5, 150, 105, 0.18) 100%)',
              border: estaBloqueado ? '1.5px solid #ef4444' : '1.5px solid #10b981',
              boxShadow: estaBloqueado ? '0 0 15px rgba(239, 68, 68, 0.25)' : 'none',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
              <div>
                <span
                  style={{
                    fontSize: '11px',
                    fontWeight: 800,
                    textTransform: 'uppercase',
                    letterSpacing: '0.5px',
                    color: estaBloqueado ? '#f87171' : '#34d399',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  <span>{estaBloqueado ? '🚫' : '🟢'}</span>
                  Status Operacional do Sistema:
                </span>
                <h4 style={{ margin: '4px 0 0', fontSize: '1rem', color: '#f8fafc', fontWeight: 800 }}>
                  {estaBloqueado ? 'Sistema BLOQUEADO (Falta de Pagamento)' : 'Sistema LIBERADO & Em Funcionamento'}
                </h4>
                <p style={{ margin: '2px 0 0', fontSize: '0.8rem', color: '#cbd5e1' }}>
                  {estaBloqueado
                    ? 'O acesso dos colaboradores deste salão está suspenso até a confirmação do pagamento.'
                    : 'Os usuários deste salão possuem acesso completo aos recursos e ramos liberados.'}
                </p>
              </div>

              {/* Botão de Toggle do Bloqueio */}
              <button
                type="button"
                onClick={() => setEstaBloqueado(!estaBloqueado)}
                style={{
                  padding: '9px 18px',
                  borderRadius: '10px',
                  background: estaBloqueado
                    ? 'linear-gradient(135deg, #10b981 0%, #059669 100%)'
                    : 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)',
                  border: 'none',
                  color: '#ffffff',
                  fontWeight: 800,
                  fontSize: '0.82rem',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  boxShadow: estaBloqueado ? '0 2px 10px rgba(16, 185, 129, 0.35)' : '0 2px 10px rgba(239, 68, 68, 0.35)',
                }}
              >
                <span>{estaBloqueado ? '🔓' : '🔒'}</span>
                {estaBloqueado ? 'Desbloquear Salão Agora' : 'Bloquear por Falta de Pagamento'}
              </button>
            </div>

            {estaBloqueado && (
              <div style={{ marginTop: '12px', borderTop: '1px solid rgba(239, 68, 68, 0.3)', paddingTop: '10px' }}>
                <label style={{ display: 'block', fontSize: '0.78rem', color: '#fca5a5', fontWeight: 700, marginBottom: '4px' }}>
                  Motivo do Bloqueio / Recado na Tela do Usuário:
                </label>
                <input
                  type="text"
                  value={motivoBloqueio}
                  onChange={(e) => setMotivoBloqueio(e.target.value)}
                  placeholder="Ex: Mensalidade SYS_JSA em atraso. Favor regularizar para liberar o sistema."
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    background: 'rgba(15, 23, 42, 0.8)',
                    border: '1px solid rgba(239, 68, 68, 0.5)',
                    borderRadius: '8px',
                    color: '#ffffff',
                    fontSize: '0.82rem',
                    boxSizing: 'border-box',
                  }}
                />
              </div>
            )}
          </div>

          {/* 2. RAMOS LIBERADOS PELO ADMIN */}
          <div
            style={{
              padding: '16px',
              borderRadius: '14px',
              background: 'rgba(15, 23, 42, 0.65)',
              border: '1.5px solid rgba(236, 72, 153, 0.3)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
              <span style={{ fontSize: '0.82rem', fontWeight: 800, color: '#f472b6', textTransform: 'uppercase', letterSpacing: '0.5px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span>🎯</span> Ramos Liberados pelo Admin ({ramosAtivos.length} ativos):
              </span>
              <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                Clique nos cards para ativar ou desativar cada ramo
              </span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '10px' }}>
              {RAMOS_SALOES.map((ramo) => {
                const isAtivo = ramosAtivos.includes(ramo.id);
                return (
                  <div
                    key={ramo.id}
                    onClick={() => handleToggleRamo(ramo.id)}
                    style={{
                      padding: '12px 14px',
                      borderRadius: '12px',
                      background: isAtivo ? `${ramo.cor}18` : 'rgba(255, 255, 255, 0.03)',
                      border: isAtivo ? `1.5px solid ${ramo.cor}` : '1px solid rgba(255, 255, 255, 0.08)',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '10px',
                      transition: 'all 0.2s ease',
                      boxShadow: isAtivo ? `0 4px 15px ${ramo.cor}25` : 'none',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <span style={{ fontSize: '22px' }}>{ramo.icone}</span>
                      <div>
                        <strong style={{ display: 'block', fontSize: '0.86rem', color: isAtivo ? '#ffffff' : '#94a3b8' }}>
                          {ramo.nome}
                        </strong>
                        <span style={{ fontSize: '0.72rem', color: isAtivo ? ramo.cor : '#64748b' }}>
                          {isAtivo ? '✓ Liberado para o salão' : '○ Desativado'}
                        </span>
                      </div>
                    </div>

                    <div
                      style={{
                        width: '18px',
                        height: '18px',
                        borderRadius: '50%',
                        border: isAtivo ? `2px solid ${ramo.cor}` : '2px solid rgba(255, 255, 255, 0.2)',
                        background: isAtivo ? ramo.cor : 'transparent',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '11px',
                        color: '#fff',
                        fontWeight: 900,
                        boxShadow: isAtivo ? `0 0 8px ${ramo.cor}` : 'none',
                        flexShrink: 0,
                      }}
                    >
                      {isAtivo && '✓'}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Ramo Principal */}
            <div style={{ marginTop: '16px', display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
              <div style={{ flex: 1, minWidth: '240px' }}>
                <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', fontWeight: 700, marginBottom: '4px' }}>
                  ⭐ Ramo Principal (Vitrine / Especialidade Destaque):
                </label>
                <select
                  value={ramoPrincipal}
                  onChange={(e) => setRamoPrincipal(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '9px 12px',
                    background: '#090d16',
                    border: '1.5px solid rgba(236, 72, 153, 0.45)',
                    borderRadius: '8px',
                    color: '#ffffff',
                    fontSize: '0.86rem',
                    fontWeight: 600,
                  }}
                >
                  {ramosAtivos.map((rId) => {
                    const rObj = RAMOS_SALOES.find((r) => r.id === rId);
                    return (
                      <option key={rId} value={rId}>
                        {rObj?.icone} {rObj?.nome}
                      </option>
                    );
                  })}
                </select>
              </div>
              <div style={{ flex: 1, minWidth: '240px', fontSize: '0.74rem', color: '#94a3b8', lineHeight: '1.4' }}>
                💡 O ramo principal define o tema padrão do Agendamento Online no Link da Bio e a primeira aba exibida ao carregar o sistema para os clientes.
              </div>
            </div>
          </div>

          {/* 3. DADOS CADASTRAIS DO SALÃO */}
          <div
            style={{
              padding: '16px',
              borderRadius: '14px',
              background: 'rgba(15, 23, 42, 0.65)',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
            }}
          >
            <span style={{ fontSize: '0.82rem', fontWeight: 800, color: '#38bdf8', textTransform: 'uppercase', letterSpacing: '0.5px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span>🏢</span> Dados Cadastrais do Salão:
            </span>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', color: '#cbd5e1', fontWeight: 600, marginBottom: '4px' }}>
                  Nome do Estabelecimento:
                </label>
                <input
                  type="text"
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    background: '#090d16',
                    border: '1px solid #334155',
                    borderRadius: '8px',
                    color: '#ffffff',
                    fontSize: '0.84rem',
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', color: '#cbd5e1', fontWeight: 600, marginBottom: '4px' }}>
                  Responsável Técnico:
                </label>
                <input
                  type="text"
                  value={responsavel}
                  onChange={(e) => setResponsavel(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    background: '#090d16',
                    border: '1px solid #334155',
                    borderRadius: '8px',
                    color: '#ffffff',
                    fontSize: '0.84rem',
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', color: '#cbd5e1', fontWeight: 600, marginBottom: '4px' }}>
                  WhatsApp / Telefone:
                </label>
                <input
                  type="text"
                  value={telefone}
                  onChange={(e) => setTelefone(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    background: '#090d16',
                    border: '1px solid #334155',
                    borderRadius: '8px',
                    color: '#ffffff',
                    fontSize: '0.84rem',
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', color: '#cbd5e1', fontWeight: 600, marginBottom: '4px' }}>
                  Cidade / UF:
                </label>
                <input
                  type="text"
                  value={cidade}
                  onChange={(e) => setCidade(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    background: '#090d16',
                    border: '1px solid #334155',
                    borderRadius: '8px',
                    color: '#ffffff',
                    fontSize: '0.84rem',
                    boxSizing: 'border-box',
                  }}
                />
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', color: '#cbd5e1', fontWeight: 600, marginBottom: '4px' }}>
                Slogan / Descrição do Estúdio:
              </label>
              <input
                type="text"
                value={slogan}
                onChange={(e) => setSlogan(e.target.value)}
                placeholder="Ex: Realçando sua beleza natural com sofisticação e excelência"
                style={{
                  width: '100%',
                  padding: '8px 12px',
                  background: '#090d16',
                  border: '1px solid #334155',
                  borderRadius: '8px',
                  color: '#ffffff',
                  fontSize: '0.84rem',
                  boxSizing: 'border-box',
                }}
              />
            </div>
          </div>
        </div>

        {/* Rodapé com Botão Salvar */}
        <div
          style={{
            padding: '16px 24px',
            borderTop: '1px solid rgba(255, 255, 255, 0.08)',
            background: 'rgba(15, 23, 42, 0.8)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-end',
            gap: '12px',
          }}
        >
          <button
            type="button"
            onClick={onClose}
            style={{
              padding: '10px 18px',
              borderRadius: '8px',
              background: 'transparent',
              border: '1px solid #475569',
              color: '#94a3b8',
              fontSize: '0.85rem',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Cancelar
          </button>

          <button
            type="button"
            onClick={handleSalvar}
            disabled={salvando}
            style={{
              padding: '11px 26px',
              borderRadius: '10px',
              background: 'linear-gradient(135deg, #ec4899 0%, #8b5cf6 100%)',
              border: 'none',
              color: '#ffffff',
              fontSize: '0.92rem',
              fontWeight: 800,
              cursor: salvando ? 'not-allowed' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              boxShadow: '0 4px 15px rgba(236, 72, 153, 0.4)',
              transition: 'all 0.2s ease',
            }}
          >
            <span>{salvando ? '⏳' : '💾'}</span>
            <span>{salvando ? 'Salvando...' : 'Salvar Alterações'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
