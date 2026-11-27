// src/pages/SalaoBeleza/PainelBotoxHarmonizacao.jsx
/**
 * PAINEL INTEGRADO: BOTOX & HARMONIZAÇÃO FACIAL (PROCEDIMENTOS INJETÁVEIS)
 * Prontuário de Injetáveis, Mapeamento de Regiões Faciais, Registro de Lote/Validade,
 * Unidades Aplicadas (UI), Termo de Consentimento e Alerta de Retoque em 15 Dias.
 * JSA Soluções Tecnológicas © 2026
 */

import React, { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import {
  listarAnamnesesBotoxSalao,
  salvarAnamneseBotoxSalao,
  excluirAnamneseBotoxSalao,
} from '../../services/salaoBelezaService';

export default function PainelBotoxHarmonizacao({ salaoId, salao, configSalao }) {
  const [fichas, setFichas] = useState([]);
  const [filtroBusca, setFiltroBusca] = useState('');
  const [modalAberto, setModalAberto] = useState(false);
  const [fichaEdicao, setFichaEdicao] = useState(null);

  // Formulário do Prontuário de Botox
  const [clienteNome, setClienteNome] = useState('');
  const [clienteTelefone, setClienteTelefone] = useState('');
  const [procedimento, setProcedimento] = useState('Aplicação de Toxina Botulínica (3 Regiões)');
  const [marcaToxina, setMarcaToxina] = useState('Botox Allergan (100U)');
  const [loteToxina, setLoteToxina] = useState('');
  const [unidadesAplicadas, setUnidadesAplicadas] = useState(50);
  const [regioesSelecionadas, setRegioesSelecionadas] = useState(['Frontal (Testa)', 'Glabela', 'Pés de Galinha']);
  const [dataAplicacao, setDataAplicacao] = useState(new Date().toISOString().slice(0, 10));
  const [observacoes, setObservacoes] = useState('');
  const [contraindicacoes, setContraindicacoes] = useState('Sem contraindicações ou histórico alérgico relatado.');

  const recarregar = () => {
    const list = listarAnamnesesBotoxSalao(salaoId);
    setFichas(list);
  };

  useEffect(() => {
    recarregar();
  }, [salaoId]);

  const abrirModalNovaFicha = () => {
    setFichaEdicao(null);
    setClienteNome('');
    setClienteTelefone('');
    setProcedimento('Aplicação de Toxina Botulínica (3 Regiões)');
    setMarcaToxina('Botox Allergan (100U)');
    setLoteToxina(`LOTE-${Date.now().toString().slice(-6)}`);
    setUnidadesAplicadas(50);
    setRegioesSelecionadas(['Frontal (Testa)', 'Glabela', 'Pés de Galinha']);
    setDataAplicacao(new Date().toISOString().slice(0, 10));
    setObservacoes('');
    setContraindicacoes('Sem contraindicações ou histórico alérgico relatado.');
    setModalAberto(true);
  };

  const abrirModalEditar = (f) => {
    setFichaEdicao(f);
    setClienteNome(f.clienteNome || '');
    setClienteTelefone(f.clienteTelefone || '');
    setProcedimento(f.procedimento || 'Aplicação de Toxina Botulínica');
    setMarcaToxina(f.marcaToxina || 'Botox Allergan');
    setLoteToxina(f.loteToxina || '');
    setUnidadesAplicadas(f.unidadesAplicadas || 50);
    setRegioesSelecionadas(f.regioes || []);
    setDataAplicacao(f.dataAplicacao || new Date().toISOString().slice(0, 10));
    setObservacoes(f.observacoes || '');
    setContraindicacoes(f.contraindicacoes || '');
    setModalAberto(true);
  };

  const handleSalvarFicha = (e) => {
    e.preventDefault();
    if (!clienteNome.trim()) {
      toast.warn('Informe o nome da paciente.');
      return;
    }

    const dAplic = new Date(dataAplicacao);
    const dRetorno = new Date(dAplic);
    dRetorno.setDate(dRetorno.getDate() + 15); // Retorno padrão em 15 dias

    const novaFicha = {
      ...(fichaEdicao || {}),
      clienteNome: clienteNome.trim(),
      clienteTelefone: clienteTelefone.trim(),
      procedimento,
      marcaToxina,
      loteToxina,
      unidadesAplicadas: Number(unidadesAplicadas) || 0,
      regioes: regioesSelecionadas,
      dataAplicacao,
      dataRetornoSugerido: dRetorno.toISOString().slice(0, 10),
      observacoes,
      contraindicacoes,
      retornoRealizado: fichaEdicao?.retornoRealizado || false,
    };

    salvarAnamneseBotoxSalao(novaFicha, salaoId);
    toast.success('Prontuário de Botox salvo com sucesso!');
    setModalAberto(false);
    recarregar();
  };

  const handleExcluir = (id) => {
    if (window.confirm('Tem certeza que deseja excluir este prontuário?')) {
      excluirAnamneseBotoxSalao(id, salaoId);
      toast.info('Prontuário removido.');
      recarregar();
    }
  };

  const handleToggleRetorno = (f) => {
    const atualizada = { ...f, retornoRealizado: !f.retornoRealizado };
    salvarAnamneseBotoxSalao(atualizada, salaoId);
    toast.success(atualizada.retornoRealizado ? 'Retorno de 15 dias marcado como Realizado!' : 'Status de retorno atualizado.');
    recarregar();
  };

  const handleEnviarWppRetorno = (f) => {
    const dFmt = (f.dataRetornoSugerido || '').split('-').reverse().join('/');
    const msg = encodeURIComponent(
      `Olá, *${f.clienteNome}*! Tudo bem? ✨\n\nAqui é do *${configSalao?.nomeSalao || 'Studio de Harmonização'}*! Estamos entrando em contato para lembrar da sua *Avaliação de Retorno de 15 Dias* do seu Botox, prevista para *${dFmt}*.\n\nEsse retorno é indispensável para avaliarmos a simetria da aplicação e conferirmos o resultado impecável do seu procedimento! 🥰\n\nPodemos confirmar o seu horário?`
    );
    const tel = (f.clienteTelefone || '').replace(/\D/g, '');
    window.open(`https://wa.me/55${tel}?text=${msg}`, '_blank');
  };

  const toggleRegiao = (r) => {
    if (regioesSelecionadas.includes(r)) {
      setRegioesSelecionadas(regioesSelecionadas.filter((item) => item !== r));
    } else {
      setRegioesSelecionadas([...regioesSelecionadas, r]);
    }
  };

  const fichasFiltradas = fichas.filter((f) => {
    const termo = filtroBusca.toLowerCase();
    return (
      (f.clienteNome || '').toLowerCase().includes(termo) ||
      (f.procedimento || '').toLowerCase().includes(termo) ||
      (f.marcaToxina || '').toLowerCase().includes(termo)
    );
  });

  const totalUnidades = fichas.reduce((acc, f) => acc + (Number(f.unidadesAplicadas) || 0), 0);
  const retornosPendentes = fichas.filter((f) => !f.retornoRealizado).length;

  return (
    <div style={{ marginTop: '16px' }}>
      {/* Banner de Especialidade Botox */}
      <div
        style={{
          background: 'linear-gradient(135deg, rgba(139, 92, 246, 0.2) 0%, rgba(30, 27, 75, 0.8) 100%)',
          border: '1.5px solid rgba(139, 92, 246, 0.45)',
          borderRadius: '16px',
          padding: '20px 24px',
          marginBottom: '20px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '16px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <div
            style={{
              width: '56px',
              height: '56px',
              borderRadius: '16px',
              background: 'linear-gradient(135deg, #8b5cf6 0%, #ec4899 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '28px',
              boxShadow: '0 8px 24px rgba(139, 92, 246, 0.4)',
            }}
          >
            💉
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.35rem', fontWeight: 800, color: '#f8fafc' }}>
              Botox & Harmonização Facial
            </h2>
            <p style={{ margin: '4px 0 0', fontSize: '0.85rem', color: '#c4b5fd' }}>
              Prontuário de Injetáveis, Mapeamento de Pontos, Rastreabilidade de Lotes e Controle de Retoque em 15 Dias.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={abrirModalNovaFicha}
          style={{
            background: 'linear-gradient(135deg, #8b5cf6 0%, #7c3aed 100%)',
            border: 'none',
            color: '#fff',
            borderRadius: '12px',
            padding: '12px 20px',
            fontWeight: 800,
            fontSize: '0.92rem',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            boxShadow: '0 4px 16px rgba(139, 92, 246, 0.4)',
          }}
        >
          <span>➕</span> Nova Aplicação / Avaliação
        </button>
      </div>

      {/* Cards de Métricas */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px', marginBottom: '20px' }}>
        <div style={{ background: 'rgba(15, 23, 42, 0.8)', border: '1px solid rgba(139, 92, 246, 0.3)', borderRadius: '12px', padding: '14px 18px' }}>
          <span style={{ fontSize: '0.75rem', color: '#a78bfa', textTransform: 'uppercase', fontWeight: 700 }}>Total de Pacientes</span>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#f8fafc', marginTop: '4px' }}>{fichas.length}</div>
        </div>

        <div style={{ background: 'rgba(15, 23, 42, 0.8)', border: '1px solid rgba(245, 158, 11, 0.3)', borderRadius: '12px', padding: '14px 18px' }}>
          <span style={{ fontSize: '0.75rem', color: '#fbbf24', textTransform: 'uppercase', fontWeight: 700 }}>Retornos Pendentes (15 Dias)</span>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#f59e0b', marginTop: '4px' }}>{retornosPendentes}</div>
        </div>

        <div style={{ background: 'rgba(15, 23, 42, 0.8)', border: '1px solid rgba(56, 189, 248, 0.3)', borderRadius: '12px', padding: '14px 18px' }}>
          <span style={{ fontSize: '0.75rem', color: '#38bdf8', textTransform: 'uppercase', fontWeight: 700 }}>Unidades Aplicadas (UI)</span>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#38bdf8', marginTop: '4px' }}>{totalUnidades} UI</div>
        </div>
      </div>

      {/* Barra de Pesquisa */}
      <div style={{ marginBottom: '16px' }}>
        <input
          type="text"
          placeholder="🔍 Buscar paciente por nome, procedimento ou lote..."
          value={filtroBusca}
          onChange={(e) => setFiltroBusca(e.target.value)}
          style={{
            width: '100%',
            padding: '12px 16px',
            background: 'rgba(15, 23, 42, 0.8)',
            border: '1px solid rgba(139, 92, 246, 0.3)',
            borderRadius: '12px',
            color: '#f8fafc',
            fontSize: '0.9rem',
            boxSizing: 'border-box',
          }}
        />
      </div>

      {/* Grid de Prontuários */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: '16px' }}>
        {fichasFiltradas.map((f) => {
          const dAplic = (f.dataAplicacao || '').split('-').reverse().join('/');
          const dRetorno = (f.dataRetornoSugerido || '').split('-').reverse().join('/');

          return (
            <div
              key={f.id}
              style={{
                background: 'rgba(15, 23, 42, 0.85)',
                border: f.retornoRealizado ? '1.5px solid rgba(16, 185, 129, 0.4)' : '1.5px solid rgba(139, 92, 246, 0.35)',
                borderRadius: '14px',
                padding: '16px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: '12px',
              }}
            >
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
                  <div>
                    <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: '#f8fafc' }}>
                      {f.clienteNome}
                    </h3>
                    <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>📞 {f.clienteTelefone || 'Sem telefone'}</span>
                  </div>
                  <span
                    style={{
                      fontSize: '0.72rem',
                      fontWeight: 800,
                      padding: '3px 8px',
                      borderRadius: '8px',
                      background: f.retornoRealizado ? 'rgba(16, 185, 129, 0.2)' : 'rgba(245, 158, 11, 0.2)',
                      color: f.retornoRealizado ? '#34d399' : '#fbbf24',
                      border: f.retornoRealizado ? '1px solid #10b981' : '1px solid #f59e0b',
                    }}
                  >
                    {f.retornoRealizado ? '✓ Retorno Realizado' : '⏳ Retorno 15 Dias Pendente'}
                  </span>
                </div>

                <div style={{ fontSize: '0.82rem', color: '#c4b5fd', fontWeight: 700, marginBottom: '6px' }}>
                  💉 {f.procedimento}
                </div>

                <div style={{ background: 'rgba(0, 0, 0, 0.3)', borderRadius: '8px', padding: '10px', fontSize: '0.78rem', color: '#cbd5e1', lineHeight: '1.4' }}>
                  <div><strong>Toxina / Produto:</strong> {f.marcaToxina} • <strong>Lote:</strong> {f.loteToxina}</div>
                  <div><strong>Dose Aplicada:</strong> {f.unidadesAplicadas} UI</div>
                  <div><strong>Data Aplicação:</strong> {dAplic} • <strong>Retorno Sugerido:</strong> {dRetorno}</div>
                  {Array.isArray(f.regioes) && f.regioes.length > 0 && (
                    <div style={{ marginTop: '6px', display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                      {f.regioes.map((reg) => (
                        <span key={reg} style={{ background: 'rgba(139, 92, 246, 0.3)', padding: '2px 6px', borderRadius: '4px', fontSize: '10px', color: '#e9d5ff' }}>
                          {reg}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {f.observacoes && (
                  <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: '6px', fontStyle: 'italic' }}>
                    Obs: {f.observacoes}
                  </div>
                )}
              </div>

              {/* Botões de Ação do Prontuário */}
              <div style={{ display: 'flex', gap: '8px', borderTop: '1px solid rgba(255, 255, 255, 0.08)', paddingTop: '10px' }}>
                <button
                  type="button"
                  onClick={() => handleToggleRetorno(f)}
                  style={{
                    flex: 1,
                    padding: '7px',
                    borderRadius: '8px',
                    background: f.retornoRealizado ? 'rgba(100, 116, 139, 0.2)' : 'rgba(16, 185, 129, 0.2)',
                    border: f.retornoRealizado ? '1px solid #64748b' : '1px solid #10b981',
                    color: f.retornoRealizado ? '#cbd5e1' : '#34d399',
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {f.retornoRealizado ? 'Desmarcar Retorno' : '✓ Concluir Retorno'}
                </button>

                {f.clienteTelefone && (
                  <button
                    type="button"
                    onClick={() => handleEnviarWppRetorno(f)}
                    style={{
                      padding: '7px 10px',
                      borderRadius: '8px',
                      background: 'rgba(37, 211, 102, 0.15)',
                      border: '1px solid #25d366',
                      color: '#25d366',
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                    title="Enviar Lembrete de Retorno no WhatsApp"
                  >
                    💬 WhatsApp
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => abrirModalEditar(f)}
                  style={{
                    padding: '7px 10px',
                    borderRadius: '8px',
                    background: 'rgba(56, 189, 248, 0.15)',
                    border: '1px solid #38bdf8',
                    color: '#38bdf8',
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                  title="Editar"
                >
                  ✏️
                </button>

                <button
                  type="button"
                  onClick={() => handleExcluir(f.id)}
                  style={{
                    padding: '7px 10px',
                    borderRadius: '8px',
                    background: 'rgba(239, 68, 68, 0.15)',
                    border: '1px solid #ef4444',
                    color: '#f87171',
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                  title="Excluir"
                >
                  🗑️
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {fichasFiltradas.length === 0 && (
        <div style={{ textAlign: 'center', padding: '40px 20px', color: '#94a3b8' }}>
          Nenhum prontuário de Botox encontrado. Clique em "+ Nova Aplicação / Avaliação" para cadastrar.
        </div>
      )}

      {/* Modal Formulário de Botox */}
      {modalAberto && (
        <div
          className="modal-overlay"
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(5, 7, 15, 0.88)',
            backdropFilter: 'blur(8px)',
            zIndex: 10000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
          }}
        >
          <div
            style={{
              background: '#0f172a',
              border: '1.5px solid rgba(139, 92, 246, 0.5)',
              borderRadius: '20px',
              maxWidth: '560px',
              width: '100%',
              maxHeight: '90vh',
              overflowY: 'auto',
              padding: '24px',
              boxShadow: '0 20px 40px rgba(0, 0, 0, 0.6)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h3 style={{ margin: 0, color: '#f8fafc', fontSize: '1.15rem', fontWeight: 800 }}>
                {fichaEdicao ? '✏️ Editar Prontuário de Botox' : '💉 Novo Prontuário de Injetáveis'}
              </h3>
              <button
                type="button"
                onClick={() => setModalAberto(false)}
                style={{ background: 'transparent', border: 'none', color: '#94a3b8', fontSize: '18px', cursor: 'pointer' }}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSalvarFicha}>
              <div style={{ marginBottom: '12px' }}>
                <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', fontWeight: 700, marginBottom: '4px' }}>
                  Nome da Paciente: *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Mariana Duarte"
                  value={clienteNome}
                  onChange={(e) => setClienteNome(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: '8px',
                    background: '#1e293b',
                    border: '1px solid #334155',
                    color: '#fff',
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', fontWeight: 700, marginBottom: '4px' }}>
                    WhatsApp:
                  </label>
                  <input
                    type="text"
                    placeholder="(66) 99999-0000"
                    value={clienteTelefone}
                    onChange={(e) => setClienteTelefone(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '10px 12px',
                      borderRadius: '8px',
                      background: '#1e293b',
                      border: '1px solid #334155',
                      color: '#fff',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', fontWeight: 700, marginBottom: '4px' }}>
                    Data da Aplicação:
                  </label>
                  <input
                    type="date"
                    value={dataAplicacao}
                    onChange={(e) => setDataAplicacao(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '10px 12px',
                      borderRadius: '8px',
                      background: '#1e293b',
                      border: '1px solid #334155',
                      color: '#fff',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', fontWeight: 700, marginBottom: '4px' }}>
                    Toxina / Marca:
                  </label>
                  <select
                    value={marcaToxina}
                    onChange={(e) => setMarcaToxina(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '10px 12px',
                      borderRadius: '8px',
                      background: '#1e293b',
                      border: '1px solid #334155',
                      color: '#fff',
                      boxSizing: 'border-box',
                    }}
                  >
                    <option value="Botox Allergan (100U)">Botox Allergan (100U)</option>
                    <option value="Dysport Galderma (300U)">Dysport Galderma (300U)</option>
                    <option value="Xeomin Merz (100U)">Xeomin Merz (100U)</option>
                    <option value="Botulift (100U)">Botulift (100U)</option>
                    <option value="Ácido Hialurônico Juvederm (1ml)">Ácido Hialurônico Juvederm (1ml)</option>
                    <option value="Radiesse Bioestimulador">Radiesse Bioestimulador</option>
                  </select>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', fontWeight: 700, marginBottom: '4px' }}>
                    Dose (Unidades UI):
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="300"
                    value={unidadesAplicadas}
                    onChange={(e) => setUnidadesAplicadas(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '10px 12px',
                      borderRadius: '8px',
                      background: '#1e293b',
                      border: '1px solid #334155',
                      color: '#fff',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>
              </div>

              <div style={{ marginBottom: '12px' }}>
                <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', fontWeight: 700, marginBottom: '4px' }}>
                  Lote do Produto / Frasco:
                </label>
                <input
                  type="text"
                  placeholder="Ex: C8923-2026"
                  value={loteToxina}
                  onChange={(e) => setLoteToxina(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: '8px',
                    background: '#1e293b',
                    border: '1px solid #334155',
                    color: '#fff',
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              {/* Mapeamento de Regiões */}
              <div style={{ marginBottom: '14px' }}>
                <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', fontWeight: 700, marginBottom: '6px' }}>
                  Regiões Faciais Tratadas:
                </label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '6px' }}>
                  {[
                    'Frontal (Testa)',
                    'Glabela (Entre Sobrancelhas)',
                    'Pés de Galinha (Orbicular)',
                    'Bunny Lines (Nariz)',
                    'Lábios (Código de Barras / Arco)',
                    'Mento / Queixo Celulítico',
                    'Contorno Mandibular (Nefertiti)',
                    'Masseter (Bruxismo / Afinamento)',
                  ].map((reg) => {
                    const sel = regioesSelecionadas.includes(reg);
                    return (
                      <button
                        key={reg}
                        type="button"
                        onClick={() => toggleRegiao(reg)}
                        style={{
                          padding: '8px 10px',
                          borderRadius: '8px',
                          border: sel ? '1.5px solid #8b5cf6' : '1px solid rgba(255, 255, 255, 0.1)',
                          background: sel ? 'rgba(139, 92, 246, 0.25)' : 'rgba(30, 41, 59, 0.6)',
                          color: sel ? '#fff' : '#94a3b8',
                          fontSize: '0.78rem',
                          fontWeight: sel ? 700 : 500,
                          cursor: 'pointer',
                          textAlign: 'left',
                        }}
                      >
                        {sel ? '✓ ' : '+ '} {reg}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div style={{ marginBottom: '14px' }}>
                <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', fontWeight: 700, marginBottom: '4px' }}>
                  Observações / Simetria:
                </label>
                <textarea
                  rows="2"
                  placeholder="Ex: Assimetria leve de sobrancelha direita tratada com 2U extras..."
                  value={observacoes}
                  onChange={(e) => setObservacoes(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    borderRadius: '8px',
                    background: '#1e293b',
                    border: '1px solid #334155',
                    color: '#fff',
                    boxSizing: 'border-box',
                    fontSize: '0.82rem',
                  }}
                />
              </div>

              <div style={{ display: 'flex', gap: '10px' }}>
                <button
                  type="button"
                  onClick={() => setModalAberto(false)}
                  style={{
                    flex: 1,
                    padding: '12px',
                    borderRadius: '10px',
                    background: '#334155',
                    border: 'none',
                    color: '#cbd5e1',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  Cancelar
                </button>

                <button
                  type="submit"
                  style={{
                    flex: 2,
                    padding: '12px',
                    borderRadius: '10px',
                    background: 'linear-gradient(135deg, #8b5cf6 0%, #7c3aed 100%)',
                    border: 'none',
                    color: '#fff',
                    fontWeight: 800,
                    cursor: 'pointer',
                  }}
                >
                  Salvar Prontuário
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
