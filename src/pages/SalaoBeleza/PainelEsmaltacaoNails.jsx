// src/pages/SalaoBeleza/PainelEsmaltacaoNails.jsx
/**
 * PAINEL INTEGRADO: ESTÉTICA & ESMALTAÇÃO (NAIL DESIGNER)
 * Prontuário de Unhas, Alongamentos em Fibra de Vidro e Gel, Esmaltação em Gel,
 * Formatos Estruturais e Régua de Manutenção Preventiva (15-21 dias) com WhatsApp.
 * JSA Soluções Tecnológicas © 2026
 */

import React, { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import {
  listarAnamnesesNailsSalao,
  salvarAnamneseNailsSalao,
  excluirAnamneseNailsSalao,
} from '../../services/salaoBelezaService';

export default function PainelEsmaltacaoNails({ salaoId, salao, configSalao }) {
  const [fichas, setFichas] = useState([]);
  const [filtroBusca, setFiltroBusca] = useState('');
  const [modalAberto, setModalAberto] = useState(false);
  const [fichaEdicao, setFichaEdicao] = useState(null);

  // Campos do Prontuário de Unhas
  const [clienteNome, setClienteNome] = useState('');
  const [clienteTelefone, setClienteTelefone] = useState('');
  const [tecnica, setTecnica] = useState('Alongamento em Fibra de Vidro');
  const [formato, setFormato] = useState('Almond Elegante');
  const [corEsmalte, setCorEsmalte] = useState('');
  const [dataAplicacao, setDataAplicacao] = useState(new Date().toISOString().slice(0, 10));
  const [observacoes, setObservacoes] = useState('');

  const recarregar = () => {
    const list = listarAnamnesesNailsSalao(salaoId);
    setFichas(list);
  };

  useEffect(() => {
    recarregar();
  }, [salaoId]);

  const abrirModalNovaFicha = () => {
    setFichaEdicao(null);
    setClienteNome('');
    setClienteTelefone('');
    setTecnica('Alongamento em Fibra de Vidro');
    setFormato('Almond Elegante');
    setCorEsmalte('');
    setDataAplicacao(new Date().toISOString().slice(0, 10));
    setObservacoes('');
    setModalAberto(true);
  };

  const abrirModalEditar = (f) => {
    setFichaEdicao(f);
    setClienteNome(f.clienteNome || '');
    setClienteTelefone(f.clienteTelefone || '');
    setTecnica(f.tecnica || 'Alongamento em Fibra de Vidro');
    setFormato(f.formato || 'Almond Elegante');
    setCorEsmalte(f.corEsmalte || '');
    setDataAplicacao(f.dataAplicacao || new Date().toISOString().slice(0, 10));
    setObservacoes(f.observacoes || '');
    setModalAberto(true);
  };

  const handleSalvarFicha = (e) => {
    e.preventDefault();
    if (!clienteNome.trim()) {
      toast.warn('Informe o nome da cliente.');
      return;
    }

    const dAplic = new Date(dataAplicacao);
    const dRetorno = new Date(dAplic);
    dRetorno.setDate(dRetorno.getDate() + 18); // Retorno preventivo de manutenção em 18 dias

    const novaFicha = {
      ...(fichaEdicao || {}),
      clienteNome: clienteNome.trim(),
      clienteTelefone: clienteTelefone.trim(),
      tecnica,
      formato,
      corEsmalte,
      dataAplicacao,
      dataRetornoSugerido: dRetorno.toISOString().slice(0, 10),
      observacoes,
      retornoRealizado: fichaEdicao?.retornoRealizado || false,
    };

    salvarAnamneseNailsSalao(novaFicha, salaoId);
    toast.success('Ficha de Nail Designer salva com sucesso!');
    setModalAberto(false);
    recarregar();
  };

  const handleExcluir = (id) => {
    if (window.confirm('Tem certeza que deseja excluir esta ficha de unhas?')) {
      excluirAnamneseNailsSalao(id, salaoId);
      toast.info('Ficha removida.');
      recarregar();
    }
  };

  const handleToggleRetorno = (f) => {
    const atualizada = { ...f, retornoRealizado: !f.retornoRealizado };
    salvarAnamneseNailsSalao(atualizada, salaoId);
    toast.success(atualizada.retornoRealizado ? 'Manutenção marcada como Concluída!' : 'Status de manutenção atualizado.');
    recarregar();
  };

  const handleEnviarWppRetorno = (f) => {
    const dFmt = (f.dataRetornoSugerido || '').split('-').reverse().join('/');
    const msg = encodeURIComponent(
      `Olá, *${f.clienteNome}*! Tudo bem com você? 💅✨\n\nAqui é do *${configSalao?.nomeSalao || 'Studio de Unhas'}*! Estamos passando para lembrar do prazo ideal da sua *Manutenção de Unhas (${f.tecnica})*, recomendada por volta de *${dFmt}*.\n\nFazer a manutenção no prazo de 18 a 21 dias é fundamental para evitar infiltrações, descolamentos e manter suas unhas impecáveis e saudáveis! 🥰\n\nVamos agendar o seu horário desta semana?`
    );
    const tel = (f.clienteTelefone || '').replace(/\D/g, '');
    window.open(`https://wa.me/55${tel}?text=${msg}`, '_blank');
  };

  const fichasFiltradas = fichas.filter((f) => {
    const termo = filtroBusca.toLowerCase();
    return (
      (f.clienteNome || '').toLowerCase().includes(termo) ||
      (f.tecnica || '').toLowerCase().includes(termo) ||
      (f.formato || '').toLowerCase().includes(termo)
    );
  });

  return (
    <div style={{ marginTop: '16px' }}>
      {/* Banner de Especialidade Unhas & Nails */}
      <div
        style={{
          background: 'linear-gradient(135deg, rgba(244, 63, 94, 0.2) 0%, rgba(15, 23, 42, 0.9) 100%)',
          border: '1.5px solid rgba(244, 63, 94, 0.45)',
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
              background: 'linear-gradient(135deg, #f43f5e 0%, #be123c 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '28px',
              boxShadow: '0 8px 24px rgba(244, 63, 94, 0.4)',
            }}
          >
            💅
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.35rem', fontWeight: 800, color: '#f8fafc' }}>
              Unhas & Nail Designer
            </h2>
            <p style={{ margin: '4px 0 0', fontSize: '0.85rem', color: '#fda4af' }}>
              Alongamento em Fibra de Vidro, Gel Moldado, Esmaltação em Gel e Controle Preventivo de Manutenção.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={abrirModalNovaFicha}
          style={{
            background: 'linear-gradient(135deg, #f43f5e 0%, #e11d48 100%)',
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
            boxShadow: '0 4px 16px rgba(244, 63, 94, 0.4)',
          }}
        >
          <span>➕</span> Nova Ficha de Unhas
        </button>
      </div>

      {/* Cards de Métricas */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px', marginBottom: '20px' }}>
        <div style={{ background: 'rgba(15, 23, 42, 0.8)', border: '1px solid rgba(244, 63, 94, 0.3)', borderRadius: '12px', padding: '14px 18px' }}>
          <span style={{ fontSize: '0.75rem', color: '#fda4af', textTransform: 'uppercase', fontWeight: 700 }}>Total de Clientes</span>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#f8fafc', marginTop: '4px' }}>{fichas.length}</div>
        </div>
        <div style={{ background: 'rgba(15, 23, 42, 0.8)', border: '1px solid rgba(16, 185, 129, 0.3)', borderRadius: '12px', padding: '14px 18px' }}>
          <span style={{ fontSize: '0.75rem', color: '#6ee7b7', textTransform: 'uppercase', fontWeight: 700 }}>Manutenções em Dia</span>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#34d399', marginTop: '4px' }}>
            {fichas.filter((f) => f.retornoRealizado).length}
          </div>
        </div>
        <div style={{ background: 'rgba(15, 23, 42, 0.8)', border: '1px solid rgba(245, 158, 11, 0.3)', borderRadius: '12px', padding: '14px 18px' }}>
          <span style={{ fontSize: '0.75rem', color: '#fcd34d', textTransform: 'uppercase', fontWeight: 700 }}>Avisos a Disparar (18d)</span>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#fbbf24', marginTop: '4px' }}>
            {fichas.filter((f) => !f.retornoRealizado).length}
          </div>
        </div>
      </div>

      {/* Busca */}
      <div style={{ marginBottom: '16px' }}>
        <input
          type="text"
          placeholder="🔍 Buscar cliente, técnica (fibra, gel), formato..."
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
              <th style={{ padding: '12px 16px', color: '#94a3b8' }}>Técnica / Procedimento</th>
              <th style={{ padding: '12px 16px', color: '#94a3b8' }}>Formato & Cor</th>
              <th style={{ padding: '12px 16px', color: '#94a3b8' }}>Aplicação</th>
              <th style={{ padding: '12px 16px', color: '#94a3b8' }}>Manutenção (18-21d)</th>
              <th style={{ padding: '12px 16px', color: '#94a3b8', textAlign: 'center' }}>Ações</th>
            </tr>
          </thead>
          <tbody>
            {fichasFiltradas.length === 0 ? (
              <tr>
                <td colSpan={6} style={{ padding: '36px', textAlign: 'center', color: '#64748b' }}>
                  Nenhuma cliente cadastrada neste módulo.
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
                  <td style={{ padding: '12px 16px', color: '#fb7185', fontWeight: 600 }}>{f.tecnica}</td>
                  <td style={{ padding: '12px 16px', color: '#cbd5e1' }}>
                    <div>{f.formato}</div>
                    {f.corEsmalte && <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>Cor: {f.corEsmalte}</div>}
                  </td>
                  <td style={{ padding: '12px 16px', color: '#94a3b8' }}>
                    {f.dataAplicacao ? f.dataAplicacao.split('-').reverse().join('/') : '-'}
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
                        {f.retornoRealizado ? '✓ Feito' : 'Pendente'}
                      </button>
                    </div>
                  </td>
                  <td style={{ padding: '12px 16px', textAlign: 'center' }}>
                    <div style={{ display: 'flex', gap: '6px', justifyContent: 'center' }}>
                      <button
                        type="button"
                        onClick={() => handleEnviarWppRetorno(f)}
                        title="Enviar Aviso de Manutenção via WhatsApp"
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
                          background: 'rgba(244, 63, 94, 0.15)',
                          border: '1px solid rgba(244, 63, 94, 0.4)',
                          color: '#fb7185',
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
              border: '1.5px solid rgba(244, 63, 94, 0.5)',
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
                💅 {fichaEdicao ? 'Editar Prontuário de Unhas' : 'Novo Atendimento de Nail Designer'}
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
                <label style={{ display: 'block', color: '#94a3b8', fontSize: '0.8rem', marginBottom: '4px' }}>Nome da Cliente *</label>
                <input
                  type="text"
                  required
                  value={clienteNome}
                  onChange={(e) => setClienteNome(e.target.value)}
                  placeholder="Ex: Fernanda Martins"
                  style={{ width: '100%', padding: '8px 12px', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#fff', boxSizing: 'border-box' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', color: '#94a3b8', fontSize: '0.8rem', marginBottom: '4px' }}>WhatsApp da Cliente</label>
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
                  <label style={{ display: 'block', color: '#94a3b8', fontSize: '0.8rem', marginBottom: '4px' }}>Técnica de Alongamento</label>
                  <select
                    value={tecnica}
                    onChange={(e) => setTecnica(e.target.value)}
                    style={{ width: '100%', padding: '8px 10px', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#fff', boxSizing: 'border-box' }}
                  >
                    <option value="Alongamento em Fibra de Vidro">Fibra de Vidro</option>
                    <option value="Alongamento em Gel Moldado">Gel Moldado</option>
                    <option value="Banho de Gel / Blindagem">Banho de Gel / Blindagem</option>
                    <option value="Esmaltação em Gel de Alta Fixação">Esmaltação em Gel</option>
                    <option value="Manicure Tradicional + Spa dos Pés">Manicure + Spa dos Pés</option>
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', color: '#94a3b8', fontSize: '0.8rem', marginBottom: '4px' }}>Formato da Unha</label>
                  <select
                    value={formato}
                    onChange={(e) => setFormato(e.target.value)}
                    style={{ width: '100%', padding: '8px 10px', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#fff', boxSizing: 'border-box' }}
                  >
                    <option value="Almond Elegante">Almond Elegante</option>
                    <option value="Quadrada Clássica">Quadrada Clássica</option>
                    <option value="Bailarina Sofisticada">Bailarina Sofisticada</option>
                    <option value="Stiletto Arrojada">Stiletto Arrojada</option>
                    <option value="Redonda Natural">Redonda Natural</option>
                  </select>
                </div>
              </div>

              <div>
                <label style={{ display: 'block', color: '#94a3b8', fontSize: '0.8rem', marginBottom: '4px' }}>Cor / Decoração / Esmalte Usado</label>
                <input
                  type="text"
                  value={corEsmalte}
                  onChange={(e) => setCorEsmalte(e.target.value)}
                  placeholder="Ex: Nude Rosé, Francesinha Sorriso, Glitter Encapsulado..."
                  style={{ width: '100%', padding: '8px 12px', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#fff', boxSizing: 'border-box' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', color: '#94a3b8', fontSize: '0.8rem', marginBottom: '4px' }}>Data da Aplicação / Atendimento</label>
                <input
                  type="date"
                  value={dataAplicacao}
                  onChange={(e) => setDataAplicacao(e.target.value)}
                  style={{ width: '100%', padding: '8px 12px', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#fff', boxSizing: 'border-box' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', color: '#94a3b8', fontSize: '0.8rem', marginBottom: '4px' }}>Observações Técnicas</label>
                <textarea
                  rows={2}
                  value={observacoes}
                  onChange={(e) => setObservacoes(e.target.value)}
                  placeholder="Ex: Leito oleoso, orientada a não puxar em caso de descolamento..."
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
                  style={{ padding: '8px 20px', background: 'linear-gradient(135deg, #f43f5e 0%, #e11d48 100%)', color: '#fff', border: 'none', borderRadius: '8px', fontWeight: 700, cursor: 'pointer' }}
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
