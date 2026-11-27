// src/pages/Prevencao/ModalPessoaEnvolvida.jsx
import React, { useState, useEffect, useMemo } from 'react';
import { toast } from 'react-toastify';
import { obterVinculoPessoa, ordenarPessoasEnvolvidas } from '../../services/prevencaoService';
import { listarColaboradores } from '../../services/recursosHumanosService';
import '../../components/Visual Geral do Sistema/modal.css';

const criarNovaPessoa = (index = 1) => ({
  id: Date.now() + Math.random(),
  nome: '',
  documento: '',
  sexo: 'Não informado',
  vinculo: 'Suspeito',
  descricaoFisica: '',
  vestimenta: '',
  caracteristicas: '',
  clienteIdentificado: 'Não',
  funcionario: 'Não',
  formaIdentificacao: '',
  observacoes: '',
});

export default function ModalPessoaEnvolvida({
  isOpen,
  onClose,
  ocorrencia,
  onSave,
}) {
  const [listaPessoas, setListaPessoas] = useState([criarNovaPessoa(1)]);
  const [abaAtiva, setAbaAtiva] = useState(0);

  const colaboradores = useMemo(() => {
    try {
      return listarColaboradores() || [];
    } catch {
      return [];
    }
  }, []);

  useEffect(() => {
    if (!isOpen || !ocorrencia) return;

    if (Array.isArray(ocorrencia.pessoasEnvolvidas) && ocorrencia.pessoasEnvolvidas.length > 0) {
      setListaPessoas(
        ordenarPessoasEnvolvidas(
          ocorrencia.pessoasEnvolvidas.map((p) => ({
            ...p,
            vinculo: p.vinculo ? obterVinculoPessoa(p) : obterVinculoPessoa(p),
          }))
        )
      );
    } else if (ocorrencia.pessoaEnvolvida) {
      setListaPessoas([
        {
          ...ocorrencia.pessoaEnvolvida,
          vinculo: ocorrencia.pessoaEnvolvida.vinculo ? obterVinculoPessoa(ocorrencia.pessoaEnvolvida) : obterVinculoPessoa(ocorrencia.pessoaEnvolvida),
        },
      ]);
    } else {
      setListaPessoas([criarNovaPessoa(1)]);
    }
    setAbaAtiva(0);
  }, [ocorrencia, isOpen]);

  useEffect(() => {
    const onEsc = (e) => e.key === 'Escape' && isOpen && onClose();
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [isOpen, onClose]);

  if (!isOpen || !ocorrencia) return null;

  const pessoaAtual = listaPessoas[abaAtiva] || listaPessoas[0] || criarNovaPessoa(1);

  const handleSelecionarColaborador = (colabNome) => {
    if (!colabNome) return;
    const colab = colaboradores.find((c) => c.nome === colabNome);
    if (!colab) return;

    const cargoFuncao = `${colab.cargo || ''} ${colab.funcao || ''} ${colab.setor || ''}`.toLowerCase();
    let vinculoDetectado = 'Funcionário';
    if (cargoFuncao.includes('cftv') || colab.nome.toLowerCase().includes('nathalia')) {
      vinculoDetectado = 'Operador de CFTV';
    } else if (cargoFuncao.includes('preven') || cargoFuncao.includes('fiscal') || colab.nome.toLowerCase().includes('osvaldo')) {
      vinculoDetectado = 'Fiscal de Prevenção';
    }

    setListaPessoas((prev) => {
      const novaLista = [...prev];
      if (novaLista[abaAtiva]) {
        novaLista[abaAtiva] = {
          ...novaLista[abaAtiva],
          nome: colab.nome,
          documento: colab.cpf || colab.documento || novaLista[abaAtiva].documento || '',
          vinculo: vinculoDetectado,
          funcionario: 'Sim',
          clienteIdentificado: 'Não',
          observacoes: colab.setor ? `Setor: ${colab.setor} | Cargo: ${colab.cargo || colab.funcao || 'Colaborador'}` : novaLista[abaAtiva].observacoes,
        };
      }
      return novaLista;
    });
    toast.info(`Colaborador "${colab.nome}" selecionado.`);
  };

  const handleCampoChange = (campo, valor) => {
    setListaPessoas((prev) => {
      const novaLista = [...prev];
      if (novaLista[abaAtiva]) {
        let atualizado = {
          ...novaLista[abaAtiva],
          [campo]: valor,
        };

        // Identificação automática por nome
        if (campo === 'nome') {
          const nomeLower = String(valor || '').toLowerCase();
          if (nomeLower.includes('nathalia')) {
            atualizado.vinculo = 'Operador de CFTV';
            atualizado.funcionario = 'Sim';
            atualizado.clienteIdentificado = 'Não';
          } else if (nomeLower.includes('osvaldo')) {
            atualizado.vinculo = 'Fiscal de Prevenção';
            atualizado.funcionario = 'Sim';
            atualizado.clienteIdentificado = 'Não';
          }
        }

        // Se selecionou vínculo
        if (campo === 'vinculo') {
          if (valor === 'Operador de CFTV' || valor === 'Fiscal de Prevenção' || valor === 'Funcionário') {
            atualizado.funcionario = 'Sim';
            atualizado.clienteIdentificado = 'Não';
          } else if (valor === 'Cliente') {
            atualizado.clienteIdentificado = 'Sim';
            atualizado.funcionario = 'Não';
          } else {
            // Suspeito / Testemunha
            atualizado.clienteIdentificado = 'Não';
            atualizado.funcionario = 'Não';
          }
        }

        novaLista[abaAtiva] = atualizado;
      }
      return novaLista;
    });
  };

  const handleAdicionarNovaPessoa = () => {
    const nova = criarNovaPessoa(listaPessoas.length + 1);
    setListaPessoas((prev) => [...prev, nova]);
    setAbaAtiva(listaPessoas.length);
    toast.info(`Guia para Pessoa ${listaPessoas.length + 1} criada.`);
  };

  const handleRemoverPessoa = (index, e) => {
    if (e) e.stopPropagation();

    if (listaPessoas.length <= 1) {
      setListaPessoas([criarNovaPessoa(1)]);
      toast.info('Campos da pessoa envolvida limpos.');
      return;
    }

    const novaLista = listaPessoas.filter((_, idx) => idx !== index);
    setListaPessoas(novaLista);
    if (abaAtiva >= novaLista.length) {
      setAbaAtiva(Math.max(0, novaLista.length - 1));
    }
    toast.info('Pessoa envolvida removida.');
  };

  const handleSubmit = (e) => {
    if (e && e.preventDefault) e.preventDefault();

    const pessoasFinal = ordenarPessoasEnvolvidas(
      listaPessoas.map((p) => {
        const vinculo = obterVinculoPessoa(p);
        return {
          ...p,
          vinculo,
          tipoEnvolvido: vinculo,
          funcionario: vinculo === 'Operador de CFTV' || vinculo === 'Fiscal de Prevenção' || vinculo === 'Funcionário' ? 'Sim' : 'Não',
          clienteIdentificado: vinculo === 'Cliente' ? 'Sim' : 'Não',
        };
      })
    );

    onSave({
      id: ocorrencia.id,
      pessoas: pessoasFinal,
    });
  };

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
        aria-label="Identificação das Pessoas Envolvidas"
      >
        {/* Cabeçalho */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '19px' }}>
              👥 Pessoas Envolvidas — {ocorrencia.numero}
            </h2>
          </div>
          <div style={{ fontSize: '12px', color: '#94a3b8' }}>
            Ocorrência: <strong style={{ color: '#00d2ff' }}>{ocorrencia.nome || ocorrencia.tipo}</strong>
          </div>
        </div>

        {/* Barra de Guias / Tabs das Pessoas Envolvidas */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            borderBottom: '1px solid #283340',
            paddingBottom: '8px',
            marginBottom: '10px',
            overflowX: 'auto',
          }}
        >
          {listaPessoas.map((p, idx) => {
            const estaAtiva = abaAtiva === idx;
            const vinculoAtual = p.vinculo || obterVinculoPessoa(p);
            const nomeGuia = p.nome?.trim() ? p.nome.trim() : `Pessoa ${idx + 1}`;
            const badgeIcon = vinculoAtual === 'Suspeito' ? '🚨' : vinculoAtual === 'Operador de CFTV' ? '📹' : vinculoAtual === 'Fiscal de Prevenção' ? '🛡️' : '👤';

            return (
              <div
                key={p.id || idx}
                onClick={() => setAbaAtiva(idx)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '5px 12px',
                  borderRadius: '6px',
                  fontSize: '12.5px',
                  fontWeight: estaAtiva ? 700 : 500,
                  cursor: 'pointer',
                  background: estaAtiva ? '#3b82f6' : '#242b35',
                  color: estaAtiva ? '#ffffff' : '#94a3b8',
                  border: estaAtiva ? '1px solid #3b82f6' : '1px solid #334155',
                  whiteSpace: 'nowrap',
                  transition: 'all 0.15s ease',
                }}
              >
                <span>{badgeIcon} {nomeGuia}</span>
                <span style={{ fontSize: '10px', background: 'rgba(0,0,0,0.3)', padding: '1px 5px', borderRadius: '4px', color: estaAtiva ? '#fff' : '#cbd5e1' }}>
                  {vinculoAtual}
                </span>
                {listaPessoas.length > 1 && (
                  <button
                    type="button"
                    onClick={(e) => handleRemoverPessoa(idx, e)}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: estaAtiva ? '#fee2e2' : '#f87171',
                      cursor: 'pointer',
                      fontSize: '12px',
                      padding: 0,
                      lineHeight: 1,
                      marginLeft: '2px',
                    }}
                    title="Remover esta pessoa"
                  >
                    ✕
                  </button>
                )}
              </div>
            );
          })}

          {/* Botão + para Adicionar Nova Pessoa */}
          <button
            type="button"
            onClick={handleAdicionarNovaPessoa}
            className="quick-action-btn"
            style={{
              padding: '5px 10px',
              fontSize: '12px',
              fontWeight: 700,
              background: 'rgba(16, 185, 129, 0.15)',
              color: '#4ade80',
              borderColor: 'rgba(16, 185, 129, 0.35)',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              whiteSpace: 'nowrap',
            }}
            title="Adicionar outra pessoa envolvida"
          >
            <span>➕</span> Nova Pessoa
          </button>
        </div>

        {/* Nota LGPD / ANPD */}
        <div
          style={{
            background: 'rgba(16, 185, 129, 0.08)',
            border: '1px solid rgba(16, 185, 129, 0.3)',
            borderRadius: '6px',
            padding: '6px 12px',
            marginBottom: '10px',
            fontSize: '11.5px',
            color: '#a7f3d0',
            lineHeight: 1.35,
          }}
        >
          🔒 <strong>Minimização (LGPD/ANPD):</strong> Colete apenas o estritamente necessário. Documentos (CPF/RG) são facultativos.
        </div>

        {/* Formulário da Pessoa Ativa */}
        <form className="modal-form" onSubmit={handleSubmit}>
          {/* Seletor rápido de colaboradores cadastrados */}
          {colaboradores.length > 0 && (
            <div style={{ marginBottom: '8px', padding: '6px 10px', background: '#1e293b', border: '1px solid #334155', borderRadius: '6px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '11.5px', color: '#94a3b8', whiteSpace: 'nowrap' }}>
                👥 Selecionar Colaborador Cadastrado:
              </span>
              <select
                value=""
                onChange={(e) => handleSelecionarColaborador(e.target.value)}
                style={{ fontSize: '12px', padding: '4px 8px', borderRadius: '4px', background: '#0f172a', border: '1px solid #475569', color: '#f8fafc', flex: 1 }}
              >
                <option value="">-- Clique para selecionar um funcionário cadastrado no sistema --</option>
                {colaboradores.map((c) => (
                  <option key={c.id || c.nome} value={c.nome}>
                    {c.nome} {c.cargo ? `(${c.cargo})` : ''} {c.setor ? `— ${c.setor}` : ''}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Linha 1: 3 Colunas (Nome, Documento, Sexo) */}
          <div className="form-grid-3">
            <div className="form-row">
              <label>Nome (se informado / identificado):</label>
              <input
                type="text"
                name="nome"
                list="colaboradores-sugestoes"
                value={pessoaAtual.nome || ''}
                onChange={(e) => handleCampoChange('nome', e.target.value)}
                placeholder="Ex: Digite ou selecione o nome"
              />
              <datalist id="colaboradores-sugestoes">
                {colaboradores.map((c) => (
                  <option key={c.id || c.nome} value={c.nome}>
                    {c.cargo ? `${c.cargo} - ${c.setor || ''}` : ''}
                  </option>
                ))}
              </datalist>
            </div>

            <div className="form-row">
              <label>Documento (se houver base legal):</label>
              <input
                type="text"
                name="documento"
                value={pessoaAtual.documento || ''}
                onChange={(e) => handleCampoChange('documento', e.target.value)}
                placeholder="CPF / RG (Facultativo - LGPD)"
              />
            </div>

            <div className="form-row">
              <label>Sexo (se necessário):</label>
              <select
                name="sexo"
                value={pessoaAtual.sexo || 'Não informado'}
                onChange={(e) => handleCampoChange('sexo', e.target.value)}
              >
                <option value="Não informado">Não informado</option>
                <option value="Masculino">Masculino</option>
                <option value="Feminino">Feminino</option>
                <option value="Outro">Outro</option>
              </select>
            </div>
          </div>

          {/* Linha 2: 3 Colunas (Vínculo / Papel, Documento / CPF, Forma de Identificação) */}
          <div className="form-grid-3">
            <div className="form-row">
              <label className="required" style={{ color: '#fed7aa', fontWeight: 600 }}>
                ⚖️ Vínculo / Papel do Envolvido:
              </label>
              <select
                name="vinculo"
                value={pessoaAtual.vinculo || obterVinculoPessoa(pessoaAtual)}
                onChange={(e) => handleCampoChange('vinculo', e.target.value)}
                style={{ background: '#121214', border: '1px solid #3b82f6', color: '#fff', fontWeight: 600 }}
              >
                <option value="Suspeito">🚨 Suspeito</option>
                <option value="Operador de CFTV">📹 Operador de CFTV</option>
                <option value="Fiscal de Prevenção">🛡️ Fiscal de Prevenção</option>
                <option value="Funcionário">👔 Funcionário</option>
                <option value="Testemunha">👁️ Testemunha</option>
                <option value="Cliente">🛒 Cliente</option>
              </select>
            </div>

            <div className="form-row">
              <label>Identificação obtida de que forma?</label>
              <input
                type="text"
                name="formaIdentificacao"
                value={pessoaAtual.formaIdentificacao || ''}
                onChange={(e) => handleCampoChange('formaIdentificacao', e.target.value)}
                placeholder="Ex: Câmeras CFTV, abordagem, testemunha..."
              />
            </div>

            <div className="form-row">
              <label>Observação / Vínculo Detalhado:</label>
              <input
                type="text"
                name="observacoes"
                value={pessoaAtual.observacoes || ''}
                onChange={(e) => handleCampoChange('observacoes', e.target.value)}
                placeholder="Ex: Operador CFTV, Fiscal de Loja..."
              />
            </div>
          </div>

          {/* Linha 3: 3 Colunas (Descrição Física, Vestimenta, Características) */}
          <div className="form-grid-3">
            <div className="form-row">
              <label>Descrição Física:</label>
              <input
                type="text"
                name="descricaoFisica"
                value={pessoaAtual.descricaoFisica || ''}
                onChange={(e) => handleCampoChange('descricaoFisica', e.target.value)}
                placeholder="Ex: Estatura média, aprox. 30 anos..."
              />
            </div>

            <div className="form-row">
              <label>Vestimenta:</label>
              <input
                type="text"
                name="vestimenta"
                value={pessoaAtual.vestimenta || ''}
                onChange={(e) => handleCampoChange('vestimenta', e.target.value)}
                placeholder="Ex: Camiseta preta, calça jeans, boné..."
              />
            </div>

            <div className="form-row">
              <label>Características Relevantes:</label>
              <input
                type="text"
                name="caracteristicas"
                value={pessoaAtual.caracteristicas || ''}
                onChange={(e) => handleCampoChange('caracteristicas', e.target.value)}
                placeholder="Ex: Tatuagem, mochila, óculos..."
              />
            </div>
          </div>

          {/* Linha 4: Observações Gerais */}
          <div className="form-row">
            <label>Observações Gerais da Pessoa:</label>
            <textarea
              name="observacoes"
              rows="2"
              value={pessoaAtual.observacoes || ''}
              onChange={(e) => handleCampoChange('observacoes', e.target.value)}
              placeholder="Outras informações pertinentes a este envolvido..."
              style={{
                width: '100%',
                padding: '6px 10px',
                borderRadius: '8px',
                border: '1px solid #2b2b2e',
                background: '#121214',
                color: '#fff',
                outline: 'none',
                boxSizing: 'border-box',
                fontSize: '13px',
                fontFamily: 'inherit',
                minHeight: '46px',
                maxHeight: '70px',
                resize: 'vertical',
              }}
            />
          </div>

          <hr className="modal-divider" style={{ margin: '4px 0' }} />

          {/* Botões do Rodapé */}
          <div className="modal-buttons" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '12px', color: '#94a3b8' }}>
              Total de envolvidos:{' '}
              <strong style={{ color: '#fff' }}>
                {listaPessoas.length} {listaPessoas.length === 1 ? 'pessoa' : 'pessoas'}
              </strong>
            </span>

            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="button"
                className="cancela"
                onClick={onClose}
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="salve"
              >
                💾 Salvar Pessoas Envolvidas
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
