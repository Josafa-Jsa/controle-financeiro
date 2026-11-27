// src/pages/Prevencao/ModalProdutosEnvolvidos.jsx
import React, { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import '../../components/Visual Geral do Sistema/modal.css';

export default function ModalProdutosEnvolvidos({
  isOpen,
  onClose,
  ocorrencia,
  onSave,
}) {
  const [listaProdutos, setListaProdutos] = useState([]);
  const [novoItem, setNovoItem] = useState({
    codigo: '',
    produto: '',
    unidadeMedida: 'UN', // 'UN' ou 'KG'
    quantidade: '1',
    valorUnitario: '',
    valorKg: '',
    total: '',
  });

  useEffect(() => {
    if (!isOpen || !ocorrencia) return;

    if (Array.isArray(ocorrencia.produtosEnvolvidos)) {
      setListaProdutos(ocorrencia.produtosEnvolvidos);
    } else {
      setListaProdutos([]);
    }

    setNovoItem({
      codigo: '',
      produto: '',
      unidadeMedida: 'UN',
      quantidade: '1',
      valorUnitario: '',
      valorKg: '',
      total: '',
    });
  }, [ocorrencia, isOpen]);

  useEffect(() => {
    const onEsc = (e) => e.key === 'Escape' && isOpen && onClose();
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [isOpen, onClose]);

  if (!isOpen || !ocorrencia) return null;

  const handleInputChange = (campo, valor) => {
    setNovoItem((prev) => {
      const atualizado = { ...prev, [campo]: valor };

      if (campo === 'unidadeMedida') {
        if (valor === 'KG') {
          const vlr = prev.valorUnitario || prev.valorKg || '';
          atualizado.valorKg = vlr;
          atualizado.valorUnitario = vlr;
          atualizado.quantidade = prev.quantidade && Number(prev.quantidade) > 0 ? String(prev.quantidade) : '1.000';
          if (vlr && atualizado.quantidade) {
            atualizado.total = (Number(vlr) * Number(atualizado.quantidade)).toFixed(2);
          }
        } else {
          const vlr = prev.valorKg || prev.valorUnitario || '';
          atualizado.valorUnitario = vlr;
          atualizado.valorKg = '';
          atualizado.quantidade = Math.max(1, Math.round(Number(prev.quantidade) || 1)).toString();
          if (vlr && atualizado.quantidade) {
            atualizado.total = (Number(vlr) * Number(atualizado.quantidade)).toFixed(2);
          }
        }
        return atualizado;
      }

      if (atualizado.unidadeMedida === 'KG') {
        const vKg = Number(campo === 'valorKg' ? valor : atualizado.valorKg) || 0;
        const peso = Number(campo === 'quantidade' ? valor : atualizado.quantidade) || 0;
        const tot = Number(campo === 'total' ? valor : atualizado.total) || 0;

        if (campo === 'quantidade') {
          // Usuário inseriu ou alterou o peso (kg): calcula o total
          if (vKg > 0 && peso > 0) {
            atualizado.total = (peso * vKg).toFixed(2);
          }
        } else if (campo === 'valorKg') {
          // Usuário inseriu o valor por kg
          atualizado.valorUnitario = valor;
          if (peso > 0 && vKg > 0) {
            atualizado.total = (peso * vKg).toFixed(2);
          } else if (tot > 0 && vKg > 0) {
            atualizado.quantidade = (tot / vKg).toFixed(3);
          }
        } else if (campo === 'total') {
          // Usuário inseriu o valor total da etiqueta: calcula o peso em kg
          if (vKg > 0 && tot > 0) {
            atualizado.quantidade = (tot / vKg).toFixed(3);
          }
        }
      } else {
        // UN
        const qtd = Number(campo === 'quantidade' ? valor : atualizado.quantidade) || 0;
        const vlr = Number(campo === 'valorUnitario' ? valor : atualizado.valorUnitario) || 0;
        if (campo === 'quantidade' || campo === 'valorUnitario') {
          atualizado.total = (qtd * vlr).toFixed(2);
        } else if (campo === 'total' && vlr > 0) {
          const tot = Number(valor) || 0;
          atualizado.quantidade = String(Math.max(1, Math.round(tot / vlr)));
        }
      }

      return atualizado;
    });
  };

  const handleAdicionarProduto = (e) => {
    e.preventDefault();

    if (!novoItem.produto.trim()) {
      toast.warn('Por favor, informe a descrição do produto.');
      return;
    }

    const isKg = novoItem.unidadeMedida === 'KG';
    const qtd = Number(novoItem.quantidade) || (isKg ? 1.000 : 1);
    const vlrUnit = isKg
      ? (Number(novoItem.valorKg) || 0)
      : (Number(novoItem.valorUnitario) || 0);
    const totalCalc = Number(novoItem.total) > 0 ? Number(novoItem.total) : (qtd * vlrUnit);

    const itemFormatado = {
      id: Date.now(),
      codigo: novoItem.codigo.trim() || `ITEM-${listaProdutos.length + 1}`,
      produto: novoItem.produto.trim(),
      unidadeMedida: isKg ? 'KG' : 'UN',
      unidade: isKg ? 'KG' : 'UN',
      quantidade: qtd,
      valorUnitario: vlrUnit,
      valorKg: isKg ? vlrUnit : null,
      total: totalCalc,
    };

    setListaProdutos((prev) => [...prev, itemFormatado]);
    setNovoItem({
      codigo: '',
      produto: '',
      unidadeMedida: isKg ? 'KG' : 'UN',
      quantidade: isKg ? '1.000' : '1',
      valorUnitario: '',
      valorKg: '',
      total: '',
    });
  };

  const handleRemoverProduto = (id) => {
    setListaProdutos((prev) => prev.filter((item) => item.id !== id));
  };

  const valorTotalEnvolvido = listaProdutos.reduce((acc, curr) => acc + (Number(curr.total) || 0), 0);
  const totalUnidades = listaProdutos.filter((i) => i.unidadeMedida !== 'KG').reduce((acc, curr) => acc + (Number(curr.quantidade) || 0), 0);
  const totalKilos = listaProdutos.filter((i) => i.unidadeMedida === 'KG').reduce((acc, curr) => acc + (Number(curr.quantidade) || 0), 0);

  const formatarBRL = (num) => {
    return Number(num || 0).toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    });
  };

  const handleSalvar = () => {
    onSave({
      id: ocorrencia.id,
      produtos: listaProdutos,
    });
  };

  const isKg = novoItem.unidadeMedida === 'KG';

  return (
    <div
      className="modal-overlay"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="modal-box prevencao-modal-amplo"
        onClick={(e) => e.stopPropagation()}
        aria-label="Relação de Produtos Envolvidos"
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '19px' }}>
              📦 Relação de Produtos — {ocorrencia.numero}
            </h2>
          </div>
          <div style={{ fontSize: '12px', color: '#94a3b8' }}>
            Ocorrência: <strong style={{ color: '#00d2ff' }}>{ocorrencia.nome || ocorrencia.tipo}</strong>
          </div>
        </div>

        {/* Formulário Compacto para Adicionar Novo Item */}
        <div
          style={{
            background: '#15171b',
            border: '1px solid #283340',
            borderRadius: '8px',
            padding: '10px 14px',
            marginBottom: '10px',
          }}
        >
          <form onSubmit={handleAdicionarProduto}>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: isKg
                  ? '1.2fr 2.8fr 1.3fr 1.3fr 1.3fr 1.3fr auto'
                  : '1.2fr 3fr 1.3fr 1.2fr 1.3fr 1.3fr auto',
                gap: '12px',
                alignItems: 'flex-end',
              }}
            >
              <div className="form-row">
                <label style={{ fontSize: '11px' }}>Código:</label>
                <input
                  type="text"
                  placeholder="Ex: 12345"
                  value={novoItem.codigo}
                  onChange={(e) => handleInputChange('codigo', e.target.value)}
                  style={{ height: '34px', fontSize: '12px' }}
                />
              </div>

              <div className="form-row">
                <label style={{ fontSize: '11px' }}>Produto *</label>
                <input
                  type="text"
                  placeholder={isKg ? 'Ex: Picanha Bovina / Queijo Prato' : 'Ex: Whisky X / Chocolate Y'}
                  value={novoItem.produto}
                  onChange={(e) => handleInputChange('produto', e.target.value)}
                  style={{ height: '34px', fontSize: '12px' }}
                  required
                />
              </div>

              <div className="form-row">
                <label style={{ fontSize: '11px', color: '#38bdf8', fontWeight: 600 }}>Unidade / Medida:</label>
                <select
                  value={novoItem.unidadeMedida}
                  onChange={(e) => handleInputChange('unidadeMedida', e.target.value)}
                  style={{ height: '34px', fontSize: '12px', background: '#0f172a', border: '1px solid #38bdf8', color: '#fff', fontWeight: 600 }}
                >
                  <option value="UN">Unidade (UN)</option>
                  <option value="KG">Quilo (Kg)</option>
                </select>
              </div>

              {isKg ? (
                <>
                  <div className="form-row">
                    <label style={{ fontSize: '11px', color: '#fed7aa', fontWeight: 600 }}>Valor por Kg (R$):</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="Ex: 49,90"
                      value={novoItem.valorKg}
                      onChange={(e) => handleInputChange('valorKg', e.target.value)}
                      style={{ height: '34px', fontSize: '12px' }}
                      required
                    />
                  </div>

                  <div className="form-row">
                    <label style={{ fontSize: '11px', color: '#4ade80', fontWeight: 600 }}>Peso / Qtd (Kg):</label>
                    <input
                      type="number"
                      min="0.001"
                      step="0.001"
                      placeholder="Ex: 1.250"
                      value={novoItem.quantidade}
                      onChange={(e) => handleInputChange('quantidade', e.target.value)}
                      style={{ height: '34px', fontSize: '12px' }}
                      required
                    />
                  </div>

                  <div className="form-row">
                    <label style={{ fontSize: '11px', color: '#86efac' }}>Valor Total (R$):</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="Calculado"
                      value={novoItem.total}
                      onChange={(e) => handleInputChange('total', e.target.value)}
                      style={{ height: '34px', fontSize: '12px', fontWeight: 700, color: '#4ade80' }}
                    />
                  </div>
                </>
              ) : (
                <>
                  <div className="form-row">
                    <label style={{ fontSize: '11px' }}>Qtd. (UN) *</label>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      value={novoItem.quantidade}
                      onChange={(e) => handleInputChange('quantidade', e.target.value)}
                      style={{ height: '34px', fontSize: '12px' }}
                      required
                    />
                  </div>

                  <div className="form-row">
                    <label style={{ fontSize: '11px' }}>Valor unit. (R$):</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="Ex: 19,90"
                      value={novoItem.valorUnitario}
                      onChange={(e) => handleInputChange('valorUnitario', e.target.value)}
                      style={{ height: '34px', fontSize: '12px' }}
                    />
                  </div>

                  <div className="form-row">
                    <label style={{ fontSize: '11px', color: '#86efac' }}>Valor Total (R$):</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="Calculado"
                      value={novoItem.total}
                      onChange={(e) => handleInputChange('total', e.target.value)}
                      style={{ height: '34px', fontSize: '12px', fontWeight: 700, color: '#4ade80' }}
                    />
                  </div>
                </>
              )}

              <div>
                <button
                  type="submit"
                  className="salve"
                  style={{ height: '34px', padding: '0 14px', fontSize: '12px', display: 'flex', alignItems: 'center', gap: '4px', whiteSpace: 'nowrap' }}
                >
                  ➕ Adicionar
                </button>
              </div>
            </div>
          </form>
        </div>

        {/* Tabela de Produtos Adicionados (Ampla e com Scroll Confortável) */}
        <div className="prevencao-modal-produtos-tabela">
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
            <thead>
              <tr style={{ background: '#1c1f26', borderBottom: '1px solid #2d3748', position: 'sticky', top: 0, zIndex: 1 }}>
                <th style={{ padding: '10px 14px', textAlign: 'left', color: '#94a3b8', whiteSpace: 'nowrap' }}>Código</th>
                <th style={{ padding: '10px 14px', textAlign: 'left', color: '#94a3b8' }}>Produto</th>
                <th style={{ padding: '10px 14px', textAlign: 'center', color: '#94a3b8', whiteSpace: 'nowrap' }}>Qtd. / Peso</th>
                <th style={{ padding: '10px 14px', textAlign: 'right', color: '#94a3b8', whiteSpace: 'nowrap' }}>Preço Base</th>
                <th style={{ padding: '10px 14px', textAlign: 'right', color: '#94a3b8', whiteSpace: 'nowrap' }}>Total (R$)</th>
                <th style={{ padding: '10px 14px', textAlign: 'center', width: '50px', color: '#94a3b8', whiteSpace: 'nowrap' }}>Ações</th>
              </tr>
            </thead>
            <tbody>
              {listaProdutos.length === 0 ? (
                <tr>
                  <td colSpan="6" style={{ padding: '24px', textAlign: 'center', color: '#64748b' }}>
                    Nenhum produto adicionado ainda. Utilize os campos acima para relacionar os itens.
                  </td>
                </tr>
              ) : (
                listaProdutos.map((item) => {
                  const itemIsKg = item.unidadeMedida === 'KG' || item.unidade === 'KG';
                  const qtdFormatada = itemIsKg
                    ? `${Number(item.quantidade || 0).toLocaleString('pt-BR', { minimumFractionDigits: 3, maximumFractionDigits: 3 })} KG`
                    : `${item.quantidade || 1} UN`;
                  const valorBase = item.valorKg != null && item.valorKg !== '' ? item.valorKg : item.valorUnitario;

                  return (
                    <tr key={item.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                      <td style={{ padding: '7px 12px', fontFamily: 'monospace', color: '#00d2ff', fontWeight: 600 }}>
                        {item.codigo}
                      </td>
                      <td style={{ padding: '7px 12px', color: '#f1f5f9', fontWeight: 500 }}>
                        {item.produto}
                      </td>
                      <td style={{ padding: '7px 12px', textAlign: 'center', color: '#cbd5e1', fontWeight: 600 }}>
                        <span style={{ background: itemIsKg ? 'rgba(56, 189, 248, 0.15)' : 'rgba(148, 163, 184, 0.15)', color: itemIsKg ? '#38bdf8' : '#cbd5e1', padding: '2px 6px', borderRadius: '4px' }}>
                          {qtdFormatada}
                        </span>
                      </td>
                      <td style={{ padding: '7px 12px', textAlign: 'right', color: '#94a3b8' }}>
                        {formatarBRL(valorBase)}{itemIsKg ? ' /kg' : ' /un'}
                      </td>
                      <td style={{ padding: '7px 12px', textAlign: 'right', fontWeight: 700, color: '#4ade80' }}>
                        {formatarBRL(item.total)}
                      </td>
                      <td style={{ padding: '7px 12px', textAlign: 'center' }}>
                        <button
                          type="button"
                          onClick={() => handleRemoverProduto(item.id)}
                          style={{
                            background: 'none',
                            border: 'none',
                            color: '#f87171',
                            cursor: 'pointer',
                            fontSize: '14px',
                            padding: '2px 4px',
                          }}
                          title="Remover produto"
                        >
                          🗑️
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Resumo e Totalizador Automático */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            background: 'rgba(16, 185, 129, 0.08)',
            border: '1px solid rgba(16, 185, 129, 0.3)',
            borderRadius: '8px',
            padding: '10px 16px',
            marginBottom: '10px',
          }}
        >
          <span style={{ fontSize: '13px', color: '#cbd5e1' }}>
            Itens Relacionados: <strong style={{ color: '#fff' }}>{listaProdutos.length} produtos</strong>
            {(totalUnidades > 0 || totalKilos > 0) && (
              <span style={{ color: '#94a3b8', marginLeft: '6px' }}>
                ({totalUnidades > 0 ? `${totalUnidades} UN` : ''}
                {totalUnidades > 0 && totalKilos > 0 ? ' • ' : ''}
                {totalKilos > 0 ? `${totalKilos.toLocaleString('pt-BR', { minimumFractionDigits: 3, maximumFractionDigits: 3 })} KG` : ''})
              </span>
            )}
          </span>
          <div style={{ fontSize: '14px', color: '#a7f3d0' }}>
            Valor total envolvido:{' '}
            <strong style={{ fontSize: '17px', color: '#4ade80', fontWeight: 800 }}>
              {formatarBRL(valorTotalEnvolvido)}
            </strong>
          </div>
        </div>

        <hr className="modal-divider" style={{ margin: '4px 0' }} />

        {/* Botões do Rodapé */}
        <div className="modal-buttons" style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
          <button type="button" className="cancela" onClick={onClose}>
            Cancelar
          </button>
          <button
            type="button"
            className="salve"
            onClick={handleSalvar}
          >
            💾 Salvar Relação de Produtos
          </button>
        </div>
      </div>
    </div>
  );
}
