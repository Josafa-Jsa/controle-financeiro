// src/pages/Estoque/ModalImportarNotaChave.jsx
import React, { useState, useEffect } from 'react';
import { consultarDadosChaveNFe, limparChave, formatarChaveBlocos } from '../../services/consultaNFeService';
import { listarNotas } from '../../services/notasService';
import { salvarProduto, adicionarEntradaProduto } from '../../services/estoqueService';
import { parseNFeXml } from '../../utils/xmlNfeParser';
import { toast } from 'react-toastify';
import '../../components/Visual Geral do Sistema/modal.css';

export default function ModalImportarNotaChave({
  isOpen,
  onClose,
  chaveInicial = '',
  produtosExistentes = [],
  onSucesso,
}) {
  const [chaveInput, setChaveInput] = useState('');
  const [carregando, setCarregando] = useState(false);
  const [dadosNota, setDadosNota] = useState(null);
  const [itensNota, setItensNota] = useState([]);
  const [erroMsg, setErroMsg] = useState('');

  useEffect(() => {
    if (isOpen) {
      setChaveInput(chaveInicial || '');
      setDadosNota(null);
      setItensNota([]);
      setErroMsg('');

      if (chaveInicial && limparChave(chaveInicial).length === 44) {
        executarBuscaChave(chaveInicial);
      }
    }
  }, [isOpen, chaveInicial]);

  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === 'Escape' && isOpen) onClose?.();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const chaveLimpa = limparChave(chaveInput);

  const executarBuscaChave = async (chaveParaConsultar) => {
    const limpa = limparChave(chaveParaConsultar || chaveInput);
    if (!limpa || limpa.length !== 44) {
      setErroMsg('A chave de acesso da NF-e deve ter exatamente 44 dígitos numéricos.');
      return;
    }

    setCarregando(true);
    setErroMsg('');

    try {
      // 1. Verifica se a nota já foi salva ou importada no sistema
      const notasSalvas = listarNotas() || [];
      const notaSalvaMatch = notasSalvas.find(
        (n) => String(n.chavedeacesso || '').replace(/\D+/g, '') === limpa
      );

      // 2. Consulta oficial via SEFAZ / BrasilAPI / Memória CNPJ
      const res = await consultarDadosChaveNFe(limpa);

      const dadosFinais = {
        ...res,
        nomeRemetente: res.nome || notaSalvaMatch?.clienteOuServico || 'Fornecedor Identificado',
        cnpjRemetente: res.cnpj || notaSalvaMatch?.cnpj || '',
        numeroNota: res.numero || notaSalvaMatch?.numero || '',
        serieNota: res.serie || notaSalvaMatch?.serie || '1',
        dataEmissao: res.dataEmissao || notaSalvaMatch?.dataEmissao || '',
      };

      setDadosNota(dadosFinais);

      // 3. Monta lista de itens / produtos
      let itensMapeados = [];

      if (Array.isArray(notaSalvaMatch?.itens) && notaSalvaMatch.itens.length > 0) {
        itensMapeados = notaSalvaMatch.itens.map((it, idx) => {
          const matchExistente = produtosExistentes.find(
            (p) =>
              (it.codigo && String(p.codigo || '').toLowerCase() === String(it.codigo).toLowerCase()) ||
              String(p.nome || '').toLowerCase().trim() === String(it.descricao || '').toLowerCase().trim()
          );

          return {
            idTemp: `item-${idx}-${Date.now()}`,
            codigo: it.codigo || `PROD-${idx + 1}`,
            nome: it.descricao || 'Produto sem descrição',
            quantidade: Number(it.qtd) || 1,
            valorUnitario: Number(it.valorUnit) || 0,
            valorTotal: Number(it.valorTotal) || 0,
            produtoEstoqueId: matchExistente ? matchExistente.id : 'novo',
            produtoExistenteEncontrado: matchExistente || null,
          };
        });
      } else {
        // Fallback inteligente para produto relacionado ou produto da nota
        const nomeProd = res.produtoRelacionado || `Mercadoria NF-e #${dadosFinais.numeroNota}`;
        const matchExistente = produtosExistentes.find(
          (p) => String(p.nome || '').toLowerCase().trim() === String(nomeProd).toLowerCase().trim()
        );

        itensMapeados = [
          {
            idTemp: `item-0-${Date.now()}`,
            codigo: `NF-${dadosFinais.numeroNota}`,
            nome: nomeProd,
            quantidade: 1,
            valorUnitario: res.valor || 0,
            valorTotal: res.valor || 0,
            produtoEstoqueId: matchExistente ? matchExistente.id : 'novo',
            produtoExistenteEncontrado: matchExistente || null,
          },
        ];
      }

      setItensNota(itensMapeados);
      toast.success(`✅ Dados da Nota Fiscal #${dadosFinais.numeroNota} de "${dadosFinais.nomeRemetente}" carregados!`);
    } catch (err) {
      console.error('Erro ao consultar chave da nota:', err);
      setErroMsg(err.message || 'Falha ao buscar informações da chave da NF-e.');
      toast.error(err.message || 'Erro ao consultar chave da nota.');
    } finally {
      setCarregando(false);
    }
  };

  const handleUploadXml = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const xmlText = event.target.result;
        const dadosXml = parseNFeXml(xmlText);

        const ch = dadosXml.chavedeacesso || '';
        if (ch) setChaveInput(ch);

        const dadosFinais = {
          chavedeacesso: ch,
          chaveFormatada: formatarChaveBlocos(ch),
          numeroNota: dadosXml.numero || '',
          serieNota: dadosXml.serie || '1',
          dataEmissao: dadosXml.dataEmissao || '',
          nomeRemetente: dadosXml.emitente?.xNome || dadosXml.clienteOuServico || 'Fornecedor XML',
          cnpjRemetente: dadosXml.emitente?.CNPJ || dadosXml.cnpj || '',
          valor: dadosXml.valor || 0,
        };

        setDadosNota(dadosFinais);

        const itensMapeados = (dadosXml.itens || []).map((it, idx) => {
          const matchExistente = produtosExistentes.find(
            (p) =>
              (it.codigo && String(p.codigo || '').toLowerCase() === String(it.codigo).toLowerCase()) ||
              String(p.nome || '').toLowerCase().trim() === String(it.descricao || '').toLowerCase().trim()
          );

          return {
            idTemp: `item-${idx}-${Date.now()}`,
            codigo: it.codigo || `PROD-${idx + 1}`,
            nome: it.descricao || 'Produto sem descrição',
            quantidade: Number(it.qtd) || 1,
            valorUnitario: Number(it.valorUnit) || 0,
            valorTotal: Number(it.valorTotal) || 0,
            produtoEstoqueId: matchExistente ? matchExistente.id : 'novo',
            produtoExistenteEncontrado: matchExistente || null,
          };
        });

        setItensNota(itensMapeados.length > 0 ? itensMapeados : [
          {
            idTemp: `item-0-${Date.now()}`,
            codigo: `NF-${dadosFinais.numeroNota}`,
            nome: dadosXml.produtoRelacionado || 'Mercadoria NF',
            quantidade: 1,
            valorUnitario: dadosXml.valor || 0,
            valorTotal: dadosXml.valor || 0,
            produtoEstoqueId: 'novo',
            produtoExistenteEncontrado: null,
          }
        ]);

        toast.success(`✅ XML da Nota Fiscal #${dadosFinais.numeroNota} importado com ${itensMapeados.length} produto(s)!`);
      } catch (errXml) {
        console.error('Erro ao ler XML:', errXml);
        toast.error('❌ Falha ao processar arquivo XML.');
      }
    };
    reader.readAsText(file);
  };

  const handleAlterarItem = (idTemp, campo, valor) => {
    setItensNota((prev) =>
      prev.map((it) => {
        if (it.idTemp !== idTemp) return it;
        const atualizado = { ...it, [campo]: valor };
        if (campo === 'produtoEstoqueId') {
          atualizado.produtoExistenteEncontrado =
            valor !== 'novo'
              ? produtosExistentes.find((p) => String(p.id) === String(valor))
              : null;
        }
        return atualizado;
      })
    );
  };

  const handleAdicionarItemManual = () => {
    setItensNota((prev) => [
      ...prev,
      {
        idTemp: `item-manual-${Date.now()}`,
        codigo: `PROD-${prev.length + 1}`,
        nome: '',
        quantidade: 1,
        valorUnitario: 0,
        valorTotal: 0,
        produtoEstoqueId: 'novo',
        produtoExistenteEncontrado: null,
      },
    ]);
  };

  const handleRemoverItem = (idTemp) => {
    setItensNota((prev) => prev.filter((it) => it.idTemp !== idTemp));
  };

  const handleConfirmarImportacao = () => {
    if (!dadosNota) return;
    if (itensNota.length === 0) {
      toast.warn('⚠️ Nenhum produto na lista para importar.');
      return;
    }

    try {
      let novosCadastrados = 0;
      let entradasAdicionadas = 0;

      itensNota.forEach((it) => {
        const qtdNum = Number(it.quantidade) || 1;
        const nomeProd = String(it.nome || '').trim();
        if (!nomeProd) return;

        if (it.produtoEstoqueId && it.produtoEstoqueId !== 'novo') {
          // 1. Adiciona entrada em produto existente
          adicionarEntradaProduto(
            it.produtoEstoqueId,
            qtdNum,
            `Entrada via NF-e #${dadosNota.numeroNota} • Remetente: ${dadosNota.nomeRemetente} (CNPJ: ${dadosNota.cnpjRemetente})`
          );
          entradasAdicionadas++;
        } else {
          // 2. Cadastra como novo produto no estoque
          salvarProduto({
            nome: nomeProd,
            codigo: it.codigo || undefined,
            quantidade: qtdNum,
            estoqueMinimo: 5,
            valorCusto: Number(it.valorUnitario) || 0,
            valorVenda: Number(it.valorUnitario) ? Number(it.valorUnitario) * 1.3 : 0,
            categoria: 'Geral',
            descricao: `Importado via NF-e #${dadosNota.numeroNota} • Fornecedor: ${dadosNota.nomeRemetente}`,
            fornecedor: dadosNota.nomeRemetente,
            cnpjFornecedor: dadosNota.cnpjRemetente,
            notaFiscal: dadosNota.numeroNota,
          });
          novosCadastrados++;
        }
      });

      toast.success(
        `🎉 Sucesso! ${novosCadastrados} novo(s) produto(s) cadastrado(s) e ${entradasAdicionadas} entrada(s) adicionada(s) ao estoque!`
      );
      onSucesso?.();
      onClose?.();
    } catch (errSave) {
      console.error('Erro ao integrar produtos da nota:', errSave);
      toast.error('❌ Falha ao integrar produtos ao estoque.');
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true">
      <div
        className="modal-card"
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: '850px',
          width: '95%',
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
          background: '#0d131f',
          border: '1px solid #1e293b',
          borderRadius: '16px',
          boxShadow: '0 25px 60px rgba(0, 0, 0, 0.8)',
          padding: '24px 28px',
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid #1e293b', paddingBottom: '16px', marginBottom: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div style={{ width: '46px', height: '46px', borderRadius: '12px', background: 'linear-gradient(135deg, rgba(124, 58, 237, 0.25) 0%, rgba(109, 40, 217, 0.15) 100%)', color: '#a78bfa', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '24px', border: '1px solid rgba(139, 92, 246, 0.35)' }}>
              📑
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.3rem', fontWeight: 800, color: '#f8fafc' }}>
                Entrada no Estoque por Chave da Nota Fiscal (NF-e)
              </h2>
              <span style={{ fontSize: '12.5px', color: '#94a3b8' }}>
                Insira os 44 dígitos da chave de acesso para puxar produtos, quantidades, remetente e CNPJ automaticamente.
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            style={{ background: 'transparent', border: 'none', color: '#94a3b8', fontSize: '22px', cursor: 'pointer', padding: '6px 10px', borderRadius: '8px' }}
            title="Fechar Modal"
          >
            ✕
          </button>
        </div>

        {/* Campo de Entrada da Chave de Acesso */}
        <div style={{ background: '#111827', border: '1px solid #1e293b', borderRadius: '12px', padding: '16px 18px', marginBottom: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
            <label style={{ fontSize: '12.5px', fontWeight: 700, color: '#cbd5e1' }}>
              🔑 Chave de Acesso da NF-e (44 dígitos numéricos): *
            </label>
            <span style={{ fontSize: '12px', fontWeight: 700, color: chaveLimpa.length === 44 ? '#34d399' : '#94a3b8' }}>
              {chaveLimpa.length}/44 dígitos {chaveLimpa.length === 44 && '✓'}
            </span>
          </div>

          <div style={{ display: 'flex', gap: '10px' }}>
            <input
              type="text"
              autoFocus
              placeholder="Cole ou digite a chave de 44 dígitos (ex: 5123 0600 0000 0000...)"
              value={chaveInput}
              maxLength={54}
              onChange={(e) => {
                setChaveInput(e.target.value);
                setErroMsg('');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  executarBuscaChave(chaveInput);
                }
              }}
              style={{
                flex: 1,
                padding: '11px 14px',
                background: '#1e293b',
                border: chaveLimpa.length === 44 ? '1px solid #38bdf8' : '1px solid #334155',
                borderRadius: '8px',
                color: '#f8fafc',
                fontSize: '13.5px',
                fontWeight: 700,
                letterSpacing: '0.8px',
              }}
            />

            <button
              type="button"
              onClick={() => executarBuscaChave(chaveInput)}
              disabled={chaveLimpa.length !== 44 || carregando}
              style={{
                background: chaveLimpa.length === 44 ? 'linear-gradient(135deg, #7c3aed 0%, #6d28d9 100%)' : '#334155',
                color: chaveLimpa.length === 44 ? '#ffffff' : '#64748b',
                border: chaveLimpa.length === 44 ? '1px solid #a855f7' : '1px solid #475569',
                padding: '0 20px',
                borderRadius: '8px',
                fontSize: '13.5px',
                fontWeight: 800,
                cursor: chaveLimpa.length === 44 && !carregando ? 'pointer' : 'not-allowed',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                whiteSpace: 'nowrap',
                transition: 'all 0.2s ease',
              }}
            >
              {carregando ? (
                <>⏳ Puxando Dados...</>
              ) : (
                <>🔍 PUXAR DADOS DA NOTA</>
              )}
            </button>
          </div>

          {erroMsg && (
            <div style={{ color: '#f87171', fontSize: '12px', marginTop: '8px' }}>
              ⚠️ {erroMsg}
            </div>
          )}

          {/* Atalho opcional para subir XML caso tenha o arquivo */}
          <div style={{ marginTop: '10px', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', color: '#94a3b8' }}>
            <span>Ou se preferir:</span>
            <label style={{ color: '#38bdf8', textDecoration: 'underline', cursor: 'pointer', fontWeight: 600 }}>
              📁 Carregar Arquivo XML da Nota Fiscal
              <input type="file" accept=".xml,text/xml" onChange={handleUploadXml} style={{ display: 'none' }} />
            </label>
          </div>
        </div>

        {/* Card com os Dados do Remetente e NF Identificados */}
        {dadosNota && (
          <div style={{ background: '#111827', border: '1px solid #1e293b', borderRadius: '12px', padding: '16px 18px', marginBottom: '16px' }}>
            <div style={{ fontSize: '11px', color: '#94a3b8', textTransform: 'uppercase', fontWeight: 700, marginBottom: '8px' }}>
              Dados Identificados da Nota Fiscal:
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
              <div>
                <span style={{ fontSize: '11px', color: '#94a3b8', display: 'block' }}>Nome do Remetente (Fornecedor):</span>
                <strong style={{ fontSize: '14.5px', color: '#38bdf8' }}>{dadosNota.nomeRemetente}</strong>
              </div>

              <div>
                <span style={{ fontSize: '11px', color: '#94a3b8', display: 'block' }}>CNPJ do Remetente:</span>
                <span style={{ background: 'rgba(56, 189, 248, 0.15)', color: '#38bdf8', border: '1px solid rgba(56, 189, 248, 0.3)', padding: '2px 8px', borderRadius: '6px', fontWeight: 800, fontSize: '12.5px', display: 'inline-block', marginTop: '2px' }}>
                  {dadosNota.cnpjRemetente || '-'}
                </span>
              </div>

              <div>
                <span style={{ fontSize: '11px', color: '#94a3b8', display: 'block' }}>Nota Fiscal / Série:</span>
                <strong style={{ fontSize: '14px', color: '#fbbf24' }}>
                  NF-e #{dadosNota.numeroNota || '-'} (Série {dadosNota.serieNota || '1'})
                </strong>
              </div>

              <div>
                <span style={{ fontSize: '11px', color: '#94a3b8', display: 'block' }}>Data de Emissão:</span>
                <strong style={{ fontSize: '13.5px', color: '#cbd5e1' }}>{dadosNota.dataEmissao || '-'}</strong>
              </div>
            </div>
          </div>
        )}

        {/* Tabela de Produtos Puxados da Nota */}
        {dadosNota && (
          <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', marginBottom: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
              <span style={{ fontSize: '12px', fontWeight: 700, color: '#cbd5e1', textTransform: 'uppercase' }}>
                📦 Produtos e Quantidades Identificados ({itensNota.length} itens):
              </span>
              <button
                type="button"
                onClick={handleAdicionarItemManual}
                style={{ background: '#1e293b', color: '#38bdf8', border: '1px solid #334155', padding: '4px 10px', borderRadius: '6px', fontSize: '11.5px', fontWeight: 700, cursor: 'pointer' }}
              >
                ➕ Adicionar Mais um Produto
              </button>
            </div>

            <div style={{ flex: 1, overflowY: 'auto', border: '1px solid #1e293b', borderRadius: '10px', background: '#111827' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '12.5px' }}>
                <thead>
                  <tr style={{ background: '#1e293b', color: '#94a3b8', borderBottom: '1px solid #334155' }}>
                    <th style={{ padding: '9px 12px', fontWeight: 700 }}>Produto / Descrição</th>
                    <th style={{ padding: '9px 12px', fontWeight: 700, width: '110px' }}>Qtd na NF</th>
                    <th style={{ padding: '9px 12px', fontWeight: 700, width: '110px' }}>Valor Unit.</th>
                    <th style={{ padding: '9px 12px', fontWeight: 700 }}>Ação no Estoque</th>
                    <th style={{ padding: '9px 12px', fontWeight: 700, textAlign: 'center', width: '50px' }}>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {itensNota.map((it) => (
                    <tr key={it.idTemp} style={{ borderBottom: '1px solid #1e293b' }}>
                      <td style={{ padding: '8px 12px' }}>
                        <input
                          type="text"
                          value={it.nome}
                          onChange={(e) => handleAlterarItem(it.idTemp, 'nome', e.target.value)}
                          placeholder="Nome do produto..."
                          style={{ width: '100%', padding: '6px 8px', background: '#1e293b', border: '1px solid #334155', borderRadius: '6px', color: '#f8fafc', fontSize: '12.5px', boxSizing: 'border-box' }}
                        />
                      </td>

                      <td style={{ padding: '8px 12px' }}>
                        <input
                          type="number"
                          min="1"
                          step="1"
                          value={it.quantidade}
                          onChange={(e) => handleAlterarItem(it.idTemp, 'quantidade', e.target.value)}
                          style={{ width: '100%', padding: '6px 8px', background: '#1e293b', border: '1px solid #38bdf8', borderRadius: '6px', color: '#38bdf8', fontSize: '13px', fontWeight: 800, boxSizing: 'border-box' }}
                        />
                      </td>

                      <td style={{ padding: '8px 12px' }}>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={it.valorUnitario}
                          onChange={(e) => handleAlterarItem(it.idTemp, 'valorUnitario', e.target.value)}
                          style={{ width: '100%', padding: '6px 8px', background: '#1e293b', border: '1px solid #334155', borderRadius: '6px', color: '#34d399', fontSize: '12.5px', boxSizing: 'border-box' }}
                        />
                      </td>

                      <td style={{ padding: '8px 12px' }}>
                        <select
                          value={it.produtoEstoqueId}
                          onChange={(e) => handleAlterarItem(it.idTemp, 'produtoEstoqueId', e.target.value)}
                          style={{ width: '100%', padding: '6px 8px', background: '#1e293b', border: '1px solid #334155', borderRadius: '6px', color: '#f8fafc', fontSize: '12px', boxSizing: 'border-box' }}
                        >
                          <option value="novo">✨ Cadastrar como Novo Produto no Estoque</option>
                          <optgroup label="Ou vincular a produto existente (dar entrada):">
                            {produtosExistentes.map((p) => (
                              <option key={p.id} value={p.id}>
                                ➕ Entrada em: {p.nome} (Atual: {p.quantidade || 0} un)
                              </option>
                            ))}
                          </optgroup>
                        </select>
                      </td>

                      <td style={{ padding: '8px 12px', textAlign: 'center' }}>
                        <button
                          type="button"
                          onClick={() => handleRemoverItem(it.idTemp)}
                          style={{ background: 'transparent', border: 'none', color: '#f87171', cursor: 'pointer', fontSize: '14px' }}
                          title="Remover produto da lista"
                        >
                          🗑️
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Ações Finais */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', paddingTop: '14px', borderTop: '1px solid #1e293b' }}>
          <button
            type="button"
            className="btn-cancel"
            onClick={onClose}
            style={{ background: '#334155', color: '#f8fafc', border: 'none', padding: '10px 20px', borderRadius: '8px', fontSize: '13.5px', fontWeight: 600, cursor: 'pointer' }}
          >
            Cancelar
          </button>

          {dadosNota && (
            <button
              type="button"
              onClick={handleConfirmarImportacao}
              style={{
                background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                color: '#ffffff',
                border: '1px solid #34d399',
                padding: '10px 24px',
                borderRadius: '8px',
                fontSize: '13.5px',
                fontWeight: 800,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                boxShadow: '0 4px 14px rgba(16, 185, 129, 0.4)',
              }}
            >
              <span>📥</span> Confirmar e Integrar ao Estoque
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
