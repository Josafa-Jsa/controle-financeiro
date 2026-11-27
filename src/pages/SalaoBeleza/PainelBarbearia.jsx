// src/pages/SalaoBeleza/PainelBarbearia.jsx
/**
 * PAINEL INTEGRADO: BARBEARIA & BARBER SHOP MASCULINO
 * Visagismo Masculino, Estilos de Fade/Degradê, Barboterapia com Toalha Quente,
 * Pigmentação de Barba, e Régua de Retorno Automática (10-15 dias) via WhatsApp.
 * JSA Soluções Tecnológicas © 2026
 */

import React, { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import {
  listarAnamnesesBarbeariaSalao,
  salvarAnamneseBarbeariaSalao,
  excluirAnamneseBarbeariaSalao,
} from '../../services/salaoBelezaService';

export default function PainelBarbearia({ salaoId, salao, configSalao }) {
  const [fichas, setFichas] = useState([]);
  const [filtroBusca, setFiltroBusca] = useState('');
  const [modalAberto, setModalAberto] = useState(false);
  const [fichaEdicao, setFichaEdicao] = useState(null);

  // Campos da Ficha do Cliente
  const [clienteNome, setClienteNome] = useState('');
  const [clienteTelefone, setClienteTelefone] = useState('');
  const [estiloCorte, setEstiloCorte] = useState('Mid Fade Navalhado');
  const [estiloBarba, setEstiloBarba] = useState('Barba Alinhada com Toalha Quente');
  const [dataAtendimento, setDataAtendimento] = useState(new Date().toISOString().slice(0, 10));
  const [observacoes, setObservacoes] = useState('');

  const recarregar = () => {
    const list = listarAnamnesesBarbeariaSalao(salaoId);
    setFichas(list);
  };

  useEffect(() => {
    recarregar();
  }, [salaoId]);

  const abrirModalNovaFicha = () => {
    setFichaEdicao(null);
    setClienteNome('');
    setClienteTelefone('');
    setEstiloCorte('Mid Fade Navalhado');
    setEstiloBarba('Barba Alinhada com Toalha Quente');
    setDataAtendimento(new Date().toISOString().slice(0, 10));
    setObservacoes('');
    setModalAberto(true);
  };

  const abrirModalEditar = (f) => {
    setFichaEdicao(f);
    setClienteNome(f.clienteNome || '');
    setClienteTelefone(f.clienteTelefone || '');
    setEstiloCorte(f.estiloCorte || 'Mid Fade');
    setEstiloBarba(f.estiloBarba || 'Barba Alinhada');
    setDataAtendimento(f.dataAtendimento || new Date().toISOString().slice(0, 10));
    setObservacoes(f.observacoes || '');
    setModalAberto(true);
  };

  const handleSalvarFicha = (e) => {
    e.preventDefault();
    if (!clienteNome.trim()) {
      toast.warn('Informe o nome do cliente.');
      return;
    }

    const dAtend = new Date(dataAtendimento);
    const dRetorno = new Date(dAtend);
    dRetorno.setDate(dRetorno.getDate() + 14); // Retorno sugerido de corte/barba em 14 dias

    const novaFicha = {
      ...(fichaEdicao || {}),
      clienteNome: clienteNome.trim(),
      clienteTelefone: clienteTelefone.trim(),
      estiloCorte,
      estiloBarba,
      dataAtendimento,
      dataRetornoSugerido: dRetorno.toISOString().slice(0, 10),
      observacoes,
      retornoRealizado: fichaEdicao?.retornoRealizado || false,
    };

    salvarAnamneseBarbeariaSalao(novaFicha, salaoId);
    toast.success('Ficha de barbearia salva com sucesso!');
    setModalAberto(false);
    recarregar();
  };

  const handleExcluir = (id) => {
    if (window.confirm('Tem certeza que deseja excluir esta ficha?')) {
      excluirAnamneseBarbeariaSalao(id, salaoId);
      toast.info('Ficha removida.');
      recarregar();
    }
  };

  const handleToggleRetorno = (f) => {
    const atualizada = { ...f, retornoRealizado: !f.retornoRealizado };
    salvarAnamneseBarbeariaSalao(atualizada, salaoId);
    toast.success(atualizada.retornoRealizado ? 'Retorno marcado como Concluído!' : 'Status de retorno atualizado.');
    recarregar();
  };

  const handleEnviarWppRetorno = (f) => {
    const dFmt = (f.dataRetornoSugerido || '').split('-').reverse().join('/');
    const msg = encodeURIComponent(
      `Fala, *${f.clienteNome}*! Beleza? 💈\n\nAqui é da *${configSalao?.nomeSalao || 'Barbearia'}*! Passando pra avisar que já está na hora de renovar o seu corte *(${f.estiloCorte})* e alinhar a barba!\n\nSeu retorno sugerido é por volta de *${dFmt}* para manter o degradê sempre impecável.\n\nBora garantir seu horário na cadeira hoje?`
    );
    const tel = (f.clienteTelefone || '').replace(/\D/g, '');
    window.open(`https://wa.me/55${tel}?text=${msg}`, '_blank');
  };

  const fichasFiltradas = fichas.filter((f) => {
    const termo = filtroBusca.toLowerCase();
    return (
      (f.clienteNome || '').toLowerCase().includes(termo) ||
      (f.estiloCorte || '').toLowerCase().includes(termo) ||
      (f.estiloBarba || '').toLowerCase().includes(termo)
    );
  });

  return (
    <div style={{ marginTop: '16px' }}>
      {/* Banner de Especialidade Barbearia */}
      <div
        style={{
          background: 'linear-gradient(135deg, rgba(59, 130, 246, 0.2) 0%, rgba(15, 23, 42, 0.9) 100%)',
          border: '1.5px solid rgba(59, 130, 246, 0.45)',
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
              background: 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '28px',
              boxShadow: '0 8px 24px rgba(59, 130, 246, 0.4)',
            }}
          >
            💈
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.35rem', fontWeight: 800, color: '#f8fafc' }}>
              Barbearia & Barber Shop Masculino
            </h2>
            <p style={{ margin: '4px 0 0', fontSize: '0.85rem', color: '#93c5fd' }}>
              Visagismo de Fade / Degradê, Barboterapia com Toalha Quente e Lembretes Automáticos de Retorno.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={abrirModalNovaFicha}
          style={{
            background: 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)',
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
            boxShadow: '0 4px 16px rgba(59, 130, 246, 0.4)',
          }}
        >
          <span>➕</span> Nova Ficha de Atendimento
        </button>
      </div>

      {/* Cards de Métricas */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px', marginBottom: '20px' }}>
        <div style={{ background: 'rgba(15, 23, 42, 0.8)', border: '1px solid rgba(59, 130, 246, 0.3)', borderRadius: '12px', padding: '14px 18px' }}>
          <span style={{ fontSize: '0.75rem', color: '#93c5fd', textTransform: 'uppercase', fontWeight: 700 }}>Clientes Cadastrados</span>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#f8fafc', marginTop: '4px' }}>{fichas.length}</div>
        </div>
        <div style={{ background: 'rgba(15, 23, 42, 0.8)', border: '1px solid rgba(16, 185, 129, 0.3)', borderRadius: '12px', padding: '14px 18px' }}>
          <span style={{ fontSize: '0.75rem', color: '#6ee7b7', textTransform: 'uppercase', fontWeight: 700 }}>Retornos Concluídos</span>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#34d399', marginTop: '4px' }}>
            {fichas.filter((f) => f.retornoRealizado).length}
          </div>
        </div>
        <div style={{ background: 'rgba(15, 23, 42, 0.8)', border: '1px solid rgba(245, 158, 11, 0.3)', borderRadius: '12px', padding: '14px 18px' }}>
          <span style={{ fontSize: '0.75rem', color: '#fcd34d', textTransform: 'uppercase', fontWeight: 700 }}>Retornos a Acionar</span>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#fbbf24', marginTop: '4px' }}>
            {fichas.filter((f) => !f.retornoRealizado).length}
          </div>
        </div>
      </div>

      {/* Barra de Busca */}
      <div style={{ marginBottom: '16px' }}>
        <input
          type="text"
          placeholder="🔍 Buscar cliente, estilo de degradê, barba..."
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

      {/* Tabela de Fichas */}
      <div style={{ background: 'rgba(15, 23, 42, 0.85)', borderRadius: '16px', border: '1px solid rgba(255, 255, 255, 0.08)', overflow: 'hidden' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
          <thead>
            <tr style={{ background: 'rgba(30, 41, 59, 0.6)', borderBottom: '1px solid rgba(255, 255, 255, 0.08)' }}>
              <th style={{ padding: '12px 16px', color: '#94a3b8' }}>Cliente & WhatsApp</th>
              <th style={{ padding: '12px 16px', color: '#94a3b8' }}>Estilo de Corte</th>
              <th style={{ padding: '12px 16px', color: '#94a3b8' }}>Estilo de Barba</th>
              <th style={{ padding: '12px 16px', color: '#94a3b8' }}>Atendimento</th>
              <th style={{ padding: '12px 16px', color: '#94a3b8' }}>Retorno (14 Dias)</th>
              <th style={{ padding: '12px 16px', color: '#94a3b8', textAlign: 'center' }}>Ações & WhatsApp</th>
            </tr>
          </thead>
          <tbody>
            {fichasFiltradas.length === 0 ? (
              <tr>
                <td colSpan={6} style={{ padding: '36px', textAlign: 'center', color: '#64748b' }}>
                  Nenhum cliente cadastrado nesta especialidade.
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
                  <td style={{ padding: '12px 16px', color: '#60a5fa', fontWeight: 600 }}>{f.estiloCorte}</td>
                  <td style={{ padding: '12px 16px', color: '#cbd5e1' }}>{f.estiloBarba}</td>
                  <td style={{ padding: '12px 16px', color: '#94a3b8' }}>
                    {f.dataAtendimento ? f.dataAtendimento.split('-').reverse().join('/') : '-'}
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
                        title="Enviar Lembrete de Retorno no WhatsApp"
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
                          background: 'rgba(59, 130, 246, 0.15)',
                          border: '1px solid rgba(59, 130, 246, 0.4)',
                          color: '#60a5fa',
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

      {/* Modal de Nova / Editar Ficha */}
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
              border: '1.5px solid rgba(59, 130, 246, 0.5)',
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
                💈 {fichaEdicao ? 'Editar Ficha do Cliente' : 'Nova Ficha de Barbearia'}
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
                  placeholder="Ex: João da Silva"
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
                  <label style={{ display: 'block', color: '#94a3b8', fontSize: '0.8rem', marginBottom: '4px' }}>Estilo de Degradê / Corte</label>
                  <select
                    value={estiloCorte}
                    onChange={(e) => setEstiloCorte(e.target.value)}
                    style={{ width: '100%', padding: '8px 10px', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#fff', boxSizing: 'border-box' }}
                  >
                    <option value="Low Fade Disfarçado">Low Fade Disfarçado</option>
                    <option value="Mid Fade Navalhado">Mid Fade Navalhado</option>
                    <option value="High Fade Militar">High Fade Militar</option>
                    <option value="Taper Fade Clássico">Taper Fade Clássico</option>
                    <option value="Buzz Cut / Raspado">Buzz Cut / Raspado</option>
                    <option value="Corte Social na Tesoura">Corte Social na Tesoura</option>
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', color: '#94a3b8', fontSize: '0.8rem', marginBottom: '4px' }}>Barba & Finalização</label>
                  <select
                    value={estiloBarba}
                    onChange={(e) => setEstiloBarba(e.target.value)}
                    style={{ width: '100%', padding: '8px 10px', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#fff', boxSizing: 'border-box' }}
                  >
                    <option value="Barba Alinhada com Toalha Quente">Barba com Toalha Quente</option>
                    <option value="Barba com Pigmentação">Barba com Pigmentação</option>
                    <option value="Barba Desenhada / Lenhador">Barba Lenhador</option>
                    <option value="Barba Rala / Aparada">Barba Rala / Aparada</option>
                    <option value="Sem Barba (Apenas Corte)">Sem Barba (Apenas Corte)</option>
                  </select>
                </div>
              </div>

              <div>
                <label style={{ display: 'block', color: '#94a3b8', fontSize: '0.8rem', marginBottom: '4px' }}>Data do Atendimento</label>
                <input
                  type="date"
                  value={dataAtendimento}
                  onChange={(e) => setDataAtendimento(e.target.value)}
                  style={{ width: '100%', padding: '8px 12px', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#fff', boxSizing: 'border-box' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', color: '#94a3b8', fontSize: '0.8rem', marginBottom: '4px' }}>Observações / Preferências do Cliente</label>
                <textarea
                  rows={2}
                  value={observacoes}
                  onChange={(e) => setObservacoes(e.target.value)}
                  placeholder="Ex: Não passar lâmina na nuca, usar pomada efeito molhado..."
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
                  style={{ padding: '8px 20px', background: 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)', color: '#fff', border: 'none', borderRadius: '8px', fontWeight: 700, cursor: 'pointer' }}
                >
                  Salvar Ficha
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
