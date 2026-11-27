// src/pages/SalaoBeleza/ModalVinculoSalao.jsx
/**
 * MODAL DE VÍNCULO & CRIAÇÃO MULTI-SALÃO
 * JSA Soluções Tecnológicas © 2026
 *
 * Apresentado automaticamente a usuários recém-cadastrados ou sem salão vinculado,
 * permitindo:
 * 1. Fazer parte de um salão já existente (compartilhando dados da equipe)
 * 2. Criar um novo salão independente (ambiente 100% isolado)
 */

import React, { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import {
  listarCatalogoSaloes,
  obterIdSalaoUsuario,
  vincularUsuarioAoSalao,
  criarNovoSalao,
  obterChaveUsuario,
} from '../../services/salaoBelezaService';

export default function ModalVinculoSalao({
  isOpen,
  podeFechar = true,
  onClose,
  usuarioAtual = {},
  onVinculado,
}) {
  const [abaAtiva, setAbaAtiva] = useState('existente'); // 'existente' | 'novo'
  const [saloes, setSaloes] = useState([]);
  const [busca, setBusca] = useState('');
  const [loading, setLoading] = useState(false);

  // Campos para criação de novo salão
  const nomePadrao = usuarioAtual?.name || usuarioAtual?.nome || 'Profissional';
  const [nomeNovoSalao, setNomeNovoSalao] = useState('');
  const [responsavelNovo, setResponsavelNovo] = useState('');
  const [telefoneNovo, setTelefoneNovo] = useState('');
  const [cidadeNova, setCidadeNova] = useState('Tangará da Serra - MT');
  const [sloganNovo, setSloganNovo] = useState('Realçando sua melhor versão com excelência e cuidado');

  // Chave do usuário ativo
  const userKey = obterChaveUsuario(usuarioAtual);
  const salaoAtualId = obterIdSalaoUsuario(usuarioAtual);

  useEffect(() => {
    if (isOpen) {
      const lista = listarCatalogoSaloes();
      setSaloes(lista);
      setNomeNovoSalao(`Studio ${nomePadrao} • Beleza & Estética`);
      setResponsavelNovo(nomePadrao);
      setTelefoneNovo(usuarioAtual?.whatsapp || usuarioAtual?.telefone || '(66) 99723-5560');
      // Se não há salões além do padrão ou se o usuário deseja novo, foca
      if (lista.length === 0) {
        setAbaAtiva('novo');
      }
    }
  }, [isOpen, usuarioAtual]);

  if (!isOpen) return null;

  const saloesFiltrados = saloes.filter((s) => {
    if (!busca.trim()) return true;
    const termo = busca.toLowerCase();
    return (
      (s.nome && s.nome.toLowerCase().includes(termo)) ||
      (s.responsavel && s.responsavel.toLowerCase().includes(termo)) ||
      (s.cidade && s.cidade.toLowerCase().includes(termo))
    );
  });

  const handleVincularSalaoExistente = (salaoId) => {
    try {
      setLoading(true);
      const salao = vincularUsuarioAoSalao(usuarioAtual, salaoId);
      toast.success(`🎉 Bem-vindo(a) ao salão "${salao.nome}"! Acesso concedido.`);
      if (onVinculado) onVinculado(salaoId);
      if (onClose) onClose();
    } catch (e) {
      toast.error('Erro ao vincular-se ao salão: ' + (e.message || 'Tente novamente.'));
    } finally {
      setLoading(false);
    }
  };

  const handleCriarNovoSalao = (e) => {
    e.preventDefault();
    if (!nomeNovoSalao.trim()) {
      toast.error('Por favor, informe o nome do novo salão.');
      return;
    }

    try {
      setLoading(true);
      const novo = criarNovoSalao(
        {
          nome: nomeNovoSalao.trim(),
          responsavel: responsavelNovo.trim(),
          telefone: telefoneNovo.trim(),
          cidade: cidadeNova.trim(),
          slogan: sloganNovo.trim(),
        },
        usuarioAtual
      );

      toast.success(`✨ Salão "${novo.nome}" criado com sucesso! Seu ambiente está pronto.`);
      if (onVinculado) onVinculado(novo.id);
      if (onClose) onClose();
    } catch (e) {
      toast.error('Erro ao criar novo salão: ' + (e.message || 'Tente novamente.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 10000010,
        background: 'rgba(3, 7, 18, 0.85)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
      }}
      onClick={(e) => {
        if (podeFechar && e.target === e.currentTarget && onClose) onClose();
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '680px',
          maxHeight: '92vh',
          display: 'flex',
          flexDirection: 'column',
          background: 'linear-gradient(145deg, #0f172a 0%, #090d16 100%)',
          border: '1px solid rgba(236, 72, 153, 0.4)',
          boxShadow: '0 25px 60px -15px rgba(0, 0, 0, 0.8), 0 0 40px rgba(236, 72, 153, 0.15)',
          borderRadius: '20px',
          overflow: 'hidden',
          animation: 'fadeInModal 0.25s ease-out',
        }}
      >
        {/* Cabeçalho */}
        <div
          style={{
            padding: '22px 26px 18px',
            borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
            background: 'linear-gradient(90deg, rgba(236, 72, 153, 0.12) 0%, rgba(139, 92, 246, 0.1) 100%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div
              style={{
                width: '46px',
                height: '46px',
                borderRadius: '14px',
                background: 'linear-gradient(135deg, #ec4899 0%, #8b5cf6 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '24px',
                boxShadow: '0 0 20px rgba(236, 72, 153, 0.4)',
              }}
            >
              🏢
            </div>
            <div>
              <h2
                style={{
                  margin: 0,
                  fontSize: '18px',
                  fontWeight: 800,
                  color: '#ffffff',
                  letterSpacing: '-0.3px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                }}
              >
                Vínculo & Gestão de Salão
                <span
                  style={{
                    fontSize: '10.5px',
                    padding: '2px 8px',
                    borderRadius: '999px',
                    background: 'rgba(236, 72, 153, 0.2)',
                    color: '#f472b6',
                    border: '1px solid rgba(236, 72, 153, 0.35)',
                    fontWeight: 600,
                  }}
                >
                  Multi-Salão JSA
                </span>
              </h2>
              <p style={{ margin: '3px 0 0', fontSize: '12.5px', color: '#94a3b8' }}>
                Olá, <strong style={{ color: '#f8fafc' }}>{nomePadrao}</strong>! Escolha o salão ao qual você pertence ou crie um novo espaço independente.
              </p>
            </div>
          </div>

          {podeFechar && (
            <button
              onClick={onClose}
              style={{
                background: 'rgba(255, 255, 255, 0.05)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                color: '#94a3b8',
                cursor: 'pointer',
                borderRadius: '10px',
                width: '34px',
                height: '34px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '16px',
                transition: 'all 0.2s',
              }}
              title="Fechar janela"
            >
              ✕
            </button>
          )}
        </div>

        {/* Abas de Navegação */}
        <div
          style={{
            display: 'flex',
            padding: '12px 26px 0',
            borderBottom: '1px solid rgba(255, 255, 255, 0.06)',
            background: 'rgba(15, 23, 42, 0.5)',
            gap: '10px',
          }}
        >
          <button
            type="button"
            onClick={() => setAbaAtiva('existente')}
            style={{
              padding: '10px 18px',
              borderRadius: '10px 10px 0 0',
              border: 'none',
              cursor: 'pointer',
              fontWeight: 700,
              fontSize: '13px',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              background: abaAtiva === 'existente' ? '#1e293b' : 'transparent',
              color: abaAtiva === 'existente' ? '#38bdf8' : '#64748b',
              borderBottom: abaAtiva === 'existente' ? '2px solid #38bdf8' : '2px solid transparent',
              transition: 'all 0.2s',
            }}
          >
            <span>🏢</span> Fazer Parte de Salão Existente ({saloes.length})
          </button>

          <button
            type="button"
            onClick={() => setAbaAtiva('novo')}
            style={{
              padding: '10px 18px',
              borderRadius: '10px 10px 0 0',
              border: 'none',
              cursor: 'pointer',
              fontWeight: 700,
              fontSize: '13px',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              background: abaAtiva === 'novo' ? '#1e293b' : 'transparent',
              color: abaAtiva === 'novo' ? '#ec4899' : '#64748b',
              borderBottom: abaAtiva === 'novo' ? '2px solid #ec4899' : '2px solid transparent',
              transition: 'all 0.2s',
            }}
          >
            <span>✨</span> Criar Novo Salão Independente
          </button>
        </div>

        {/* Conteúdo das Abas */}
        <div style={{ padding: '22px 26px', overflowY: 'auto', flex: 1 }}>
          {abaAtiva === 'existente' ? (
            <div>
              {/* Barra de Busca */}
              <div style={{ marginBottom: '16px' }}>
                <input
                  type="text"
                  placeholder="🔍 Buscar salão por nome, cidade ou responsável..."
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '11px 14px',
                    background: '#1e293b',
                    border: '1px solid #334155',
                    borderRadius: '10px',
                    color: '#f8fafc',
                    fontSize: '13px',
                    boxSizing: 'border-box',
                    outline: 'none',
                  }}
                />
              </div>

              {/* Lista de Salões */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {saloesFiltrados.length === 0 ? (
                  <div
                    style={{
                      padding: '36px 20px',
                      textAlign: 'center',
                      background: 'rgba(30, 41, 59, 0.4)',
                      borderRadius: '14px',
                      border: '1px dashed #334155',
                    }}
                  >
                    <p style={{ margin: 0, color: '#94a3b8', fontSize: '13.5px' }}>
                      Nenhum salão encontrado com o termo pesquisado.
                    </p>
                    <button
                      type="button"
                      onClick={() => setAbaAtiva('novo')}
                      style={{
                        marginTop: '12px',
                        background: 'linear-gradient(135deg, #ec4899 0%, #8b5cf6 100%)',
                        color: '#fff',
                        border: 'none',
                        borderRadius: '8px',
                        padding: '8px 16px',
                        fontSize: '12.5px',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      ✨ Criar um Novo Salão Agora
                    </button>
                  </div>
                ) : (
                  saloesFiltrados.map((salao) => {
                    const ehMembro = Array.isArray(salao.membros) && salao.membros.includes(userKey);
                    const ehAtivo = salao.id === salaoAtualId;
                    const totalMembros = Array.isArray(salao.membros) ? salao.membros.length : 1;

                    return (
                      <div
                        key={salao.id}
                        style={{
                          background: ehAtivo
                            ? 'linear-gradient(135deg, rgba(236, 72, 153, 0.12) 0%, rgba(30, 41, 59, 0.8) 100%)'
                            : '#1e293b',
                          border: ehAtivo ? '1.5px solid #ec4899' : '1px solid #334155',
                          borderRadius: '14px',
                          padding: '16px 18px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '16px',
                          transition: 'all 0.2s',
                        }}
                      >
                        {/* Identificação do Salão */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flex: 1, minWidth: 0 }}>
                          <div
                            style={{
                              width: '48px',
                              height: '48px',
                              borderRadius: '12px',
                              background: '#0f172a',
                              border: '1px solid rgba(236, 72, 153, 0.3)',
                              overflow: 'hidden',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              flexShrink: 0,
                            }}
                          >
                            {salao.fotoEstabelecimento ? (
                              <img
                                src={salao.fotoEstabelecimento}
                                alt={salao.nome}
                                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                              />
                            ) : (
                              <span style={{ fontSize: '22px' }}>💇‍♀️</span>
                            )}
                          </div>

                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                              <h3
                                style={{
                                  margin: 0,
                                  fontSize: '14.5px',
                                  fontWeight: 800,
                                  color: '#f8fafc',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  whiteSpace: 'nowrap',
                                }}
                              >
                                {salao.nome}
                              </h3>
                              {ehAtivo && (
                                <span
                                  style={{
                                    fontSize: '10px',
                                    fontWeight: 700,
                                    padding: '2px 7px',
                                    borderRadius: '999px',
                                    background: 'rgba(16, 185, 129, 0.2)',
                                    color: '#34d399',
                                    border: '1px solid rgba(16, 185, 129, 0.4)',
                                  }}
                                >
                                  ✓ Salão Conectado
                                </span>
                              )}
                            </div>

                            <p
                              style={{
                                margin: '3px 0 0',
                                fontSize: '11.5px',
                                color: '#94a3b8',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              📍 {salao.cidade || 'Cidade não informada'} • 👤 {salao.responsavel || 'Responsável'} • 👥 {totalMembros} colaborador(es)
                            </p>

                            {salao.telefone && (
                              <span style={{ fontSize: '11px', color: '#64748b', display: 'block', marginTop: '2px' }}>
                                📞 {salao.telefone}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Botão de Ação */}
                        <button
                          type="button"
                          disabled={loading}
                          onClick={() => handleVincularSalaoExistente(salao.id)}
                          style={{
                            flexShrink: 0,
                            padding: '9px 16px',
                            borderRadius: '10px',
                            fontWeight: 700,
                            fontSize: '12px',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px',
                            background: ehAtivo
                              ? 'rgba(56, 189, 248, 0.15)'
                              : 'linear-gradient(135deg, #ec4899 0%, #8b5cf6 100%)',
                            color: ehAtivo ? '#38bdf8' : '#ffffff',
                            border: ehAtivo ? '1px solid rgba(56, 189, 248, 0.4)' : 'none',
                            boxShadow: ehAtivo ? 'none' : '0 4px 14px rgba(236, 72, 153, 0.3)',
                            transition: 'all 0.2s',
                          }}
                        >
                          {ehAtivo ? '🔄 Manter Conexão' : ehMembro ? '👉 Acessar Salão' : '🔗 Fazer Parte'}
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          ) : (
            <form onSubmit={handleCriarNovoSalao}>
              <div
                style={{
                  padding: '14px 16px',
                  background: 'rgba(236, 72, 153, 0.08)',
                  border: '1px solid rgba(236, 72, 153, 0.25)',
                  borderRadius: '12px',
                  marginBottom: '18px',
                  fontSize: '12.5px',
                  color: '#cbd5e1',
                  lineHeight: '1.5',
                }}
              >
                <strong style={{ color: '#f472b6', display: 'block', marginBottom: '3px' }}>
                  💡 Espaço Totalmente Independente & Exclusivo:
                </strong>
                Ao criar este novo salão, todos os agendamentos, clientes, grade de horários, procedimentos,
                profissionais e robô de WhatsApp pertencerão unicamente ao seu estabelecimento. Você poderá adicionar
                outros usuários à sua equipe quando desejar!
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '14px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '5px' }}>
                    🏢 Nome do Salão / Estúdio: *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: Studio Bella Donna • Cabelo & Estética"
                    value={nomeNovoSalao}
                    onChange={(e) => setNomeNovoSalao(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '10px 14px',
                      background: '#1e293b',
                      border: '1px solid #334155',
                      borderRadius: '8px',
                      color: '#f8fafc',
                      fontSize: '13px',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '5px' }}>
                      👤 Nome do Responsável:
                    </label>
                    <input
                      type="text"
                      placeholder="Ex: Josafá Santos"
                      value={responsavelNovo}
                      onChange={(e) => setResponsavelNovo(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '10px 14px',
                        background: '#1e293b',
                        border: '1px solid #334155',
                        borderRadius: '8px',
                        color: '#f8fafc',
                        fontSize: '13px',
                        boxSizing: 'border-box',
                      }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '5px' }}>
                      📞 WhatsApp do Salão:
                    </label>
                    <input
                      type="text"
                      placeholder="Ex: (66) 99723-5560"
                      value={telefoneNovo}
                      onChange={(e) => setTelefoneNovo(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '10px 14px',
                        background: '#1e293b',
                        border: '1px solid #334155',
                        borderRadius: '8px',
                        color: '#f8fafc',
                        fontSize: '13px',
                        boxSizing: 'border-box',
                      }}
                    />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '5px' }}>
                      📍 Cidade & Estado:
                    </label>
                    <input
                      type="text"
                      placeholder="Ex: Tangará da Serra - MT"
                      value={cidadeNova}
                      onChange={(e) => setCidadeNova(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '10px 14px',
                        background: '#1e293b',
                        border: '1px solid #334155',
                        borderRadius: '8px',
                        color: '#f8fafc',
                        fontSize: '13px',
                        boxSizing: 'border-box',
                      }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '5px' }}>
                      ✨ Slogan do Salão:
                    </label>
                    <input
                      type="text"
                      placeholder="Ex: Cuidando da sua beleza com amor"
                      value={sloganNovo}
                      onChange={(e) => setSloganNovo(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '10px 14px',
                        background: '#1e293b',
                        border: '1px solid #334155',
                        borderRadius: '8px',
                        color: '#f8fafc',
                        fontSize: '13px',
                        boxSizing: 'border-box',
                      }}
                    />
                  </div>
                </div>
              </div>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'flex-end',
                  gap: '12px',
                  marginTop: '22px',
                  borderTop: '1px solid #1e293b',
                  paddingTop: '16px',
                }}
              >
                <button
                  type="submit"
                  disabled={loading}
                  style={{
                    background: 'linear-gradient(135deg, #ec4899 0%, #8b5cf6 100%)',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '10px',
                    padding: '11px 22px',
                    fontSize: '13.5px',
                    fontWeight: 800,
                    cursor: 'pointer',
                    boxShadow: '0 4px 15px rgba(236, 72, 153, 0.4)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                  }}
                >
                  <span>🚀</span> Criar e Acessar Meu Salão
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Rodapé Institucional */}
        <div
          style={{
            padding: '12px 26px',
            background: 'rgba(15, 23, 42, 0.8)',
            borderTop: '1px solid rgba(255, 255, 255, 0.05)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: '11.5px',
            color: '#64748b',
          }}
        >
          <span>Desenvolvido sob medida por <strong>JSA Soluções Tecnológicas © 2026</strong></span>
          <span>Tecnologia Multi-Tenant Isolada</span>
        </div>
      </div>
    </div>
  );
}
