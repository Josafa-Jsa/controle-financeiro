// src/pages/SalaoBeleza/ModalLancamentoSalao.jsx
import React, { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import {
  salvarLancamentoFinanceiroSalao,
  CATEGORIAS_DESPESAS_SALAO,
  CATEGORIAS_RECEITAS_SALAO,
  FORMAS_PAGAMENTO_SALAO,
} from '../../services/salaoBelezaService';

export default function ModalLancamentoSalao({
  isOpen,
  onClose,
  onSalvo,
  tipoInicial = 'Pagar',
  lancamentoParaEditar = null,
  salaoId,
  salaoNome,
}) {
  const [tipo, setTipo] = useState(tipoInicial);
  const [descricao, setDescricao] = useState('');
  const [categoria, setCategoria] = useState('');
  const [valor, setValor] = useState('');
  const [dataVencimento, setDataVencimento] = useState(new Date().toISOString().slice(0, 10));
  const [status, setStatus] = useState('Pendente'); // 'Pendente' | 'Pago' | 'Recebido'
  const [dataPagamento, setDataPagamento] = useState('');
  const [formaPagamento, setFormaPagamento] = useState('PIX');
  const [fornecedorOuCliente, setFornecedorOuCliente] = useState('');
  const [observacoes, setObservacoes] = useState('');
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (isOpen) {
      if (lancamentoParaEditar) {
        setTipo(lancamentoParaEditar.tipo || 'Pagar');
        setDescricao(lancamentoParaEditar.descricao || '');
        setCategoria(lancamentoParaEditar.categoria || '');
        setValor(lancamentoParaEditar.valor ? String(lancamentoParaEditar.valor) : '');
        setDataVencimento(lancamentoParaEditar.dataVencimento || new Date().toISOString().slice(0, 10));
        setStatus(lancamentoParaEditar.status || 'Pendente');
        setDataPagamento(lancamentoParaEditar.dataPagamento || '');
        setFormaPagamento(lancamentoParaEditar.formaPagamento || 'PIX');
        setFornecedorOuCliente(lancamentoParaEditar.fornecedorOuCliente || '');
        setObservacoes(lancamentoParaEditar.observacoes || '');
      } else {
        const tp = tipoInicial || 'Pagar';
        setTipo(tp);
        setDescricao('');
        setCategoria(tp === 'Pagar' ? CATEGORIAS_DESPESAS_SALAO[0] : CATEGORIAS_RECEITAS_SALAO[0]);
        setValor('');
        setDataVencimento(new Date().toISOString().slice(0, 10));
        setStatus('Pendente');
        setDataPagamento('');
        setFormaPagamento('PIX');
        setFornecedorOuCliente('');
        setObservacoes('');
      }
    }
  }, [isOpen, tipoInicial, lancamentoParaEditar]);

  // Se trocar o tipo, atualiza categoria padrão se a atual for incompatível
  const handleTrocarTipo = (novoTipo) => {
    setTipo(novoTipo);
    if (novoTipo === 'Pagar') {
      if (!CATEGORIAS_DESPESAS_SALAO.includes(categoria)) {
        setCategoria(CATEGORIAS_DESPESAS_SALAO[0]);
      }
      if (status === 'Recebido') setStatus('Pago');
    } else {
      if (!CATEGORIAS_RECEITAS_SALAO.includes(categoria)) {
        setCategoria(CATEGORIAS_RECEITAS_SALAO[0]);
      }
      if (status === 'Pago') setStatus('Recebido');
    }
  };

  if (!isOpen) return null;

  const categoriasDisponiveis = tipo === 'Pagar' ? CATEGORIAS_DESPESAS_SALAO : CATEGORIAS_RECEITAS_SALAO;

  const handleSubmit = (e) => {
    e.preventDefault();
    const valNum = Number(String(valor).replace(',', '.'));
    if (isNaN(valNum) || valNum <= 0) {
      toast.warn('⚠️ Informe um valor numérico válido.');
      return;
    }

    if (!descricao.trim()) {
      toast.warn('⚠️ Informe uma descrição para o lançamento financeiro.');
      return;
    }

    setSalvando(true);
    try {
      const payload = {
        id: lancamentoParaEditar?.id || null,
        tipo,
        descricao: descricao.trim(),
        categoria,
        valor: valNum,
        dataVencimento,
        status,
        dataPagamento: (status === 'Pago' || status === 'Recebido') ? (dataPagamento || new Date().toISOString().slice(0, 10)) : null,
        formaPagamento,
        fornecedorOuCliente: fornecedorOuCliente.trim(),
        observacoes: observacoes.trim(),
      };

      const salvo = salvarLancamentoFinanceiroSalao(salaoId, payload);
      toast.success(
        `✅ ${tipo === 'Pagar' ? 'Despesa' : 'Receita'} "${salvo.descricao}" salva com sucesso!`
      );

      if (onSalvo) onSalvo(salvo);
      onClose();
    } catch (err) {
      console.error('Erro ao salvar lançamento:', err);
      toast.error('Erro ao salvar lançamento: ' + (err.message || 'Tente novamente.'));
    } finally {
      setSalvando(false);
    }
  };

  const ehPagar = tipo === 'Pagar';

  return (
    <div
      className="modal-overlay"
      onClick={onClose}
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        background: 'rgba(5, 8, 16, 0.88)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 99999,
        padding: '16px',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: '#0f172a',
          border: `1.5px solid ${ehPagar ? 'rgba(239, 68, 68, 0.5)' : 'rgba(16, 185, 129, 0.5)'}`,
          borderRadius: '16px',
          width: '100%',
          maxWidth: '560px',
          maxHeight: '92vh',
          boxShadow: `0 25px 60px rgba(0, 0, 0, 0.7), 0 0 35px ${ehPagar ? 'rgba(239, 68, 68, 0.25)' : 'rgba(16, 185, 129, 0.25)'}`,
          overflowY: 'auto',
          display: 'flex',
          flexDirection: 'column',
          animation: 'fadeInModal 0.25s ease-out',
        }}
      >
        {/* Header do Modal */}
        <div
          style={{
            padding: '18px 22px',
            background: ehPagar
              ? 'linear-gradient(135deg, rgba(239, 68, 68, 0.2) 0%, rgba(185, 28, 28, 0.25) 100%)'
              : 'linear-gradient(135deg, rgba(16, 185, 129, 0.2) 0%, rgba(5, 150, 105, 0.25) 100%)',
            borderBottom: '1px solid #1e293b',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontSize: '24px' }}>{ehPagar ? '💸' : '💰'}</span>
            <div>
              <h3 style={{ margin: 0, fontSize: '16.5px', color: '#f8fafc', fontWeight: 800 }}>
                {lancamentoParaEditar ? 'Editar Lançamento' : ehPagar ? 'Nova Conta a Pagar (Gasto / Despesa)' : 'Nova Conta a Receber (Receita / Venda)'}
              </h3>
              <span style={{ fontSize: '12px', color: '#94a3b8' }}>
                Salão: <strong style={{ color: ehPagar ? '#f87171' : '#34d399' }}>{salaoNome || 'Meu Salão'}</strong>
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{
              background: 'transparent',
              border: 'none',
              color: '#94a3b8',
              fontSize: '20px',
              cursor: 'pointer',
              lineHeight: 1,
            }}
          >
            ✕
          </button>
        </div>

        {/* Formulário */}
        <form onSubmit={handleSubmit} style={{ padding: '22px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Alternador de Tipo: Despesa ou Receita */}
          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
              🏷️ Tipo de Lançamento:
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              <button
                type="button"
                onClick={() => handleTrocarTipo('Pagar')}
                style={{
                  padding: '10px',
                  borderRadius: '8px',
                  border: ehPagar ? '2px solid #ef4444' : '1px solid #334155',
                  background: ehPagar ? 'rgba(239, 68, 68, 0.25)' : '#1e293b',
                  color: ehPagar ? '#f87171' : '#94a3b8',
                  fontWeight: 800,
                  fontSize: '13px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  transition: 'all 0.15s ease',
                }}
              >
                <span>🔴</span> Conta a Pagar (Despesa)
              </button>

              <button
                type="button"
                onClick={() => handleTrocarTipo('Receber')}
                style={{
                  padding: '10px',
                  borderRadius: '8px',
                  border: !ehPagar ? '2px solid #10b981' : '1px solid #334155',
                  background: !ehPagar ? 'rgba(16, 185, 129, 0.25)' : '#1e293b',
                  color: !ehPagar ? '#34d399' : '#94a3b8',
                  fontWeight: 800,
                  fontSize: '13px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  transition: 'all 0.15s ease',
                }}
              >
                <span>🟢</span> Conta a Receber (Receita)
              </button>
            </div>
          </div>

          {/* Descrição do Lançamento */}
          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#f8fafc', marginBottom: '6px' }}>
              📝 Descrição do Lançamento: *
            </label>
            <input
              type="text"
              required
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              placeholder={ehPagar ? 'Ex: Compra de Tinturas e Shampoos L\'Oréal' : 'Ex: Venda de Kit Home Care Pós-Química'}
              style={{
                width: '100%',
                padding: '10px 12px',
                background: '#1e293b',
                border: '1px solid #334155',
                borderRadius: '8px',
                color: '#ffffff',
                fontSize: '13.5px',
                boxSizing: 'border-box',
              }}
            />
          </div>

          {/* Grid: Categoria e Valor */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                📂 Categoria: *
              </label>
              <select
                value={categoria}
                onChange={(e) => setCategoria(e.target.value)}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  background: '#1e293b',
                  border: '1px solid #334155',
                  borderRadius: '8px',
                  color: '#ffffff',
                  fontSize: '13px',
                  boxSizing: 'border-box',
                  cursor: 'pointer',
                }}
              >
                {categoriasDisponiveis.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#f8fafc', marginBottom: '6px' }}>
                💰 Valor (R$): *
              </label>
              <div style={{ position: 'relative' }}>
                <span style={{ position: 'absolute', left: '12px', top: '10px', color: ehPagar ? '#f87171' : '#34d399', fontWeight: 800 }}>R$</span>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={valor}
                  onChange={(e) => setValor(e.target.value)}
                  placeholder="0.00"
                  style={{
                    width: '100%',
                    padding: '10px 12px 10px 38px',
                    background: '#1e293b',
                    border: `1.5px solid ${ehPagar ? '#ef4444' : '#10b981'}`,
                    borderRadius: '8px',
                    color: '#ffffff',
                    fontSize: '15px',
                    fontWeight: 800,
                    outline: 'none',
                    boxSizing: 'border-box',
                  }}
                />
              </div>
            </div>
          </div>

          {/* Grid: Data de Vencimento e Fornecedor / Cliente */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                📅 Data de Vencimento: *
              </label>
              <input
                type="date"
                required
                value={dataVencimento}
                onChange={(e) => setDataVencimento(e.target.value)}
                style={{
                  width: '100%',
                  padding: '9px 12px',
                  background: '#1e293b',
                  border: '1px solid #334155',
                  borderRadius: '8px',
                  color: '#ffffff',
                  fontSize: '13px',
                  boxSizing: 'border-box',
                }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                👤 {ehPagar ? 'Fornecedor / Beneficiário:' : 'Cliente / Pagador:'}
              </label>
              <input
                type="text"
                value={fornecedorOuCliente}
                onChange={(e) => setFornecedorOuCliente(e.target.value)}
                placeholder={ehPagar ? 'Ex: Distribuidora Alpha Cosméticos' : 'Ex: Cliente Carla Silva'}
                style={{
                  width: '100%',
                  padding: '9px 12px',
                  background: '#1e293b',
                  border: '1px solid #334155',
                  borderRadius: '8px',
                  color: '#ffffff',
                  fontSize: '13px',
                  boxSizing: 'border-box',
                }}
              />
            </div>
          </div>

          {/* Grid: Status da Conta e Forma de Pagamento */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                ⚡ Situação / Status:
              </label>
              <select
                value={status}
                onChange={(e) => {
                  const s = e.target.value;
                  setStatus(s);
                  if ((s === 'Pago' || s === 'Recebido') && !dataPagamento) {
                    setDataPagamento(new Date().toISOString().slice(0, 10));
                  }
                }}
                style={{
                  width: '100%',
                  padding: '9px 12px',
                  background: '#1e293b',
                  border: '1px solid #334155',
                  borderRadius: '8px',
                  color: '#ffffff',
                  fontSize: '13px',
                  boxSizing: 'border-box',
                  cursor: 'pointer',
                }}
              >
                <option value="Pendente">⏳ Pendente (Aberto)</option>
                <option value={ehPagar ? 'Pago' : 'Recebido'}>
                  {ehPagar ? '✅ Já Pago (Liquidado)' : '✅ Já Recebido (Entrada Efetivada)'}
                </option>
              </select>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                💳 Forma de Pagamento:
              </label>
              <select
                value={formaPagamento}
                onChange={(e) => setFormaPagamento(e.target.value)}
                style={{
                  width: '100%',
                  padding: '9px 12px',
                  background: '#1e293b',
                  border: '1px solid #334155',
                  borderRadius: '8px',
                  color: '#ffffff',
                  fontSize: '13px',
                  boxSizing: 'border-box',
                  cursor: 'pointer',
                }}
              >
                {FORMAS_PAGAMENTO_SALAO.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Se estiver pago/recebido, permite informar data do pagamento */}
          {(status === 'Pago' || status === 'Recebido') && (
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#34d399', marginBottom: '6px' }}>
                🗓️ Data da Liquidação / Pagamento Efetivado:
              </label>
              <input
                type="date"
                required
                value={dataPagamento || new Date().toISOString().slice(0, 10)}
                onChange={(e) => setDataPagamento(e.target.value)}
                style={{
                  width: '100%',
                  padding: '9px 12px',
                  background: '#1e293b',
                  border: '1.5px solid #10b981',
                  borderRadius: '8px',
                  color: '#ffffff',
                  fontSize: '13px',
                  boxSizing: 'border-box',
                }}
              />
            </div>
          )}

          {/* Observações Opcionais */}
          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
              📌 Observações (Opcional):
            </label>
            <textarea
              rows={2}
              value={observacoes}
              onChange={(e) => setObservacoes(e.target.value)}
              placeholder="Ex: Nota fiscal nº 4520, pagamento via chave celular..."
              style={{
                width: '100%',
                padding: '8px 12px',
                background: '#1e293b',
                border: '1px solid #334155',
                borderRadius: '8px',
                color: '#ffffff',
                fontSize: '12.5px',
                boxSizing: 'border-box',
                resize: 'none',
              }}
            />
          </div>

          {/* Botões do Rodapé */}
          <div style={{ display: 'flex', gap: '10px', marginTop: '6px', borderTop: '1px solid #1e293b', paddingTop: '16px' }}>
            <button
              type="button"
              onClick={onClose}
              disabled={salvando}
              style={{
                flex: 1,
                padding: '11px',
                borderRadius: '8px',
                border: '1px solid #334155',
                background: '#1e293b',
                color: '#cbd5e1',
                fontWeight: 600,
                fontSize: '13px',
                cursor: salvando ? 'not-allowed' : 'pointer',
              }}
            >
              Cancelar
            </button>

            <button
              type="submit"
              disabled={salvando}
              style={{
                flex: 2,
                padding: '11px',
                borderRadius: '8px',
                border: 'none',
                background: ehPagar
                  ? 'linear-gradient(135deg, #ef4444 0%, #b91c1c 100%)'
                  : 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                color: '#ffffff',
                fontWeight: 800,
                fontSize: '13.5px',
                cursor: salvando ? 'not-allowed' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                boxShadow: ehPagar ? '0 4px 14px rgba(239, 68, 68, 0.4)' : '0 4px 14px rgba(16, 185, 129, 0.4)',
              }}
            >
              {salvando ? '⏳ Gravando...' : `💾 Salvar ${ehPagar ? 'Despesa' : 'Receita'}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
