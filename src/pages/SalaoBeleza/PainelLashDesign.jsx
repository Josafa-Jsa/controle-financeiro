// src/pages/SalaoBeleza/PainelLashDesign.jsx
/**
 * PAINEL INTEGRADO: ESTÉTICA DE CÍLIOS & LASH DESIGNER
 * Prontuário Digital, Ficha de Anamnese Ocular, Mapping Técnico,
 * Controle de Retorno (15-21 dias), Validade de Adesivos (Colas),
 * Pacotes de Sessões e Link na Bio.
 * JSA Soluções Tecnológicas © 2026
 */

import React, { useState, useEffect, useMemo } from 'react';
import { toast } from 'react-toastify';
import {
  listarAnamnesesSalao,
  excluirAnamneseSalao,
  listarInsumosColasSalao,
  salvarInsumoColaSalao,
  excluirInsumoColaSalao,
  listarPacotesSessoesSalao,
  salvarPacoteSessoesSalao,
  consumirSessaoPacote,
  excluirPacoteSessoesSalao,
  obterClientesParaRetorno,
  gerarMensagemWhatsAppRetorno,
  gerarMensagemPosAtendimentoLash,
  ESTILOS_MAPPING,
} from '../../services/salaoBelezaService';
import ModalAnamneseLash from './ModalAnamneseLash';
import ModalAgendamentoOnlineBio from './ModalAgendamentoOnlineBio';
import ModalConfirmacaoSalao from './ModalConfirmacaoSalao';

export default function PainelLashDesign({ salaoId, salao, configSalao }) {
  const [subAba, setSubAba] = useState('anamnese'); // 'anamnese' | 'retornos' | 'estoque' | 'pacotes' | 'bio'

  // Estados de Prontuário & Anamnese
  const [fichas, setFichas] = useState([]);
  const [termoBuscaAnamnese, setTermoBuscaAnamnese] = useState('');
  const [modalAnamneseAberto, setModalAnamneseAberto] = useState(false);
  const [fichaParaEditar, setFichaParaEditar] = useState(null);

  // Estados de Controle de Retorno & CRM
  const [dadosRetorno, setDadosRetorno] = useState({
    retornoIdeal: [],
    atencaoLimite: [],
    inativas: [],
    perdidas: [],
  });
  const [filtroRegua, setFiltroRegua] = useState('retornoIdeal'); // 'retornoIdeal' | 'atencaoLimite' | 'inativas' | 'perdidas'

  // Estados de Insumos & Colas
  const [insumos, setInsumos] = useState([]);
  const [modalNovoInsumoAberto, setModalNovoInsumoAberto] = useState(false);
  const [formInsumo, setFormInsumo] = useState({
    nome: '',
    tipo: 'adesivo_cola',
    lote: '',
    dataAbertura: new Date().toISOString().slice(0, 10),
    validadeDiasAberto: 45,
    quantidadeEstoque: 1,
    estoqueMinimo: 2,
    temperaturaIdeal: '20°C a 24°C',
    umidadeIdeal: '45% a 65%',
    tempoSecagem: '0.5s a 1s',
    observacoes: '',
  });

  // Estados de Pacotes & Sessões
  const [pacotes, setPacotes] = useState([]);
  const [modalNovoPacoteAberto, setModalNovoPacoteAberto] = useState(false);
  const [formPacote, setFormPacote] = useState({
    clienteNome: '',
    clienteTelefone: '',
    nomePacote: 'Combo Lash VIP (1 Aplicação + 2 Manutenções)',
    totalSessoes: 3,
    valorTotal: 310,
    validadeMeses: 2,
  });

  // Modal Link na Bio
  const [modalBioAberto, setModalBioAberto] = useState(false);

  // Modal de Confirmação
  const [modalConfirmacao, setModalConfirmacao] = useState({
    isOpen: false,
    titulo: '',
    mensagem: '',
    onConfirmar: null,
  });

  // Recarregar dados do painel Lash
  const recarregarDados = () => {
    try {
      const anam = listarAnamnesesSalao(salaoId);
      setFichas(anam);

      const ret = obterClientesParaRetorno(salaoId);
      setDadosRetorno(ret);

      const ins = listarInsumosColasSalao(salaoId);
      setInsumos(ins);

      const pac = listarPacotesSessoesSalao(salaoId);
      setPacotes(pac);
    } catch (err) {
      console.error('Erro ao carregar dados Lash Design:', err);
    }
  };

  useEffect(() => {
    recarregarDados();
  }, [salaoId]);

  useEffect(() => {
    const handleAnamnese = () => recarregarDados();
    window.addEventListener('salao_anamnese_alterada', handleAnamnese);
    window.addEventListener('salao_insumos_alterados', handleAnamnese);
    window.addEventListener('salao_pacotes_alterados', handleAnamnese);
    return () => {
      window.removeEventListener('salao_anamnese_alterada', handleAnamnese);
      window.removeEventListener('salao_insumos_alterados', handleAnamnese);
      window.removeEventListener('salao_pacotes_alterados', handleAnamnese);
    };
  }, [salaoId]);

  // Fichas filtradas
  const fichasFiltradas = useMemo(() => {
    if (!termoBuscaAnamnese) return fichas;
    const q = termoBuscaAnamnese.toLowerCase();
    return fichas.filter(
      (f) =>
        f.clienteNome?.toLowerCase().includes(q) ||
        f.clienteTelefone?.toLowerCase().includes(q) ||
        f.tecnicaUtilizada?.toLowerCase().includes(q) ||
        f.estiloMapping?.toLowerCase().includes(q)
    );
  }, [fichas, termoBuscaAnamnese]);

  // Disparar WhatsApp para Cliente
  const handleDispararWhatsApp = (cliente, tipo) => {
    const telefoneLimpo = (cliente.clienteTelefone || '').replace(/\D/g, '');
    if (!telefoneLimpo) {
      toast.warning('Esta cliente não possui telefone cadastrado.');
      return;
    }
    const msg = gerarMensagemWhatsAppRetorno(cliente, tipo, configSalao);
    const url = `https://api.whatsapp.com/send?phone=55${telefoneLimpo}&text=${encodeURIComponent(msg)}`;
    window.open(url, '_blank');
  };

  // Salvar novo insumo
  const handleSalvarNovoInsumo = (e) => {
    e.preventDefault();
    if (!formInsumo.nome.trim()) {
      toast.warning('Informe o nome do insumo / adesivo.');
      return;
    }
    salvarInsumoColaSalao(salaoId, formInsumo);
    toast.success(`Insumo "${formInsumo.nome}" cadastrado com sucesso!`);
    setModalNovoInsumoAberto(false);
    setFormInsumo({
      nome: '',
      tipo: 'adesivo_cola',
      lote: '',
      dataAbertura: new Date().toISOString().slice(0, 10),
      validadeDiasAberto: 45,
      quantidadeEstoque: 1,
      estoqueMinimo: 2,
      temperaturaIdeal: '20°C a 24°C',
      umidadeIdeal: '45% a 65%',
      tempoSecagem: '0.5s a 1s',
      observacoes: '',
    });
    recarregarDados();
  };

  // Salvar novo pacote
  const handleSalvarNovoPacote = (e) => {
    e.preventDefault();
    if (!formPacote.clienteNome.trim()) {
      toast.warning('Informe o nome da cliente.');
      return;
    }
    salvarPacoteSessoesSalao(salaoId, formPacote);
    toast.success(`Pacote para "${formPacote.clienteNome}" criado com sucesso!`);
    setModalNovoPacoteAberto(false);
    setFormPacote({
      clienteNome: '',
      clienteTelefone: '',
      nomePacote: 'Combo Lash VIP (1 Aplicação + 2 Manutenções)',
      totalSessoes: 3,
      valorTotal: 310,
      validadeMeses: 2,
    });
    recarregarDados();
  };

  // Consumir sessão de pacote
  const handleConsumirSessao = (p) => {
    setModalConfirmacao({
      isOpen: true,
      titulo: 'Debitar Sessão de Cílios do Pacote',
      mensagem: `Confirma a realização e baixa de 1 sessão para "${p.clienteNome}"? Saldo atual: ${p.sessoesRestantes} restante(s).`,
      onConfirmar: () => {
        try {
          consumirSessaoPacote(salaoId, p.id, {
            servico: 'Manutenção de Cílios Realizada',
            data: new Date().toISOString().slice(0, 10),
          });
          toast.success(`1 sessão debitada com sucesso! Restam ${p.sessoesRestantes - 1} sessão(ões).`);
          recarregarDados();
        } catch (err) {
          toast.error(err.message || 'Erro ao debitar sessão.');
        }
      },
    });
  };

  return (
    <div className="painel-lash-design-container" style={{ animation: 'fadeIn 0.3s ease' }}>
      {/* Banner Superior Lash Design */}
      <div
        style={{
          padding: '18px 24px',
          borderRadius: '18px',
          background: 'linear-gradient(135deg, rgba(236, 72, 153, 0.15) 0%, rgba(139, 92, 246, 0.2) 100%)',
          border: '1.5px solid rgba(236, 72, 153, 0.4)',
          marginBottom: '20px',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '16px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div
            style={{
              width: '48px',
              height: '48px',
              borderRadius: '14px',
              background: 'linear-gradient(135deg, #ec4899 0%, #8b5cf6 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '26px',
              boxShadow: '0 4px 15px rgba(236, 72, 153, 0.4)',
            }}
          >
            👁️
          </div>
          <div>
            <h3 style={{ margin: 0, color: '#f8fafc', fontSize: '1.2rem', fontWeight: 800 }}>
              Módulo de Gestão: Estética de Cílios & Lash Design
            </h3>
            <p style={{ margin: 0, color: '#cbd5e1', fontSize: '0.82rem' }}>
              Prontuários com Mapping • Retornos de 15 a 21 dias • Validade de Adesivos • Pacotes & Link na Bio
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => {
              setFichaParaEditar(null);
              setModalAnamneseAberto(true);
            }}
            style={{
              padding: '9px 18px',
              borderRadius: '10px',
              border: 'none',
              background: 'linear-gradient(135deg, #ec4899 0%, #be185d 100%)',
              color: '#fff',
              fontSize: '0.85rem',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              boxShadow: '0 4px 14px rgba(236, 72, 153, 0.35)',
            }}
          >
            <span>+</span> Nova Ficha de Anamnese & Mapping
          </button>

          <button
            type="button"
            onClick={() => setModalBioAberto(true)}
            style={{
              padding: '9px 18px',
              borderRadius: '10px',
              border: '1.5px solid rgba(56, 189, 248, 0.4)',
              background: 'rgba(56, 189, 248, 0.15)',
              color: '#38bdf8',
              fontSize: '0.85rem',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <span>🔗</span> Link na Bio / Agendamento da Cliente
          </button>
        </div>
      </div>

      {/* Sub-Abas do Painel Lash */}
      <div
        style={{
          display: 'flex',
          gap: '10px',
          borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
          marginBottom: '20px',
          overflowX: 'auto',
          paddingBottom: '8px',
        }}
      >
        {[
          { id: 'anamnese', label: '📋 Prontuários & Mapping', count: fichas.length },
          { id: 'retornos', label: '🔁 Controle de Retorno (CRM)', count: dadosRetorno.retornoIdeal.length + dadosRetorno.atencaoLimite.length },
          { id: 'estoque', label: '🧴 Validade de Colas & Insumos', count: insumos.length },
          { id: 'pacotes', label: '🎁 Pacotes & Saldo de Sessões', count: pacotes.length },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSubAba(tab.id)}
            style={{
              padding: '10px 18px',
              borderRadius: '12px 12px 0 0',
              border: 'none',
              background: subAba === tab.id ? 'rgba(236, 72, 153, 0.18)' : 'transparent',
              borderBottom: subAba === tab.id ? '2px solid #ec4899' : '2px solid transparent',
              color: subAba === tab.id ? '#f472b6' : '#94a3b8',
              fontWeight: subAba === tab.id ? 700 : 500,
              fontSize: '0.9rem',
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              transition: 'all 0.2s',
            }}
          >
            {tab.label}
            {tab.count !== undefined && (
              <span
                style={{
                  fontSize: '0.72rem',
                  padding: '2px 8px',
                  borderRadius: '10px',
                  background: subAba === tab.id ? 'rgba(236, 72, 153, 0.35)' : 'rgba(255, 255, 255, 0.08)',
                  color: subAba === tab.id ? '#fff' : '#94a3b8',
                }}
              >
                {tab.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* SUB-ABA 1: PRONTUÁRIOS & ANAMNESE */}
      {subAba === 'anamnese' && (
        <div style={{ background: 'rgba(15, 23, 42, 0.6)', borderRadius: '16px', border: '1px solid rgba(255, 255, 255, 0.08)', padding: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '10px' }}>
            <input
              type="text"
              placeholder="Buscar por cliente, técnica, mapping..."
              value={termoBuscaAnamnese}
              onChange={(e) => setTermoBuscaAnamnese(e.target.value)}
              style={{
                padding: '9px 14px',
                borderRadius: '10px',
                background: 'rgba(30, 41, 59, 0.7)',
                border: '1px solid rgba(255, 255, 255, 0.12)',
                color: '#fff',
                fontSize: '0.85rem',
                width: '300px',
              }}
            />
            <span style={{ fontSize: '0.82rem', color: '#94a3b8' }}>
              Mostrando <strong>{fichasFiltradas.length}</strong> prontuário(s)
            </span>
          </div>

          {fichasFiltradas.length === 0 ? (
            <div style={{ padding: '40px', textAlign: 'center', color: '#64748b' }}>
              Nenhum prontuário de cílios cadastrado ainda. Clique em "+ Nova Ficha" para registrar o primeiro!
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem', textAlign: 'left' }}>
                <thead>
                  <tr style={{ background: 'rgba(30, 41, 59, 0.8)', borderBottom: '1px solid rgba(255, 255, 255, 0.1)' }}>
                    <th style={{ padding: '10px 12px', color: '#94a3b8' }}>Cliente / WhatsApp</th>
                    <th style={{ padding: '10px 12px', color: '#94a3b8' }}>Técnica</th>
                    <th style={{ padding: '10px 12px', color: '#94a3b8' }}>Mapping / Curvatura</th>
                    <th style={{ padding: '10px 12px', color: '#94a3b8' }}>Espessura / Tamanhos</th>
                    <th style={{ padding: '10px 12px', color: '#94a3b8' }}>Termo Assinado</th>
                    <th style={{ padding: '10px 12px', color: '#94a3b8' }}>Fotos</th>
                    <th style={{ padding: '10px 12px', color: '#94a3b8', textAlign: 'center' }}>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {fichasFiltradas.map((f, idx) => (
                    <tr
                      key={f.id || idx}
                      style={{
                        background: idx % 2 === 0 ? 'rgba(255, 255, 255, 0.02)' : 'transparent',
                        borderBottom: '1px solid rgba(255, 255, 255, 0.05)',
                      }}
                    >
                      <td style={{ padding: '10px 12px' }}>
                        <div style={{ color: '#f8fafc', fontWeight: 700 }}>{f.clienteNome}</div>
                        <div style={{ color: '#94a3b8', fontSize: '0.75rem' }}>{f.clienteTelefone || 'Sem telefone'}</div>
                      </td>
                      <td style={{ padding: '10px 12px', color: '#f472b6', fontWeight: 600 }}>
                        {f.tecnicaUtilizada || 'Cílios'}
                      </td>
                      <td style={{ padding: '10px 12px', color: '#cbd5e1' }}>
                        <span style={{ textTransform: 'capitalize', color: '#38bdf8', fontWeight: 700 }}>
                          {f.estiloMapping}
                        </span>{' '}
                        • Curvatura {f.curvatura}
                      </td>
                      <td style={{ padding: '10px 12px', color: '#94a3b8', fontSize: '0.8rem' }}>
                        {f.espessura} • {f.tamanhos?.slice(0, 30)}...
                      </td>
                      <td style={{ padding: '10px 12px' }}>
                        <span
                          style={{
                            padding: '3px 8px',
                            borderRadius: '6px',
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            background: f.termoAceito ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                            color: f.termoAceito ? '#34d399' : '#f87171',
                            border: `1px solid ${f.termoAceito ? 'rgba(16, 185, 129, 0.3)' : 'rgba(239, 68, 68, 0.3)'}`,
                          }}
                        >
                          {f.termoAceito ? '✓ Assinado' : 'Pendente'}
                        </span>
                      </td>
                      <td style={{ padding: '10px 12px' }}>
                        <span style={{ fontSize: '11px', color: '#cbd5e1' }}>
                          {f.fotoAntes || f.fotoDepois ? '📸 Com fotos' : '—'}
                        </span>
                      </td>
                      <td style={{ padding: '10px 12px', textAlign: 'center' }}>
                        <div style={{ display: 'flex', gap: '6px', justifyContent: 'center' }}>
                          <button
                            type="button"
                            onClick={() => {
                              setFichaParaEditar(f);
                              setModalAnamneseAberto(true);
                            }}
                            title="Editar Prontuário"
                            style={{
                              padding: '5px 10px',
                              borderRadius: '6px',
                              background: 'rgba(56, 189, 248, 0.15)',
                              border: '1px solid rgba(56, 189, 248, 0.3)',
                              color: '#38bdf8',
                              fontSize: '0.78rem',
                              fontWeight: 600,
                              cursor: 'pointer',
                            }}
                          >
                            👁️ Ver / Editar
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setModalConfirmacao({
                                isOpen: true,
                                titulo: 'Excluir Prontuário',
                                mensagem: `Deseja realmente excluir o prontuário de "${f.clienteNome}"?`,
                                onConfirmar: () => {
                                  excluirAnamneseSalao(salaoId, f.id);
                                  toast.info('Prontuário removido.');
                                  recarregarDados();
                                },
                              });
                            }}
                            title="Excluir Prontuário"
                            style={{
                              padding: '5px 8px',
                              borderRadius: '6px',
                              background: 'rgba(239, 68, 68, 0.15)',
                              border: '1px solid rgba(239, 68, 68, 0.3)',
                              color: '#f87171',
                              fontSize: '0.78rem',
                              cursor: 'pointer',
                            }}
                          >
                            🗑️
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* SUB-ABA 2: CONTROLE DE RETORNO & CRM LASH */}
      {subAba === 'retornos' && (
        <div style={{ background: 'rgba(15, 23, 42, 0.6)', borderRadius: '16px', border: '1px solid rgba(255, 255, 255, 0.08)', padding: '20px' }}>
          {/* Seletor da Régua de Relacionamento */}
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginBottom: '20px' }}>
            {[
              { id: 'retornoIdeal', label: '🟢 Manutenção Ideal (15 a 21 dias)', count: dadosRetorno.retornoIdeal.length, cor: '#10b981' },
              { id: 'atencaoLimite', label: '🟡 Limite de Prazo (22 a 29 dias)', count: dadosRetorno.atencaoLimite.length, cor: '#f59e0b' },
              { id: 'inativas', label: '🟠 Clientes Inativas (30 a 44 dias)', count: dadosRetorno.inativas.length, cor: '#f97316' },
              { id: 'perdidas', label: '🔴 Régua de Resgate (> 45 dias)', count: dadosRetorno.perdidas.length, cor: '#ef4444' },
            ].map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setFiltroRegua(r.id)}
                style={{
                  padding: '10px 16px',
                  borderRadius: '10px',
                  border: filtroRegua === r.id ? `2px solid ${r.cor}` : '1px solid rgba(255, 255, 255, 0.1)',
                  background: filtroRegua === r.id ? `${r.cor}22` : 'rgba(255, 255, 255, 0.04)',
                  color: filtroRegua === r.id ? '#fff' : '#cbd5e1',
                  fontWeight: filtroRegua === r.id ? 700 : 500,
                  fontSize: '0.85rem',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                }}
              >
                <span>{r.label}</span>
                <span style={{ background: r.cor, color: '#0f172a', fontSize: '0.72rem', fontWeight: 800, padding: '2px 7px', borderRadius: '10px' }}>
                  {r.count}
                </span>
              </button>
            ))}
          </div>

          {/* Lista de Clientes da Régua Selecionada */}
          {dadosRetorno[filtroRegua].length === 0 ? (
            <div style={{ padding: '40px', textAlign: 'center', color: '#64748b' }}>
              Nenhuma cliente nesta faixa no momento! Todas as clientes estão com retorno em dia.
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '14px' }}>
              {dadosRetorno[filtroRegua].map((c, idx) => (
                <div
                  key={idx}
                  style={{
                    padding: '16px',
                    borderRadius: '12px',
                    background: 'rgba(30, 41, 59, 0.6)',
                    border: '1px solid rgba(255, 255, 255, 0.08)',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: '12px',
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <strong style={{ color: '#f8fafc', fontSize: '0.95rem' }}>{c.clienteNome}</strong>
                      <span
                        style={{
                          fontSize: '0.72rem',
                          padding: '2px 8px',
                          borderRadius: '6px',
                          background: 'rgba(236, 72, 153, 0.2)',
                          color: '#f472b6',
                          fontWeight: 700,
                        }}
                      >
                        Há {c.diasDesdeUltimo} dias
                      </span>
                    </div>

                    <div style={{ fontSize: '0.78rem', color: '#94a3b8', marginTop: '6px' }}>
                      Último procedimento: <strong>{c.servico}</strong> com {c.profissional}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                      Data do atendimento: {c.data.split('-').reverse().join('/')}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDispararWhatsApp(c, filtroRegua === 'retornoIdeal' ? 'manutencao_ideal' : filtroRegua === 'atencaoLimite' ? 'atencao_limite' : 'reativacao')}
                    style={{
                      width: '100%',
                      padding: '8px 14px',
                      borderRadius: '8px',
                      background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                      border: 'none',
                      color: '#fff',
                      fontWeight: 700,
                      fontSize: '0.82rem',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '8px',
                      boxShadow: '0 2px 10px rgba(16, 185, 129, 0.3)',
                    }}
                  >
                    <span>💬</span> Enviar Lembrete no WhatsApp
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SUB-ABA 3: VALIDADE DE COLAS & ESTOQUE */}
      {subAba === 'estoque' && (
        <div style={{ background: 'rgba(15, 23, 42, 0.6)', borderRadius: '16px', border: '1px solid rgba(255, 255, 255, 0.08)', padding: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px', flexWrap: 'wrap', gap: '10px' }}>
            <div>
              <h4 style={{ margin: 0, color: '#f8fafc', fontSize: '1rem', fontWeight: 700 }}>
                Controle de Validade de Adesivos (Colas) & Fios
              </h4>
              <p style={{ margin: 0, color: '#94a3b8', fontSize: '0.8rem' }}>
                Adesivos abertos há mais de 45 dias perdem poder de polimerização e causam queda prematura de fios.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setModalNovoInsumoAberto(true)}
              style={{
                padding: '8px 16px',
                borderRadius: '10px',
                background: '#ec4899',
                border: 'none',
                color: '#fff',
                fontSize: '0.85rem',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              + Adicionar Frasco / Insumo
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '16px' }}>
            {insumos.map((item) => {
              const ehCola = item.tipo === 'adesivo_cola';
              const statusCor = item.statusValidade === 'vencido' ? '#ef4444' : item.statusValidade === 'atencao' ? '#f59e0b' : '#10b981';
              const statusTexto = item.statusValidade === 'vencido' ? '🔴 VENCIDA (> 45d)' : item.statusValidade === 'atencao' ? '🟡 ATENÇÃO' : '🟢 RETENÇÃO MÁXIMA';

              return (
                <div
                  key={item.id}
                  style={{
                    padding: '16px',
                    borderRadius: '14px',
                    background: 'rgba(30, 41, 59, 0.6)',
                    border: `1.5px solid ${ehCola ? statusCor : 'rgba(255, 255, 255, 0.1)'}`,
                    boxShadow: ehCola ? `0 4px 15px ${statusCor}22` : 'none',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
                    <strong style={{ color: '#f8fafc', fontSize: '0.92rem' }}>{item.nome}</strong>
                    {ehCola && (
                      <span style={{ fontSize: '0.7rem', fontWeight: 800, color: statusCor, padding: '2px 6px', borderRadius: '4px', background: `${statusCor}22` }}>
                        {statusTexto}
                      </span>
                    )}
                  </div>

                  {ehCola ? (
                    <div style={{ fontSize: '0.8rem', color: '#cbd5e1', lineHeight: '1.5', marginBottom: '12px' }}>
                      <div>Aberto em: <strong>{item.dataAbertura?.split('-').reverse().join('/')}</strong></div>
                      <div>Tempo em uso: <strong style={{ color: statusCor }}>{item.diasAberto} dias</strong> (Restam {item.diasRestantes} dias)</div>
                      {item.lote && <div>Lote: {item.lote}</div>}
                      {item.temperaturaIdeal && <div>Clima ideal: {item.temperaturaIdeal} • {item.umidadeIdeal}</div>}
                    </div>
                  ) : (
                    <div style={{ fontSize: '0.8rem', color: '#cbd5e1', lineHeight: '1.5', marginBottom: '12px' }}>
                      <div>Quantidade em estoque: <strong>{item.quantidadeEstoque} un</strong></div>
                      <div>Estoque mínimo de alerta: {item.estoqueMinimo} un</div>
                      {item.observacoes && <div>Obs: {item.observacoes}</div>}
                    </div>
                  )}

                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <button
                      type="button"
                      onClick={() => {
                        excluirInsumoColaSalao(salaoId, item.id);
                        toast.info('Item removido do estoque.');
                        recarregarDados();
                      }}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: '#f87171',
                        fontSize: '0.78rem',
                        cursor: 'pointer',
                      }}
                    >
                      🗑️ Excluir
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SUB-ABA 4: PACOTES & SALDO DE SESSÕES */}
      {subAba === 'pacotes' && (
        <div style={{ background: 'rgba(15, 23, 42, 0.6)', borderRadius: '16px', border: '1px solid rgba(255, 255, 255, 0.08)', padding: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px', flexWrap: 'wrap', gap: '10px' }}>
            <div>
              <h4 style={{ margin: 0, color: '#f8fafc', fontSize: '1rem', fontWeight: 700 }}>
                Gestão de Pacotes & Saldo de Sessões (Ex: 1 Aplicação + 2 Manutenções)
              </h4>
              <p style={{ margin: 0, color: '#94a3b8', fontSize: '0.8rem' }}>
                Venda planos fechados e debite as sessões com 1 clique a cada retorno da cliente.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setModalNovoPacoteAberto(true)}
              style={{
                padding: '8px 16px',
                borderRadius: '10px',
                background: '#10b981',
                border: 'none',
                color: '#fff',
                fontSize: '0.85rem',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              + Novo Pacote para Cliente
            </button>
          </div>

          {pacotes.length === 0 ? (
            <div style={{ padding: '40px', textAlign: 'center', color: '#64748b' }}>
              Nenhum pacote vendido no momento. Crie um pacote para fidelizar clientes!
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '16px' }}>
              {pacotes.map((p) => {
                const pctUsada = Math.round((p.sessoesUtilizadas / p.totalSessoes) * 100);
                return (
                  <div
                    key={p.id}
                    style={{
                      padding: '18px',
                      borderRadius: '14px',
                      background: 'rgba(30, 41, 59, 0.6)',
                      border: p.sessoesRestantes > 0 ? '1px solid rgba(16, 185, 129, 0.3)' : '1px solid rgba(255, 255, 255, 0.08)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
                      <div>
                        <strong style={{ color: '#f8fafc', fontSize: '1rem' }}>{p.clienteNome}</strong>
                        <div style={{ fontSize: '0.78rem', color: '#f472b6', fontWeight: 600 }}>{p.nomePacote}</div>
                      </div>
                      <span
                        style={{
                          fontSize: '0.72rem',
                          padding: '2px 8px',
                          borderRadius: '6px',
                          background: p.sessoesRestantes > 0 ? 'rgba(16, 185, 129, 0.2)' : 'rgba(100, 116, 139, 0.2)',
                          color: p.sessoesRestantes > 0 ? '#34d399' : '#94a3b8',
                          fontWeight: 700,
                        }}
                      >
                        {p.sessoesRestantes > 0 ? `${p.sessoesRestantes} restante(s)` : 'Concluído'}
                      </span>
                    </div>

                    {/* Barra de Progresso */}
                    <div style={{ margin: '12px 0 6px 0' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: '#cbd5e1', marginBottom: '4px' }}>
                        <span>Sessões Utilizadas: {p.sessoesUtilizadas} de {p.totalSessoes}</span>
                        <span>{pctUsada}%</span>
                      </div>
                      <div style={{ width: '100%', height: '8px', background: 'rgba(255, 255, 255, 0.1)', borderRadius: '10px', overflow: 'hidden' }}>
                        <div style={{ width: `${pctUsada}%`, height: '100%', background: '#10b981', borderRadius: '10px' }} />
                      </div>
                    </div>

                    <div style={{ fontSize: '0.78rem', color: '#94a3b8', marginBottom: '14px' }}>
                      Valor Pago: <strong>R$ {Number(p.valorTotal || 0).toFixed(2)}</strong> • Compra: {p.dataCompra?.split('-').reverse().join('/')}
                    </div>

                    <div style={{ display: 'flex', gap: '8px' }}>
                      {p.sessoesRestantes > 0 && (
                        <button
                          type="button"
                          onClick={() => handleConsumirSessao(p)}
                          style={{
                            flex: 1,
                            padding: '8px',
                            borderRadius: '8px',
                            background: '#10b981',
                            border: 'none',
                            color: '#0f172a',
                            fontWeight: 800,
                            fontSize: '0.8rem',
                            cursor: 'pointer',
                          }}
                        >
                          ✓ Debitar 1 Sessão
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          excluirPacoteSessoesSalao(salaoId, p.id);
                          toast.info('Pacote removido.');
                          recarregarDados();
                        }}
                        style={{
                          padding: '8px 12px',
                          borderRadius: '8px',
                          background: 'rgba(239, 68, 68, 0.15)',
                          border: '1px solid rgba(239, 68, 68, 0.3)',
                          color: '#f87171',
                          fontSize: '0.8rem',
                          cursor: 'pointer',
                        }}
                      >
                        🗑️
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Modal Prontuário & Anamnese */}
      <ModalAnamneseLash
        isOpen={modalAnamneseAberto}
        onClose={() => setModalAnamneseAberto(false)}
        onSucesso={() => {
          recarregarDados();
          setModalAnamneseAberto(false);
        }}
        fichaEdicao={fichaParaEditar}
        salaoId={salaoId}
        configSalao={configSalao}
      />

      {/* Modal Link na Bio / Agendamento da Cliente */}
      <ModalAgendamentoOnlineBio
        isOpen={modalBioAberto}
        onClose={() => setModalBioAberto(false)}
        salaoId={salaoId}
        salao={salao}
        configSalao={configSalao}
        ramosLiberados={['cilios']}
      />

      {/* Modal Novo Insumo / Cola */}
      {modalNovoInsumoAberto && (
        <div
          className="modal-overlay"
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(5, 7, 15, 0.85)',
            zIndex: 10000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
          }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: '480px',
              background: '#0d1222',
              borderRadius: '20px',
              border: '1px solid rgba(236, 72, 153, 0.4)',
              padding: '24px',
            }}
          >
            <h3 style={{ margin: '0 0 16px 0', color: '#f8fafc', fontSize: '1.1rem' }}>
              + Novo Frasco de Cola / Insumo Lash
            </h3>
            <form onSubmit={handleSalvarNovoInsumo} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', marginBottom: '4px' }}>
                  Nome do Insumo / Marca: *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Cola Sobelle Master Elite Black"
                  value={formInsumo.nome}
                  onChange={(e) => setFormInsumo({ ...formInsumo, nome: e.target.value })}
                  style={{ width: '100%', padding: '8px 12px', borderRadius: '8px', background: '#1e293b', border: '1px solid #334155', color: '#fff' }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', marginBottom: '4px' }}>
                    Tipo:
                  </label>
                  <select
                    value={formInsumo.tipo}
                    onChange={(e) => setFormInsumo({ ...formInsumo, tipo: e.target.value })}
                    style={{ width: '100%', padding: '8px', borderRadius: '8px', background: '#1e293b', border: '1px solid #334155', color: '#fff' }}
                  >
                    <option value="adesivo_cola">Adesivo / Cola</option>
                    <option value="fios">Caixa de Fios</option>
                    <option value="descartavel">Descartáveis / Pads</option>
                    <option value="outro">Outro Insumo</option>
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', marginBottom: '4px' }}>
                    Data de Abertura:
                  </label>
                  <input
                    type="date"
                    value={formInsumo.dataAbertura}
                    onChange={(e) => setFormInsumo({ ...formInsumo, dataAbertura: e.target.value })}
                    style={{ width: '100%', padding: '8px', borderRadius: '8px', background: '#1e293b', border: '1px solid #334155', color: '#fff' }}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', marginBottom: '4px' }}>
                  Lote / Observações:
                </label>
                <input
                  type="text"
                  placeholder="Lote EL-2026-B8"
                  value={formInsumo.lote}
                  onChange={(e) => setFormInsumo({ ...formInsumo, lote: e.target.value })}
                  style={{ width: '100%', padding: '8px 12px', borderRadius: '8px', background: '#1e293b', border: '1px solid #334155', color: '#fff' }}
                />
              </div>

              <div style={{ display: 'flex', gap: '10px', marginTop: '12px', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  onClick={() => setModalNovoInsumoAberto(false)}
                  style={{ padding: '8px 14px', borderRadius: '8px', background: '#334155', color: '#cbd5e1', border: 'none', cursor: 'pointer' }}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  style={{ padding: '8px 18px', borderRadius: '8px', background: '#ec4899', color: '#fff', border: 'none', fontWeight: 700, cursor: 'pointer' }}
                >
                  Salvar Insumo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Novo Pacote */}
      {modalNovoPacoteAberto && (
        <div
          className="modal-overlay"
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(5, 7, 15, 0.85)',
            zIndex: 10000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
          }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: '480px',
              background: '#0d1222',
              borderRadius: '20px',
              border: '1px solid rgba(16, 185, 129, 0.4)',
              padding: '24px',
            }}
          >
            <h3 style={{ margin: '0 0 16px 0', color: '#f8fafc', fontSize: '1.1rem' }}>
              + Novo Pacote de Sessões para Cliente
            </h3>
            <form onSubmit={handleSalvarNovoPacote} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', marginBottom: '4px' }}>
                  Nome da Cliente: *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Nome completo da cliente"
                  value={formPacote.clienteNome}
                  onChange={(e) => setFormPacote({ ...formPacote, clienteNome: e.target.value })}
                  style={{ width: '100%', padding: '8px 12px', borderRadius: '8px', background: '#1e293b', border: '1px solid #334155', color: '#fff' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', marginBottom: '4px' }}>
                  WhatsApp:
                </label>
                <input
                  type="text"
                  placeholder="(66) 99999-0000"
                  value={formPacote.clienteTelefone}
                  onChange={(e) => setFormPacote({ ...formPacote, clienteTelefone: e.target.value })}
                  style={{ width: '100%', padding: '8px 12px', borderRadius: '8px', background: '#1e293b', border: '1px solid #334155', color: '#fff' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', marginBottom: '4px' }}>
                  Nome do Pacote / Plano:
                </label>
                <input
                  type="text"
                  value={formPacote.nomePacote}
                  onChange={(e) => setFormPacote({ ...formPacote, nomePacote: e.target.value })}
                  style={{ width: '100%', padding: '8px 12px', borderRadius: '8px', background: '#1e293b', border: '1px solid #334155', color: '#fff' }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', marginBottom: '4px' }}>
                    Total de Sessões:
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="12"
                    value={formPacote.totalSessoes}
                    onChange={(e) => setFormPacote({ ...formPacote, totalSessoes: e.target.value })}
                    style={{ width: '100%', padding: '8px', borderRadius: '8px', background: '#1e293b', border: '1px solid #334155', color: '#fff' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', marginBottom: '4px' }}>
                    Valor Total (R$):
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={formPacote.valorTotal}
                    onChange={(e) => setFormPacote({ ...formPacote, valorTotal: e.target.value })}
                    style={{ width: '100%', padding: '8px', borderRadius: '8px', background: '#1e293b', border: '1px solid #334155', color: '#fff' }}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', gap: '10px', marginTop: '12px', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  onClick={() => setModalNovoPacoteAberto(false)}
                  style={{ padding: '8px 14px', borderRadius: '8px', background: '#334155', color: '#cbd5e1', border: 'none', cursor: 'pointer' }}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  style={{ padding: '8px 18px', borderRadius: '8px', background: '#10b981', color: '#fff', border: 'none', fontWeight: 700, cursor: 'pointer' }}
                >
                  Criar Pacote
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Confirmacao */}
      <ModalConfirmacaoSalao
        isOpen={modalConfirmacao.isOpen}
        onClose={() => setModalConfirmacao((prev) => ({ ...prev, isOpen: false }))}
        onConfirmar={() => {
          if (modalConfirmacao.onConfirmar) modalConfirmacao.onConfirmar();
          setModalConfirmacao((prev) => ({ ...prev, isOpen: false }));
        }}
        titulo={modalConfirmacao.titulo}
        mensagem={modalConfirmacao.mensagem}
        tipo="perigo"
      />
    </div>
  );
}
