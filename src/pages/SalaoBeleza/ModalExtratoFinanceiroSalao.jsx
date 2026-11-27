// src/pages/SalaoBeleza/ModalExtratoFinanceiroSalao.jsx
/**
 * MODAL DE EXTRATO FINANCEIRO E RELATÓRIO DE LUCROS DO SALÃO
 * Visualização e impressão oficial do Demonstrativo de Resultados do Salão
 * Desenvolvido por JSA Soluções Tecnológicas © 2026
 */

import React, { useRef } from 'react';

export default function ModalExtratoFinanceiroSalao({
  isOpen,
  onClose,
  dadosFinanceiros,
  salaoNome,
  configSalao,
  periodoNome,
}) {
  const printAreaRef = useRef(null);

  if (!isOpen || !dadosFinanceiros) return null;

  const {
    faturamentoServicosRealizado = 0,
    totalReceitasExtrasRecebidas = 0,
    totalReceitasRealizadas = 0,
    totalDespesasPagas = 0,
    lucroLiquidoReal = 0,
    margemLucroPercentual = 0,
    faturamentoServicosPendente = 0,
    totalReceitasExtrasPendentes = 0,
    totalPrevisaoReceber = 0,
    totalDespesasPendentes = 0,
    totalPrevisaoPagar = 0,
    lucroLiquidoProjetado = 0,
    agendamentosPeriodo = [],
    lancamentosPeriodo = [],
  } = dadosFinanceiros;

  const handlePrint = () => {
    window.print();
  };

  // Monta lista cronológica de todas as movimentações realizadas
  const movimentacoes = [];

  // 1. Procedimentos e agendamentos concluídos
  agendamentosPeriodo
    .filter((a) => a.status === 'concluido' || a.status === 'confirmado')
    .forEach((a) => {
      movimentacoes.push({
        id: `agd_${a.id}`,
        data: a.data,
        descricao: `${a.servico || 'Serviço'} (${a.clienteNome || 'Cliente'})`,
        tipo: 'Receita',
        origem: 'Procedimento / Agenda',
        categoria: 'Atendimento Salão',
        formaPagamento: a.formaPagamento || 'PIX',
        valor: Number(a.valor || 0),
        status: 'Realizado',
      });
    });

  // 2. Lançamentos de despesas e receitas extras
  lancamentosPeriodo.forEach((l) => {
    const isReceita = l.tipo === 'Receber';
    const isPagoOuRecebido = l.status === 'Pago' || l.status === 'Recebido' || Boolean(l.dataPagamento);
    movimentacoes.push({
      id: `lan_${l.id}`,
      data: l.dataPagamento || l.dataVencimento,
      descricao: l.descricao + (l.fornecedorOuCliente ? ` - ${l.fornecedorOuCliente}` : ''),
      tipo: isReceita ? 'Receita' : 'Despesa',
      origem: isReceita ? 'Receita Avulsa' : 'Despesa Operacional',
      categoria: l.categoria || 'Geral',
      formaPagamento: l.formaPagamento || 'PIX',
      valor: Number(l.valor || 0),
      status: isPagoOuRecebido ? 'Efetivado' : 'Pendente',
    });
  });

  // Ordenar por data decrescente
  movimentacoes.sort((a, b) => (b.data || '').localeCompare(a.data || ''));

  return (
    <div
      className="modal-overlay"
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(5, 7, 15, 0.88)',
        backdropFilter: 'blur(8px)',
        zIndex: 10000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
      }}
    >
      <div
        className="modal-container dark-neon-card"
        style={{
          width: '100%',
          maxWidth: '850px',
          maxHeight: '90vh',
          background: 'linear-gradient(145deg, #0b0f19 0%, #131b2e 100%)',
          borderRadius: '20px',
          border: '1px solid rgba(56, 189, 248, 0.3)',
          boxShadow: '0 25px 60px rgba(0, 0, 0, 0.8), 0 0 30px rgba(56, 189, 248, 0.15)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          animation: 'fadeInUp 0.25s ease-out',
        }}
      >
        {/* Cabeçalho do Modal (Fixo) */}
        <div
          style={{
            padding: '18px 24px',
            borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            background: 'rgba(15, 23, 42, 0.7)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <span style={{ fontSize: '24px' }}>📊</span>
            <div>
              <h3 style={{ margin: 0, color: '#f8fafc', fontSize: '1.2rem', fontWeight: 700 }}>
                Extrato Financeiro & DRE do Salão
              </h3>
              <p style={{ margin: 0, color: '#94a3b8', fontSize: '0.82rem' }}>
                Período: <strong>{periodoNome}</strong> • Estabelecimento: <strong>{salaoNome || configSalao?.nomeSalao || 'Salão de Beleza'}</strong>
              </p>
            </div>
          </div>
          <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
            <button
              type="button"
              onClick={handlePrint}
              style={{
                background: 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)',
                border: 'none',
                color: '#fff',
                padding: '8px 16px',
                borderRadius: '8px',
                fontWeight: 600,
                fontSize: '0.85rem',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                boxShadow: '0 2px 10px rgba(59, 130, 246, 0.4)',
              }}
            >
              🖨️ Imprimir / Salvar PDF
            </button>
            <button
              onClick={onClose}
              type="button"
              style={{
                background: 'rgba(255, 255, 255, 0.06)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                borderRadius: '8px',
                color: '#94a3b8',
                width: '32px',
                height: '32px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '16px',
              }}
            >
              ✕
            </button>
          </div>
        </div>

        {/* Área de Visualização e Impressão */}
        <div
          ref={printAreaRef}
          className="print-extrato-area"
          style={{
            padding: '24px',
            overflowY: 'auto',
            flex: 1,
            color: '#f8fafc',
          }}
        >
          {/* Identificação Institucional */}
          <div
            style={{
              padding: '16px 20px',
              borderRadius: '12px',
              background: 'rgba(15, 23, 42, 0.6)',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              marginBottom: '20px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '12px',
            }}
          >
            <div>
              <h2 style={{ margin: '0 0 4px 0', fontSize: '1.25rem', color: '#38bdf8', fontWeight: 800 }}>
                {salaoNome || configSalao?.nomeSalao || 'SALÃO DE BELEZA & ESTÉTICA'}
              </h2>
              <div style={{ fontSize: '0.82rem', color: '#94a3b8' }}>
                {configSalao?.endereco && <span>{configSalao.endereco} • </span>}
                {configSalao?.cidadeUf && <span>{configSalao.cidadeUf} • </span>}
                {configSalao?.telefone && <span>WhatsApp: {configSalao.telefone}</span>}
              </div>
            </div>
            <div style={{ textAlign: 'right', fontSize: '0.8rem', color: '#94a3b8' }}>
              <div>Emissão: <strong>{new Date().toLocaleDateString('pt-BR')} às {new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</strong></div>
              <div>Período: <strong style={{ color: '#fff' }}>{periodoNome}</strong></div>
            </div>
          </div>

          {/* Cards de Resumo Consolidado */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
              gap: '14px',
              marginBottom: '24px',
            }}
          >
            {/* Total Receitas Realizadas */}
            <div
              style={{
                background: 'rgba(16, 185, 129, 0.08)',
                border: '1px solid rgba(16, 185, 129, 0.3)',
                borderRadius: '12px',
                padding: '14px 16px',
              }}
            >
              <span style={{ fontSize: '0.75rem', textTransform: 'uppercase', color: '#10b981', fontWeight: 700 }}>
                Entradas Realizadas
              </span>
              <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#34d399', marginTop: '4px' }}>
                R$ {Number(totalReceitasRealizadas || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </div>
              <div style={{ fontSize: '0.72rem', color: '#94a3b8', marginTop: '2px' }}>
                Serviços: R$ {Number(faturamentoServicosRealizado || 0).toFixed(2)} | Extras: R$ {Number(totalReceitasExtrasRecebidas || 0).toFixed(2)}
              </div>
            </div>

            {/* Total Despesas Pagas */}
            <div
              style={{
                background: 'rgba(244, 63, 94, 0.08)',
                border: '1px solid rgba(244, 63, 94, 0.3)',
                borderRadius: '12px',
                padding: '14px 16px',
              }}
            >
              <span style={{ fontSize: '0.75rem', textTransform: 'uppercase', color: '#f43f5e', fontWeight: 700 }}>
                Despesas Pagas
              </span>
              <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#fb7185', marginTop: '4px' }}>
                R$ {Number(totalDespesasPagas || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </div>
              <div style={{ fontSize: '0.72rem', color: '#94a3b8', marginTop: '2px' }}>
                Gastos fixos e variáveis liquidados
              </div>
            </div>

            {/* Lucro Líquido Real */}
            <div
              style={{
                background: Number(lucroLiquidoReal || 0) >= 0 ? 'rgba(56, 189, 248, 0.1)' : 'rgba(239, 68, 68, 0.1)',
                border: `1px solid ${Number(lucroLiquidoReal || 0) >= 0 ? 'rgba(56, 189, 248, 0.4)' : 'rgba(239, 68, 68, 0.4)'}`,
                borderRadius: '12px',
                padding: '14px 16px',
              }}
            >
              <span style={{ fontSize: '0.75rem', textTransform: 'uppercase', color: Number(lucroLiquidoReal || 0) >= 0 ? '#38bdf8' : '#f87171', fontWeight: 700 }}>
                Lucro Líquido Real ({Number(margemLucroPercentual || 0)}%)
              </span>
              <div style={{ fontSize: '1.35rem', fontWeight: 800, color: Number(lucroLiquidoReal || 0) >= 0 ? '#67e8f9' : '#f87171', marginTop: '4px' }}>
                R$ {Number(lucroLiquidoReal || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </div>
              <div style={{ fontSize: '0.72rem', color: '#94a3b8', marginTop: '2px' }}>
                Resultado líquido em caixa
              </div>
            </div>

            {/* Projeção Prevista */}
            <div
              style={{
                background: 'rgba(168, 85, 247, 0.08)',
                border: '1px solid rgba(168, 85, 247, 0.3)',
                borderRadius: '12px',
                padding: '14px 16px',
              }}
            >
              <span style={{ fontSize: '0.75rem', textTransform: 'uppercase', color: '#c084fc', fontWeight: 700 }}>
                Previsão Pendente
              </span>
              <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#d8b4fe', marginTop: '4px' }}>
                R$ {(Number(totalPrevisaoReceber || 0) - Number(totalPrevisaoPagar || 0)).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </div>
              <div style={{ fontSize: '0.72rem', color: '#94a3b8', marginTop: '2px' }}>
                A receber: R$ {Number(totalPrevisaoReceber || 0).toFixed(2)} | A pagar: R$ {Number(totalPrevisaoPagar || 0).toFixed(2)}
              </div>
            </div>
          </div>

          {/* Tabela de Transações e Movimentações */}
          <div style={{ marginBottom: '20px' }}>
            <h4 style={{ margin: '0 0 10px 0', fontSize: '0.95rem', color: '#cbd5e1', fontWeight: 600 }}>
              Detalhamento de Transações do Período ({movimentacoes.length})
            </h4>

            {movimentacoes.length === 0 ? (
              <div style={{ padding: '24px', textAlign: 'center', background: 'rgba(15, 23, 42, 0.4)', borderRadius: '10px', color: '#94a3b8' }}>
                Nenhuma movimentação registrada no período selecionado.
              </div>
            ) : (
              <div style={{ overflowX: 'auto', borderRadius: '10px', border: '1px solid rgba(255, 255, 255, 0.08)' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.83rem', textAlign: 'left' }}>
                  <thead>
                    <tr style={{ background: 'rgba(15, 23, 42, 0.9)', borderBottom: '1px solid rgba(255, 255, 255, 0.1)' }}>
                      <th style={{ padding: '10px 12px', color: '#94a3b8', fontWeight: 600 }}>Data</th>
                      <th style={{ padding: '10px 12px', color: '#94a3b8', fontWeight: 600 }}>Descrição</th>
                      <th style={{ padding: '10px 12px', color: '#94a3b8', fontWeight: 600 }}>Categoria / Origem</th>
                      <th style={{ padding: '10px 12px', color: '#94a3b8', fontWeight: 600 }}>Tipo</th>
                      <th style={{ padding: '10px 12px', color: '#94a3b8', fontWeight: 600 }}>Forma Pagto</th>
                      <th style={{ padding: '10px 12px', color: '#94a3b8', fontWeight: 600, textAlign: 'right' }}>Valor</th>
                    </tr>
                  </thead>
                  <tbody>
                    {movimentacoes.map((item, idx) => {
                      const isRec = item.tipo === 'Receita';
                      const isEfetivado = item.status === 'Realizado' || item.status === 'Efetivado';
                      return (
                        <tr
                          key={item.id || idx}
                          style={{
                            background: idx % 2 === 0 ? 'rgba(255, 255, 255, 0.02)' : 'transparent',
                            borderBottom: '1px solid rgba(255, 255, 255, 0.04)',
                            opacity: isEfetivado ? 1 : 0.75,
                          }}
                        >
                          <td style={{ padding: '8px 12px', color: '#cbd5e1', whiteSpace: 'nowrap' }}>
                            {item.data ? item.data.split('-').reverse().join('/') : '-'}
                          </td>
                          <td style={{ padding: '8px 12px', color: '#f1f5f9', fontWeight: 500 }}>
                            {item.descricao}
                          </td>
                          <td style={{ padding: '8px 12px', color: '#94a3b8' }}>
                            {item.categoria}
                          </td>
                          <td style={{ padding: '8px 12px' }}>
                            <span
                              style={{
                                display: 'inline-block',
                                padding: '2px 8px',
                                borderRadius: '6px',
                                fontSize: '0.72rem',
                                fontWeight: 700,
                                background: isRec ? 'rgba(16, 185, 129, 0.15)' : 'rgba(244, 63, 94, 0.15)',
                                color: isRec ? '#34d399' : '#fb7185',
                                border: `1px solid ${isRec ? 'rgba(16, 185, 129, 0.3)' : 'rgba(244, 63, 94, 0.3)'}`,
                              }}
                            >
                              {item.tipo} {isEfetivado ? '✓' : '(Pendente)'}
                            </span>
                          </td>
                          <td style={{ padding: '8px 12px', color: '#cbd5e1' }}>
                            {item.formaPagamento}
                          </td>
                          <td
                            style={{
                              padding: '8px 12px',
                              textAlign: 'right',
                              fontWeight: 700,
                              color: isRec ? '#10b981' : '#f43f5e',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {isRec ? '+ ' : '- '} R$ {item.valor.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Rodapé Oficial da Impressão */}
          <div
            style={{
              paddingTop: '16px',
              borderTop: '1px solid rgba(255, 255, 255, 0.08)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              fontSize: '0.75rem',
              color: '#64748b',
            }}
          >
            <span>Relatório Oficial emitido pelo Módulo de Gestão Financeira Integrada</span>
            <span>JSA Soluções Tecnológicas © 2026</span>
          </div>
        </div>
      </div>
    </div>
  );
}
