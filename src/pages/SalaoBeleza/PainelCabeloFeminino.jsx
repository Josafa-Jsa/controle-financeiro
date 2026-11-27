// src/pages/SalaoBeleza/PainelCabeloFeminino.jsx
/**
 * PAINEL INTEGRADO: CABELO FEMININO & MECHAS ILUMINADAS
 * Visagismo Capilar, Ficha de Mechas & Morena Iluminada, Teste de Mecha,
 * Fundo de Clareamento, Matização e Cronograma Capilar com Retorno Pós-Química.
 * JSA Soluções Tecnológicas © 2026
 */

import React, { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import {
  listarAnamnesesCabeloSalao,
  salvarAnamneseCabeloSalao,
  excluirAnamneseCabeloSalao,
} from '../../services/salaoBelezaService';

export default function PainelCabeloFeminino({ salaoId, salao, configSalao }) {
  const [fichas, setFichas] = useState([]);
  const [filtroBusca, setFiltroBusca] = useState('');
  const [modalAberto, setModalAberto] = useState(false);
  const [fichaEdicao, setFichaEdicao] = useState(null);

  // Campos da Ficha Capilar
  const [clienteNome, setClienteNome] = useState('');
  const [clienteTelefone, setClienteTelefone] = useState('');
  const [procedimento, setProcedimento] = useState('Morena Iluminada / Mechas');
  const [testeMecha, setTesteMecha] = useState('Aprovado (Elasticidade e resistência preservadas)');
  const [fundoClareamento, setFundoClareamento] = useState('Fundo 8 (Amarelo Claro)');
  const [tonalizanteUsado, setTonalizanteUsado] = useState('');
  const [dataProcedimento, setDataProcedimento] = useState(new Date().toISOString().slice(0, 10));
  const [observacoes, setObservacoes] = useState('');

  const recarregar = () => {
    const list = listarAnamnesesCabeloSalao(salaoId);
    setFichas(list);
  };

  useEffect(() => {
    recarregar();
  }, [salaoId]);

  const abrirModalNovaFicha = () => {
    setFichaEdicao(null);
    setClienteNome('');
    setClienteTelefone('');
    setProcedimento('Morena Iluminada / Mechas');
    setTesteMecha('Aprovado (Elasticidade e resistência preservadas)');
    setFundoClareamento('Fundo 8 (Amarelo Claro)');
    setTonalizanteUsado('');
    setDataProcedimento(new Date().toISOString().slice(0, 10));
    setObservacoes('');
    setModalAberto(true);
  };

  const abrirModalEditar = (f) => {
    setFichaEdicao(f);
    setClienteNome(f.clienteNome || '');
    setClienteTelefone(f.clienteTelefone || '');
    setProcedimento(f.procedimento || 'Morena Iluminada / Mechas');
    setTesteMecha(f.testeMecha || 'Aprovado');
    setFundoClareamento(f.fundoClareamento || 'Fundo 8');
    setTonalizanteUsado(f.tonalizanteUsado || '');
    setDataProcedimento(f.dataProcedimento || new Date().toISOString().slice(0, 10));
    setObservacoes(f.observacoes || '');
    setModalAberto(true);
  };

  const handleSalvarFicha = (e) => {
    e.preventDefault();
    if (!clienteNome.trim()) {
      toast.warn('Informe o nome da cliente.');
      return;
    }

    const dProc = new Date(dataProcedimento);
    const dRetorno = new Date(dProc);
    dRetorno.setDate(dRetorno.getDate() + 28); // Retorno padrão em 28 dias para nutrição/retoque

    const novaFicha = {
      ...(fichaEdicao || {}),
      clienteNome: clienteNome.trim(),
      clienteTelefone: clienteTelefone.trim(),
      procedimento,
      testeMecha,
      fundoClareamento,
      tonalizanteUsado,
      dataProcedimento,
      dataRetornoSugerido: dRetorno.toISOString().slice(0, 10),
      observacoes,
      retornoRealizado: fichaEdicao?.retornoRealizado || false,
    };

    salvarAnamneseCabeloSalao(novaFicha, salaoId);
    toast.success('Ficha capilar salva com sucesso!');
    setModalAberto(false);
    recarregar();
  };

  const handleExcluir = (id) => {
    if (window.confirm('Tem certeza que deseja excluir esta ficha capilar?')) {
      excluirAnamneseCabeloSalao(id, salaoId);
      toast.info('Ficha removida.');
      recarregar();
    }
  };

  const handleToggleRetorno = (f) => {
    const atualizada = { ...f, retornoRealizado: !f.retornoRealizado };
    salvarAnamneseCabeloSalao(atualizada, salaoId);
    toast.success(atualizada.retornoRealizado ? 'Tratamento de retorno marcado como Concluído!' : 'Status atualizado.');
    recarregar();
  };

  const handleEnviarWppRetorno = (f) => {
    const dFmt = (f.dataRetornoSugerido || '').split('-').reverse().join('/');
    const msg = encodeURIComponent(
      `Olá, *${f.clienteNome}*! Tudo bem? 💇‍♀️✨\n\nAqui é do *${configSalao?.nomeSalao || 'Salão de Beleza'}*! Estamos acompanhando o resultado do seu procedimento de *${f.procedimento}*!\n\nPara manter a cor radiante, matizada e a fibra capilar profundamente hidratada e selada, seu tratamento de retorno pós-química está previsto para *${dFmt}*.\n\nPodemos reservar o seu horário para o seu Cronograma Capilar? 🥰`
    );
    const tel = (f.clienteTelefone || '').replace(/\D/g, '');
    window.open(`https://wa.me/55${tel}?text=${msg}`, '_blank');
  };

  const fichasFiltradas = fichas.filter((f) => {
    const termo = filtroBusca.toLowerCase();
    return (
      (f.clienteNome || '').toLowerCase().includes(termo) ||
      (f.procedimento || '').toLowerCase().includes(termo) ||
      (f.tonalizanteUsado || '').toLowerCase().includes(termo)
    );
  });

  return (
    <div style={{ marginTop: '16px' }}>
      {/* Banner de Especialidade Cabelo */}
      <div
        style={{
          background: 'linear-gradient(135deg, rgba(234, 179, 8, 0.2) 0%, rgba(15, 23, 42, 0.9) 100%)',
          border: '1.5px solid rgba(234, 179, 8, 0.45)',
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
              background: 'linear-gradient(135deg, #eab308 0%, #ca8a04 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '28px',
              boxShadow: '0 8px 24px rgba(234, 179, 8, 0.4)',
            }}
          >
            💇‍♀️
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.35rem', fontWeight: 800, color: '#f8fafc' }}>
              Cabelo Feminino & Mechas Iluminadas
            </h2>
            <p style={{ margin: '4px 0 0', fontSize: '0.85rem', color: '#fef08a' }}>
              Ficha Técnica de Colorimetria, Morena Iluminada, Teste de Mecha e Cronograma Capilar.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={abrirModalNovaFicha}
          style={{
            background: 'linear-gradient(135deg, #eab308 0%, #d97706 100%)',
            border: 'none',
            color: '#0f172a',
            borderRadius: '12px',
            padding: '12px 20px',
            fontWeight: 800,
            fontSize: '0.92rem',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            boxShadow: '0 4px 16px rgba(234, 179, 8, 0.4)',
          }}
        >
          <span>➕</span> Nova Ficha Capilar
        </button>
      </div>

      {/* Cards de Métricas */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px', marginBottom: '20px' }}>
        <div style={{ background: 'rgba(15, 23, 42, 0.8)', border: '1px solid rgba(234, 179, 8, 0.3)', borderRadius: '12px', padding: '14px 18px' }}>
          <span style={{ fontSize: '0.75rem', color: '#fef08a', textTransform: 'uppercase', fontWeight: 700 }}>Clientes de Mechas</span>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#f8fafc', marginTop: '4px' }}>{fichas.length}</div>
        </div>
        <div style={{ background: 'rgba(15, 23, 42, 0.8)', border: '1px solid rgba(16, 185, 129, 0.3)', borderRadius: '12px', padding: '14px 18px' }}>
          <span style={{ fontSize: '0.75rem', color: '#6ee7b7', textTransform: 'uppercase', fontWeight: 700 }}>Cronogramas Realizados</span>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#34d399', marginTop: '4px' }}>
            {fichas.filter((f) => f.retornoRealizado).length}
          </div>
        </div>
        <div style={{ background: 'rgba(15, 23, 42, 0.8)', border: '1px solid rgba(245, 158, 11, 0.3)', borderRadius: '12px', padding: '14px 18px' }}>
          <span style={{ fontSize: '0.75rem', color: '#fcd34d', textTransform: 'uppercase', fontWeight: 700 }}>Lembretes a Enviar (28d)</span>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#fbbf24', marginTop: '4px' }}>
            {fichas.filter((f) => !f.retornoRealizado).length}
          </div>
        </div>
      </div>

      {/* Busca */}
      <div style={{ marginBottom: '16px' }}>
        <input
          type="text"
          placeholder="🔍 Buscar cliente, procedimento de mechas, tonalizante..."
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
              <th style={{ padding: '12px 16px', color: '#94a3b8' }}>Procedimento</th>
              <th style={{ padding: '12px 16px', color: '#94a3b8' }}>Fundo & Tonalizante</th>
              <th style={{ padding: '12px 16px', color: '#94a3b8' }}>Data</th>
              <th style={{ padding: '12px 16px', color: '#94a3b8' }}>Retorno Capilar</th>
              <th style={{ padding: '12px 16px', color: '#94a3b8', textAlign: 'center' }}>Ações</th>
            </tr>
          </thead>
          <tbody>
            {fichasFiltradas.length === 0 ? (
              <tr>
                <td colSpan={6} style={{ padding: '36px', textAlign: 'center', color: '#64748b' }}>
                  Nenhuma cliente cadastrada nesta especialidade capilar.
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
                  <td style={{ padding: '12px 16px', color: '#facc15', fontWeight: 600 }}>{f.procedimento}</td>
                  <td style={{ padding: '12px 16px', color: '#cbd5e1' }}>
                    <div>{f.fundoClareamento}</div>
                    {f.tonalizanteUsado && <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>Fórmula: {f.tonalizanteUsado}</div>}
                  </td>
                  <td style={{ padding: '12px 16px', color: '#94a3b8' }}>
                    {f.dataProcedimento ? f.dataProcedimento.split('-').reverse().join('/') : '-'}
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
                        title="Enviar Lembrete de Cronograma via WhatsApp"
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
                          background: 'rgba(234, 179, 8, 0.15)',
                          border: '1px solid rgba(234, 179, 8, 0.4)',
                          color: '#facc15',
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
              border: '1.5px solid rgba(234, 179, 8, 0.5)',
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
                💇‍♀️ {fichaEdicao ? 'Editar Ficha Capilar' : 'Nova Ficha de Mechas & Visagismo'}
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
                  placeholder="Ex: Carla Silveira"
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
                  <label style={{ display: 'block', color: '#94a3b8', fontSize: '0.8rem', marginBottom: '4px' }}>Procedimento Realizado</label>
                  <select
                    value={procedimento}
                    onChange={(e) => setProcedimento(e.target.value)}
                    style={{ width: '100%', padding: '8px 10px', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#fff', boxSizing: 'border-box' }}
                  >
                    <option value="Morena Iluminada / Mechas">Morena Iluminada</option>
                    <option value="Loiro Platinado / Baby Lights">Baby Lights / Loiro Luxo</option>
                    <option value="Corte Visagista + Escova">Corte Visagista Feminino</option>
                    <option value="Cronograma Capilar Profundo">Cronograma Capilar</option>
                    <option value="Coloração de Raiz / Global">Coloração Global</option>
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', color: '#94a3b8', fontSize: '0.8rem', marginBottom: '4px' }}>Fundo de Clareamento</label>
                  <select
                    value={fundoClareamento}
                    onChange={(e) => setFundoClareamento(e.target.value)}
                    style={{ width: '100%', padding: '8px 10px', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#fff', boxSizing: 'border-box' }}
                  >
                    <option value="Fundo 7 (Laranja/Amarelo)">Fundo 7 (Caramelo / Mel)</option>
                    <option value="Fundo 8 (Amarelo Claro)">Fundo 8 (Doce de Leite / Dourado)</option>
                    <option value="Fundo 9 (Amarelo Muito Claro)">Fundo 9 (Pérola / Areia)</option>
                    <option value="Fundo 10 (Claríssimo)">Fundo 10 (Platinado / Gelo)</option>
                    <option value="Sem Descoloração (Apenas Corte/Tratamento)">Sem Descoloração</option>
                  </select>
                </div>
              </div>

              <div>
                <label style={{ display: 'block', color: '#94a3b8', fontSize: '0.8rem', marginBottom: '4px' }}>Fórmula do Tonalizante / Matizador</label>
                <input
                  type="text"
                  value={tonalizanteUsado}
                  onChange={(e) => setTonalizanteUsado(e.target.value)}
                  placeholder="Ex: Color Touch 8/73 + 7/0 com emulsão 1,9%..."
                  style={{ width: '100%', padding: '8px 12px', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#fff', boxSizing: 'border-box' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', color: '#94a3b8', fontSize: '0.8rem', marginBottom: '4px' }}>Data do Procedimento</label>
                <input
                  type="date"
                  value={dataProcedimento}
                  onChange={(e) => setDataProcedimento(e.target.value)}
                  style={{ width: '100%', padding: '8px 12px', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#fff', boxSizing: 'border-box' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', color: '#94a3b8', fontSize: '0.8rem', marginBottom: '4px' }}>Diagnóstico Capilar / Cuidados Home Care</label>
                <textarea
                  rows={2}
                  value={observacoes}
                  onChange={(e) => setObservacoes(e.target.value)}
                  placeholder="Ex: Fios finos, orientada a usar máscara nutritiva e protetor térmico..."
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
                  style={{ padding: '8px 20px', background: 'linear-gradient(135deg, #eab308 0%, #d97706 100%)', color: '#0f172a', border: 'none', borderRadius: '8px', fontWeight: 700, cursor: 'pointer' }}
                >
                  Salvar Ficha Capilar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
