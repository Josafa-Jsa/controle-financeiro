// src/pages/SalaoBeleza/PainelSpaBemEstar.jsx
/**
 * PAINEL INTEGRADO: SPA, TERAPIAS & BEM-ESTAR
 * Anamnese de Relaxamento e Massoterapia, Drenagem Linfática,
 * Limpeza de Pele Profunda e Protocolos de Sessões.
 * JSA Soluções Tecnológicas © 2026
 */

import React, { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import {
  listarAnamnesesSpaSalao,
  salvarAnamneseSpaSalao,
  excluirAnamneseSpaSalao,
} from '../../services/salaoBelezaService';

export default function PainelSpaBemEstar({ salaoId, salao, configSalao }) {
  const [fichas, setFichas] = useState([]);
  const [filtroBusca, setFiltroBusca] = useState('');
  const [modalAberto, setModalAberto] = useState(false);
  const [fichaEdicao, setFichaEdicao] = useState(null);

  // Campos da Ficha do Spa
  const [clienteNome, setClienteNome] = useState('');
  const [clienteTelefone, setClienteTelefone] = useState('');
  const [procedimento, setProcedimento] = useState('Massagem Relaxante com Óleos Essenciais');
  const [queixasPrincipais, setQueixasPrincipais] = useState('Tensão muscular em trapézio e lombar');
  const [oleoEssencial, setOleoEssencial] = useState('Lavanda Francesa com Semente de Uva');
  const [dataSessao, setDataSessao] = useState(new Date().toISOString().slice(0, 10));
  const [observacoes, setObservacoes] = useState('');

  const recarregar = () => {
    const list = listarAnamnesesSpaSalao(salaoId);
    setFichas(list);
  };

  useEffect(() => {
    recarregar();
  }, [salaoId]);

  const abrirModalNovaFicha = () => {
    setFichaEdicao(null);
    setClienteNome('');
    setClienteTelefone('');
    setProcedimento('Massagem Relaxante com Óleos Essenciais');
    setQueixasPrincipais('Tensão muscular em trapézio e lombar');
    setOleoEssencial('Lavanda Francesa com Semente de Uva');
    setDataSessao(new Date().toISOString().slice(0, 10));
    setObservacoes('');
    setModalAberto(true);
  };

  const abrirModalEditar = (f) => {
    setFichaEdicao(f);
    setClienteNome(f.clienteNome || '');
    setClienteTelefone(f.clienteTelefone || '');
    setProcedimento(f.procedimento || 'Massagem Relaxante');
    setQueixasPrincipais(f.queixasPrincipais || '');
    setOleoEssencial(f.oleoEssencial || '');
    setDataSessao(f.dataSessao || new Date().toISOString().slice(0, 10));
    setObservacoes(f.observacoes || '');
    setModalAberto(true);
  };

  const handleSalvarFicha = (e) => {
    e.preventDefault();
    if (!clienteNome.trim()) {
      toast.warn('Informe o nome do cliente.');
      return;
    }

    const dSessao = new Date(dataSessao);
    const dRetorno = new Date(dSessao);
    dRetorno.setDate(dRetorno.getDate() + 15); // Retorno preventivo da próxima sessão em 15 dias

    const novaFicha = {
      ...(fichaEdicao || {}),
      clienteNome: clienteNome.trim(),
      clienteTelefone: clienteTelefone.trim(),
      procedimento,
      queixasPrincipais,
      oleoEssencial,
      dataSessao,
      dataRetornoSugerido: dRetorno.toISOString().slice(0, 10),
      observacoes,
      retornoRealizado: fichaEdicao?.retornoRealizado || false,
    };

    salvarAnamneseSpaSalao(novaFicha, salaoId);
    toast.success('Ficha de Spa e Bem-Estar salva com sucesso!');
    setModalAberto(false);
    recarregar();
  };

  const handleExcluir = (id) => {
    if (window.confirm('Tem certeza que deseja excluir esta ficha de spa?')) {
      excluirAnamneseSpaSalao(id, salaoId);
      toast.info('Ficha removida.');
      recarregar();
    }
  };

  const handleToggleRetorno = (f) => {
    const atualizada = { ...f, retornoRealizado: !f.retornoRealizado };
    salvarAnamneseSpaSalao(atualizada, salaoId);
    toast.success(atualizada.retornoRealizado ? 'Sessão de retorno concluída!' : 'Status atualizado.');
    recarregar();
  };

  const handleEnviarWppRetorno = (f) => {
    const dFmt = (f.dataRetornoSugerido || '').split('-').reverse().join('/');
    const msg = encodeURIComponent(
      `Olá, *${f.clienteNome}*! Tudo bem? 🧖‍♀️✨\n\nAqui é do *${configSalao?.nomeSalao || 'Spa & Bem-Estar'}*! Passando para checar como você se sentiu após a sua sessão de *${f.procedimento}*!\n\nPara manter o alívio das tensões e o bem-estar contínuo do seu corpo, sua próxima sessão sugerida é para por volta de *${dFmt}*.\n\nPodemos confirmar o seu horário especial de relaxamento? 🌿`
    );
    const tel = (f.clienteTelefone || '').replace(/\D/g, '');
    window.open(`https://wa.me/55${tel}?text=${msg}`, '_blank');
  };

  const fichasFiltradas = fichas.filter((f) => {
    const termo = filtroBusca.toLowerCase();
    return (
      (f.clienteNome || '').toLowerCase().includes(termo) ||
      (f.procedimento || '').toLowerCase().includes(termo) ||
      (f.queixasPrincipais || '').toLowerCase().includes(termo)
    );
  });

  return (
    <div style={{ marginTop: '16px' }}>
      {/* Banner de Especialidade Spa */}
      <div
        style={{
          background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.2) 0%, rgba(15, 23, 42, 0.9) 100%)',
          border: '1.5px solid rgba(16, 185, 129, 0.45)',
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
              background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '28px',
              boxShadow: '0 8px 24px rgba(16, 185, 129, 0.4)',
            }}
          >
            🧖‍♀️
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.35rem', fontWeight: 800, color: '#f8fafc' }}>
              Spa, Terapias & Bem-Estar
            </h2>
            <p style={{ margin: '4px 0 0', fontSize: '0.85rem', color: '#a7f3d0' }}>
              Massagem Relaxante, Drenagem Linfática Corporal, Limpeza Profunda de Pele e Protocolos Terapêuticos.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={abrirModalNovaFicha}
          style={{
            background: 'linear-gradient(135deg, #10b981 0%, #047857 100%)',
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
            boxShadow: '0 4px 16px rgba(16, 185, 129, 0.4)',
          }}
        >
          <span>➕</span> Nova Ficha de Terapia / Spa
        </button>
      </div>

      {/* Cards de Métricas */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px', marginBottom: '20px' }}>
        <div style={{ background: 'rgba(15, 23, 42, 0.8)', border: '1px solid rgba(16, 185, 129, 0.3)', borderRadius: '12px', padding: '14px 18px' }}>
          <span style={{ fontSize: '0.75rem', color: '#a7f3d0', textTransform: 'uppercase', fontWeight: 700 }}>Clientes de Spa</span>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#f8fafc', marginTop: '4px' }}>{fichas.length}</div>
        </div>
        <div style={{ background: 'rgba(15, 23, 42, 0.8)', border: '1px solid rgba(56, 189, 248, 0.3)', borderRadius: '12px', padding: '14px 18px' }}>
          <span style={{ fontSize: '0.75rem', color: '#7dd3fc', textTransform: 'uppercase', fontWeight: 700 }}>Sessões Concluídas</span>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#38bdf8', marginTop: '4px' }}>
            {fichas.filter((f) => f.retornoRealizado).length}
          </div>
        </div>
        <div style={{ background: 'rgba(15, 23, 42, 0.8)', border: '1px solid rgba(245, 158, 11, 0.3)', borderRadius: '12px', padding: '14px 18px' }}>
          <span style={{ fontSize: '0.75rem', color: '#fcd34d', textTransform: 'uppercase', fontWeight: 700 }}>Próximas Sessões (15d)</span>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#fbbf24', marginTop: '4px' }}>
            {fichas.filter((f) => !f.retornoRealizado).length}
          </div>
        </div>
      </div>

      {/* Busca */}
      <div style={{ marginBottom: '16px' }}>
        <input
          type="text"
          placeholder="🔍 Buscar cliente, terapia (massagem, drenagem), queixa..."
          value={filtroBusca}
          onChange={(e) => setFiltroBusca(e.target.value)}
          style={{
            width: '100%',
            maxWidth: '420px',
            padding: '10px 14px',
            background: 'rgba(15, 23, 42, 0.7)',
            border: '1px solid rgba(255, 255, 255, 0.12)',
            borderRadius: '10px',
            color: '#f8fafc',
            fontSize: '0.88rem',
            outline: 'none',
          }}
        />
      </div>

      {/* Tabela de Prontuários */}
      <div style={{ background: 'rgba(15, 23, 42, 0.85)', borderRadius: '16px', border: '1px solid rgba(255, 255, 255, 0.08)', overflow: 'hidden' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
          <thead>
            <tr style={{ background: 'rgba(30, 41, 59, 0.6)', borderBottom: '1px solid rgba(255, 255, 255, 0.08)' }}>
              <th style={{ padding: '12px 16px', color: '#94a3b8' }}>Cliente & Contato</th>
              <th style={{ padding: '12px 16px', color: '#94a3b8' }}>Terapia / Procedimento</th>
              <th style={{ padding: '12px 16px', color: '#94a3b8' }}>Óleo / Queixa Focal</th>
              <th style={{ padding: '12px 16px', color: '#94a3b8' }}>Data</th>
              <th style={{ padding: '12px 16px', color: '#94a3b8' }}>Próxima Sessão</th>
              <th style={{ padding: '12px 16px', color: '#94a3b8', textAlign: 'center' }}>Ações</th>
            </tr>
          </thead>
          <tbody>
            {fichasFiltradas.length === 0 ? (
              <tr>
                <td colSpan={6} style={{ padding: '36px', textAlign: 'center', color: '#64748b' }}>
                  Nenhum cliente cadastrado neste módulo de Spa.
                </td>
              </tr>
            ) : (
              fichasFiltradas.map((f, idx) => (
                <tr
                  key={f.id || idx}
                  style={{
                    borderBottom: '1px solid rgba(255, 255, 255, 0.05)',
                    background: idx % 2 === 0 ? 'rgba(255, 255, 255, 0.015)' : 'transparent',
                  }}
                >
                  <td style={{ padding: '12px 16px' }}>
                    <div style={{ fontWeight: 700, color: '#f8fafc' }}>{f.clienteNome}</div>
                    <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>{f.clienteTelefone || 'Sem tel'}</div>
                  </td>
                  <td style={{ padding: '12px 16px', color: '#34d399', fontWeight: 600 }}>{f.procedimento}</td>
                  <td style={{ padding: '12px 16px', color: '#cbd5e1' }}>
                    <div>{f.oleoEssencial || 'Óleos Terapêuticos'}</div>
                    {f.queixasPrincipais && <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>Foco: {f.queixasPrincipais}</div>}
                  </td>
                  <td style={{ padding: '12px 16px', color: '#94a3b8' }}>
                    {f.dataSessao ? f.dataSessao.split('-').reverse().join('/') : '-'}
                  </td>
                  <td style={{ padding: '12px 16px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span style={{ color: f.retornoRealizado ? '#34d399' : '#fbbf24', fontWeight: 700 }}>
                        {f.dataRetornoSugerido ? f.dataRetornoSugerido.split('-').reverse().join('/') : '-'}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleToggleRetorno(f)}
                        style={{
                          background: f.retornoRealizado ? 'rgba(16, 185, 129, 0.2)' : 'rgba(245, 158, 11, 0.2)',
                          border: `1px solid ${f.retornoRealizado ? '#10b981' : '#f59e0b'}`,
                          color: f.retornoRealizado ? '#34d399' : '#fbbf24',
                          borderRadius: '6px',
                          padding: '2px 6px',
                          fontSize: '0.7rem',
                          cursor: 'pointer',
                        }}
                      >
                        {f.retornoRealizado ? '✓ Concluído' : 'Pendente'}
                      </button>
                    </div>
                  </td>
                  <td style={{ padding: '12px 16px', textAlign: 'center' }}>
                    <div style={{ display: 'flex', gap: '6px', justifyContent: 'center' }}>
                      <button
                        type="button"
                        onClick={() => handleEnviarWppRetorno(f)}
                        title="Enviar Lembrete de Sessão via WhatsApp"
                        style={{
                          background: '#059669',
                          border: 'none',
                          color: '#fff',
                          borderRadius: '8px',
                          padding: '6px 10px',
                          fontSize: '0.78rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '4px',
                        }}
                      >
                        <span>💬</span> WhatsApp
                      </button>
                      <button
                        type="button"
                        onClick={() => abrirModalEditar(f)}
                        title="Editar Ficha"
                        style={{
                          background: 'rgba(16, 185, 129, 0.15)',
                          border: '1px solid rgba(16, 185, 129, 0.4)',
                          color: '#34d399',
                          borderRadius: '8px',
                          padding: '6px 10px',
                          fontSize: '0.78rem',
                          cursor: 'pointer',
                        }}
                      >
                        ✏️
                      </button>
                      <button
                        type="button"
                        onClick={() => handleExcluir(f.id)}
                        title="Excluir Ficha"
                        style={{
                          background: 'rgba(239, 68, 68, 0.15)',
                          border: '1px solid rgba(239, 68, 68, 0.4)',
                          color: '#f87171',
                          borderRadius: '8px',
                          padding: '6px 10px',
                          fontSize: '0.78rem',
                          cursor: 'pointer',
                        }}
                      >
                        🗑️
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Modal Nova / Editar Ficha */}
      {modalAberto && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(0, 0, 0, 0.85)',
            backdropFilter: 'blur(6px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 99999,
            padding: '16px',
          }}
          onClick={() => setModalAberto(false)}
        >
          <div
            style={{
              background: '#0f172a',
              border: '1.5px solid rgba(16, 185, 129, 0.5)',
              borderRadius: '16px',
              maxWidth: '520px',
              width: '100%',
              padding: '24px',
              boxShadow: '0 20px 50px rgba(0, 0, 0, 0.8)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px' }}>
              <h3 style={{ margin: 0, color: '#f8fafc', fontSize: '1.2rem', fontWeight: 800 }}>
                🧖‍♀️ {fichaEdicao ? 'Editar Ficha de Spa' : 'Nova Ficha de Spa & Bem-Estar'}
              </h3>
              <button
                type="button"
                onClick={() => setModalAberto(false)}
                style={{ background: 'transparent', border: 'none', color: '#94a3b8', fontSize: '1.2rem', cursor: 'pointer' }}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSalvarFicha} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label style={{ display: 'block', color: '#94a3b8', fontSize: '0.8rem', marginBottom: '4px' }}>Nome do Cliente *</label>
                <input
                  type="text"
                  required
                  value={clienteNome}
                  onChange={(e) => setClienteNome(e.target.value)}
                  placeholder="Ex: Juliana Costa"
                  style={{ width: '100%', padding: '8px 12px', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#fff', boxSizing: 'border-box' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', color: '#94a3b8', fontSize: '0.8rem', marginBottom: '4px' }}>WhatsApp do Cliente</label>
                <input
                  type="text"
                  value={clienteTelefone}
                  onChange={(e) => setClienteTelefone(e.target.value)}
                  placeholder="(66) 99999-9999"
                  style={{ width: '100%', padding: '8px 12px', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#fff', boxSizing: 'border-box' }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ display: 'block', color: '#94a3b8', fontSize: '0.8rem', marginBottom: '4px' }}>Terapia / Procedimento</label>
                  <select
                    value={procedimento}
                    onChange={(e) => setProcedimento(e.target.value)}
                    style={{ width: '100%', padding: '8px 10px', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#fff', boxSizing: 'border-box' }}
                  >
                    <option value="Massagem Relaxante com Óleos Essenciais">Massagem Relaxante</option>
                    <option value="Drenagem Linfática Corporal">Drenagem Linfática</option>
                    <option value="Limpeza de Pele Profunda + LED">Limpeza de Pele Profunda</option>
                    <option value="Spa dos Pés Podal com Esfoliação">Spa dos Pés Podal</option>
                    <option value="Massagem Terapêutica / Ventosaterapia">Ventosaterapia / Terapêutica</option>
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', color: '#94a3b8', fontSize: '0.8rem', marginBottom: '4px' }}>Óleo / Blend Utilizado</label>
                  <select
                    value={oleoEssencial}
                    onChange={(e) => setOleoEssencial(e.target.value)}
                    style={{ width: '100%', padding: '8px 10px', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#fff', boxSizing: 'border-box' }}
                  >
                    <option value="Lavanda Francesa com Semente de Uva">Lavanda Francesa (Relaxante)</option>
                    <option value="Hortelã-Pimenta & Alecrim">Alecrim & Hortelã (Revigorante)</option>
                    <option value="Camomila & Melaleuca">Camomila & Melaleuca (Calmante)</option>
                    <option value="Óleo Neutro Hipoalergênico">Óleo Neutro Hipoalergênico</option>
                  </select>
                </div>
              </div>

              <div>
                <label style={{ display: 'block', color: '#94a3b8', fontSize: '0.8rem', marginBottom: '4px' }}>Queixas Principais / Pontos de Tensão</label>
                <input
                  type="text"
                  value={queixasPrincipais}
                  onChange={(e) => setQueixasPrincipais(e.target.value)}
                  placeholder="Ex: Tensão nos trapézios, pernas pesadas, dor lombar..."
                  style={{ width: '100%', padding: '8px 12px', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#fff', boxSizing: 'border-box' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', color: '#94a3b8', fontSize: '0.8rem', marginBottom: '4px' }}>Data da Sessão</label>
                <input
                  type="date"
                  value={dataSessao}
                  onChange={(e) => setDataSessao(e.target.value)}
                  style={{ width: '100%', padding: '8px 12px', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#fff', boxSizing: 'border-box' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', color: '#94a3b8', fontSize: '0.8rem', marginBottom: '4px' }}>Observações / Restrições do Cliente</label>
                <textarea
                  rows={2}
                  value={observacoes}
                  onChange={(e) => setObservacoes(e.target.value)}
                  placeholder="Ex: Pressão aferida normal, sem alergia a aromas..."
                  style={{ width: '100%', padding: '8px 12px', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#fff', boxSizing: 'border-box' }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '8px' }}>
                <button
                  type="button"
                  onClick={() => setModalAberto(false)}
                  style={{ padding: '8px 16px', background: '#334155', color: '#cbd5e1', border: 'none', borderRadius: '8px', cursor: 'pointer' }}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  style={{ padding: '8px 20px', background: 'linear-gradient(135deg, #10b981 0%, #047857 100%)', color: '#fff', border: 'none', borderRadius: '8px', fontWeight: 700, cursor: 'pointer' }}
                >
                  Salvar Ficha de Spa
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
