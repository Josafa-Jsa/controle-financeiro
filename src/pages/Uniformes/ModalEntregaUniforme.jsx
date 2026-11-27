// src/components/Modais/ModalEntregaUniforme.jsx
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { toast } from 'react-toastify';
import {
  getListaDepartamentos,
  TAMANHOS_PADRAO,
  getTamanhosPorDepartamento,
  salvarRascunhoEntrega,
  excluirRascunhoEntrega,
  consultarProtocoloColaborador,
} from '../../services/uniformesService';
import {
  gerarComprovanteUniformeBlob,
} from '../../utils/gerarComprovanteUniformePDF';
import ModalVisualizadorDocumento from './ModalVisualizadorDocumento';
import ModalConfirmacaoSistema from './ModalConfirmacaoSistema';
import ModalPortal from '../../components/Visual Geral do Sistema/ModalPortal';
import { getUser } from '../../auth/auth';
import { ehFilialCompartilhadaUniformes } from '../../utils/filialUtils';
import '../../components/Visual Geral do Sistema/modal.css';

const FILIAIS_ENTREGA = [
  'Filial 1',
  'Filial 2',
  'Filial 3',
  'Filial 4',
  'Filial 5',
  'Filial 6',
  'Filial 7',
  'Filial Particular',
];

const getFilialPadrao = () => {
  const user = getUser();
  if (user?.filial && !user.filial.toLowerCase().includes('fazenda')) {
    return user.filial;
  }
  return 'Filial 1';
};

function temDadosPreenchidos(dados) {
  if (!dados) return false;
  return Boolean(
    (dados.nome && dados.nome.trim().length > 0) ||
    (dados.matricula && dados.matricula.trim().length > 0) ||
    (dados.funcao && dados.funcao.trim().length > 0) ||
    (dados.observacoes && dados.observacoes.trim().length > 0) ||
    dados.trocaDevolucao ||
    (dados.quantidade && String(dados.quantidade) !== '1')
  );
}

export default function ModalEntregaUniforme({
  isOpen,
  onClose,
  estoque = [],
  onSave,
  rascunhoAtivo,
  onRascunhosChange,
  usuarioFilial,
  bloquearFilial = false,
}) {
  const filialEfetivaInicial = (bloquearFilial && usuarioFilial) ? usuarioFilial : getFilialPadrao();

  const [formData, setFormData] = useState({
    nome: '',
    matricula: '',
    funcao: '',
    filial: filialEfetivaInicial,
    departamento: 'Hortifruti',
    tamanho: 'M',
    estado: 'Novo',
    quantidade: '1',
    trocaDevolucao: false,
    observacoes: '',
  });

  const draftIdRef = useRef(null);
  const foiFinalizadoRef = useRef(false);
  const [isRascunhoAtivo, setIsRascunhoAtivo] = useState(false);

  const [salvando, setSalvando] = useState(false);
  const [modalTermoAberto, setModalTermoAberto] = useState(false);
  const [termoBlob, setTermoBlob] = useState(null);
  const [modalConfirmarDevolucaoAberto, setModalConfirmarDevolucaoAberto] = useState(false);
  const [modoManualFilial, setModoManualFilial] = useState(false);
  const [modoManualTamanho, setModoManualTamanho] = useState(false);

  // Consulta ou gera o protocolo da ficha do colaborador (FU-YYYY-00001)
  const infoProtocolo = useMemo(() => {
    return consultarProtocoloColaborador({
      nome: formData.nome,
      matricula: formData.matricula,
      cpf: formData.cpf,
    });
  }, [formData.nome, formData.matricula, formData.cpf]);

  // Calcula saldo em estoque disponível para a combinação selecionada levando em conta a filial e o cluster compartilhado
  const saldoDisponivel = useMemo(() => {
    const filialAlvo = formData.filial || usuarioFilial || 'Filial 1';
    const ehCompartilhada = ehFilialCompartilhadaUniformes(filialAlvo);
    const item = estoque.find((i) => {
      const itemFilial = i.filial || 'Filial 1';
      const matchFilial = ehCompartilhada
        ? ehFilialCompartilhadaUniformes(itemFilial)
        : (!i.filial || itemFilial === filialAlvo || itemFilial.toLowerCase() === filialAlvo.toLowerCase());
      return (
        matchFilial &&
        i.departamento === formData.departamento &&
        i.tamanho === formData.tamanho
      );
    });
    if (!item) return 0;
    return formData.estado === 'Novo'
      ? (Number(item.estado_novo_qtd) || 0)
      : (Number(item.estado_usado_qtd) || 0);
  }, [estoque, formData.departamento, formData.tamanho, formData.estado, formData.filial, usuarioFilial]);

  // Inicializa o formulário ao abrir (carrega rascunho ativo ou gera novo identificador)
  useEffect(() => {
    if (isOpen) {
      foiFinalizadoRef.current = false;

      if (rascunhoAtivo && rascunhoAtivo.dados) {
        const d = rascunhoAtivo.dados;
        draftIdRef.current = rascunhoAtivo.id;
        setIsRascunhoAtivo(true);
        setFormData({
          nome: d.nome || '',
          matricula: d.matricula || '',
          funcao: d.funcao || '',
          filial: d.filial || ((bloquearFilial && usuarioFilial) ? usuarioFilial : getFilialPadrao()),
          departamento: d.departamento || 'Hortifruti',
          tamanho: d.tamanho || 'M',
          estado: d.estado || 'Novo',
          quantidade: String(d.quantidade || '1'),
          trocaDevolucao: Boolean(d.trocaDevolucao),
          observacoes: d.observacoes || '',
        });
      } else {
        const novoId = `draft_entrega_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
        draftIdRef.current = novoId;
        setIsRascunhoAtivo(false);
        setFormData({
          nome: '',
          matricula: '',
          funcao: '',
          filial: (bloquearFilial && usuarioFilial) ? usuarioFilial : getFilialPadrao(),
          departamento: 'Hortifruti',
          tamanho: 'M',
          estado: 'Novo',
          quantidade: '1',
          trocaDevolucao: false,
          observacoes: '',
        });
      }
      setModalConfirmarDevolucaoAberto(false);
    }
  }, [isOpen, rascunhoAtivo, bloquearFilial, usuarioFilial]);

  // Auto-salva silenciosamente o rascunho conforme o usuário vai preenchendo
  useEffect(() => {
    if (!isOpen || foiFinalizadoRef.current) return;
    if (!temDadosPreenchidos(formData)) return;

    const timer = setTimeout(() => {
      salvarRascunhoEntrega({
        id: draftIdRef.current,
        ...formData,
      });
      onRascunhosChange?.();
    }, 600);

    return () => clearTimeout(timer);
  }, [formData, isOpen, onRascunhosChange]);

  const handleFechar = () => {
    if (!foiFinalizadoRef.current && temDadosPreenchidos(formData)) {
      salvarRascunhoEntrega({
        id: draftIdRef.current,
        ...formData,
      });
      onRascunhosChange?.();
      toast.info('Processo de entrega não concluído mantido em rascunho para finalização posterior.');
    }
    onClose();
  };

  const handleSalvarRascunhoManual = () => {
    if (temDadosPreenchidos(formData)) {
      salvarRascunhoEntrega({
        id: draftIdRef.current,
        ...formData,
      });
      onRascunhosChange?.();
      toast.success('Rascunho da entrega salvo com sucesso!');
    } else {
      toast.info('Nenhum dado preenchido para salvar.');
    }
    onClose();
  };

  useEffect(() => {
    const onEsc = (e) =>
      e.key === 'Escape' &&
      isOpen &&
      !modalTermoAberto &&
      !modalConfirmarDevolucaoAberto &&
      handleFechar();
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [isOpen, modalTermoAberto, modalConfirmarDevolucaoAberto]);

  if (!isOpen) return null;

  const handleToggleTrocaDevolucao = (novoValor) => {
    if (novoValor) {
      setModalConfirmarDevolucaoAberto(true);
    } else {
      setFormData((prev) => ({ ...prev, trocaDevolucao: false }));
    }
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    if (name === 'trocaDevolucao') {
      handleToggleTrocaDevolucao(checked);
      return;
    }
    if (type === 'checkbox') {
      setFormData((prev) => ({ ...prev, [name]: checked }));
    } else {
      setFormData((prev) => ({ ...prev, [name]: value }));
    }
  };

  // Validação estrita: só permite finalizar se TODOS os campos estiverem preenchidos
  const validarCampos = () => {
    const camposFaltando = [];
    if (!formData.nome || !formData.nome.trim()) camposFaltando.push('Nome Completo');
    if (!formData.matricula || !formData.matricula.trim()) camposFaltando.push('Matrícula');
    if (!formData.funcao || !formData.funcao.trim()) camposFaltando.push('Função / Cargo');
    if (!formData.filial || !formData.filial.trim()) camposFaltando.push('Filial');
    if (!formData.departamento || !formData.departamento.trim()) camposFaltando.push('Departamento');
    if (!formData.tamanho || !formData.tamanho.trim()) camposFaltando.push('Tamanho');
    if (!formData.estado || !formData.estado.trim()) camposFaltando.push('Estado');

    const qtd = parseInt(formData.quantidade, 10);
    if (!qtd || qtd <= 0 || isNaN(qtd)) {
      camposFaltando.push('Quantidade válida (> 0)');
    }

    if (camposFaltando.length > 0) {
      salvarRascunhoEntrega({
        id: draftIdRef.current,
        ...formData,
      });
      onRascunhosChange?.();

      toast.warn(
        `⚠️ Para finalizar a entrega no sistema e baixar o estoque, todos os campos são obrigatórios! Faltando: ${camposFaltando.join(', ')}. (Caso deseje apenas preencher a caneta na folha impressa, clique no botão 'Imprimir Termo').`
      );
      return false;
    }

    // TRAVA OBRIGATÓRIA: Bloqueio estrito de entrega sem estoque
    if (saldoDisponivel <= 0) {
      salvarRascunhoEntrega({ id: draftIdRef.current, ...formData });
      onRascunhosChange?.();
      toast.error(
        `⛔ Entrega Bloqueada: Não há estoque disponível para ${formData.departamento} (Tam: ${formData.tamanho} - ${formData.estado}). Saldo atual: 0 un. Processo mantido em rascunho.`
      );
      return false;
    }

    if (qtd > saldoDisponivel) {
      salvarRascunhoEntrega({ id: draftIdRef.current, ...formData });
      onRascunhosChange?.();
      toast.error(
        `⛔ Entrega Bloqueada: A quantidade informada (${qtd} un) excede o saldo disponível em estoque (${saldoDisponivel} un). Processo mantido em rascunho.`
      );
      return false;
    }

    return true;
  };

  // Ação Imprimir Termo / Recibo em Modal Nativo do Sistema
  const handleImprimir = async () => {
    // Permite gerar e imprimir o termo mesmo com Filial, Tamanho ou Colaborador em branco
    // para viabilizar preenchimento manual posterior à caneta!
    const user = getUser();
    const dadosParaPDF = {
      ...formData,
      empresa: 'BIG MASTER',
      filial: formData.filial?.trim() || '',
      tamanho: formData.tamanho?.trim() || '',
      funcao: formData.funcao?.trim() || '',
      responsavel: user?.name || user?.nome || 'Operador / Encarregado',
      protocoloFicha: infoProtocolo.protocolo,
      protocolo: infoProtocolo.protocolo,
    };

    try {
      const blob = await gerarComprovanteUniformeBlob(dadosParaPDF);
      setTermoBlob(blob);
      setModalTermoAberto(true);
    } catch (err) {
      console.error('Erro ao gerar termo de entrega em PDF:', err);
      toast.error('Erro ao abrir visualização do termo.');
    }
  };

  const executarSalvarEntrega = async () => {
    setSalvando(true);
    try {
      const user = getUser();
      const payload = {
        ...formData,
        empresa: 'BIG MASTER',
        filial: formData.filial || getFilialPadrao(),
        funcao: formData.funcao?.trim() || '',
        responsavel: user?.name || user?.nome || 'Operador',
        assinatura: 'Assinatura na Folha A4 Impressa',
        colaborador: formData.nome.trim(),
        protocoloFicha: infoProtocolo.protocolo,
        protocolo: infoProtocolo.protocolo,
      };

      await onSave(payload);
      foiFinalizadoRef.current = true;

      // Exclui o rascunho caso existisse, pois foi concluído
      if (draftIdRef.current) {
        excluirRascunhoEntrega(draftIdRef.current);
      }
      onRascunhosChange?.();

      toast.success(`Entrega de ${formData.quantidade} uniforme(s) finalizada com sucesso!`);
      onClose();
    } catch (err) {
      console.error('Erro ao salvar entrega de uniforme:', err);
      toast.error('Erro ao registrar a entrega do uniforme.');
    } finally {
      setSalvando(false);
    }
  };

  // Ação Salvar Entrega
  const handleSalvar = async (e) => {
    e.preventDefault();
    if (!validarCampos()) return;
    await executarSalvarEntrega();
  };

  return (
    <ModalPortal>
      <div className="modal-overlay" onClick={handleFechar} role="dialog" aria-modal="true">
        <div
          className="modal-box modal-lg"
          onClick={(e) => e.stopPropagation()}
          style={{ maxWidth: '680px', width: '92%', maxHeight: '92vh', overflowY: 'auto' }}
        >
          {/* Cabeçalho */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '12px',
              borderBottom: '1px solid #1e293b',
              paddingBottom: '10px',
            }}
          >
            <div>
              <h2 style={{ margin: 0, fontSize: '18px', color: '#f8fafc', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span>📦</span> Registrar Entrega de Uniforme
              </h2>
              <p style={{ margin: '3px 0 0', fontSize: '12px', color: '#94a3b8' }}>
                Preencha todos os campos obrigatórios para finalizar a entrega oficial ao colaborador.
              </p>
            </div>
            <button
              type="button"
              onClick={handleFechar}
              style={{
                background: 'none',
                border: 'none',
                color: '#94a3b8',
                fontSize: '22px',
                cursor: 'pointer',
                lineHeight: 1,
              }}
              title="Fechar (Salva como rascunho se houver preenchimento)"
            >
              ✕
            </button>
          </div>

          {/* Banner de Rascunho Ativo */}
          {isRascunhoAtivo && (
            <div
              style={{
                background: 'rgba(56, 189, 248, 0.12)',
                border: '1px solid #38bdf8',
                borderRadius: '6px',
                padding: '8px 12px',
                marginBottom: '12px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '8px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ fontSize: '16px' }}>📝</span>
                <span style={{ fontSize: '12px', color: '#7dd3fc', fontWeight: 700 }}>
                  Continuando Rascunho da Entrega. Todos os campos são obrigatórios para finalizar.
                </span>
              </div>
              <span style={{ fontSize: '11px', color: '#38bdf8', background: '#0f172a', padding: '2px 8px', borderRadius: '4px', fontWeight: 700 }}>
                RASCUNHO ATIVO
              </span>
            </div>
          )}

          {/* ALERTA DE REGRA DE TROCA */}
          <div
            style={{
              background: 'rgba(239, 68, 68, 0.12)',
              border: '1px solid #ef4444',
              borderRadius: '6px',
              padding: '8px 12px',
              marginBottom: '14px',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <span style={{ fontSize: '16px' }}>⚠️</span>
            <span style={{ fontSize: '12px', color: '#fca5a5', fontWeight: 700 }}>
              REGRA DE TROCA: A substituição de uniforme é realizada somente mediante a DEVOLUÇÃO DO USADO (VELHO).
            </span>
          </div>

          <form onSubmit={handleSalvar} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {/* Linha 1: Nome Completo */}
            <div className="form-row">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px', flexWrap: 'wrap', gap: '6px' }}>
                <label className="required" style={{ fontSize: '12px', color: '#fed7aa', fontWeight: 600, margin: 0 }}>
                  👤 Nome Completo do Colaborador:
                </label>
                <span
                  style={{
                    background: 'rgba(56, 189, 248, 0.15)',
                    color: '#38bdf8',
                    border: '1px solid rgba(56, 189, 248, 0.4)',
                    padding: '2px 8px',
                    borderRadius: '6px',
                    fontSize: '11px',
                    fontWeight: 800,
                    letterSpacing: '0.4px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                  }}
                  title="Protocolo oficial gerado e atribuído automaticamente à Ficha de Uniforme do Colaborador"
                >
                  <span>📋 Protocolo da Ficha:</span>
                  <strong>{infoProtocolo.protocolo}</strong>
                  <span style={{ fontSize: '9.5px', opacity: 0.85 }}>({infoProtocolo.isNovo ? 'Novo' : 'Ficha Ativa'})</span>
                </span>
              </div>
              <input
                type="text"
                name="nome"
                placeholder="Ex: João da Silva Santos"
                value={formData.nome}
                onChange={handleChange}
                style={{ height: '36px', fontSize: '13px' }}
                required
              />
            </div>

            {/* Linha 2: Matrícula e Função */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.3fr', gap: '10px' }}>
              <div className="form-row">
                <label className="required" style={{ fontSize: '12px', color: '#fed7aa', fontWeight: 600 }}>
                  🏷️ Matrícula / Registro:
                </label>
                <input
                  type="text"
                  name="matricula"
                  placeholder="Ex: 10458"
                  value={formData.matricula}
                  onChange={handleChange}
                  style={{ height: '36px', fontSize: '13px' }}
                  required
                />
              </div>

              <div className="form-row">
                <label className="required" style={{ fontSize: '12px', color: '#fed7aa', fontWeight: 600 }}>
                  📋 Função / Cargo:
                </label>
                <input
                  type="text"
                  name="funcao"
                  placeholder="Ex: Repositor, Operador de Caixa..."
                  value={formData.funcao}
                  onChange={handleChange}
                  style={{ height: '36px', fontSize: '13px' }}
                  required
                />
              </div>
            </div>

            {/* Linha 3: Filial e Departamento */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.3fr', gap: '10px' }}>
              <div className="form-row">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                  <label style={{ fontSize: '12px', color: '#fed7aa', fontWeight: 600 }}>
                    🏢 Filial:
                  </label>
                  {!bloquearFilial && (
                    <button
                      type="button"
                      onClick={() => setModoManualFilial(!modoManualFilial)}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: '#38bdf8',
                        fontSize: '11px',
                        cursor: 'pointer',
                        padding: 0,
                        fontWeight: 600,
                        textDecoration: 'underline',
                      }}
                    >
                      {modoManualFilial ? '📋 Selecionar Lista' : '✏️ Digitar Manual'}
                    </button>
                  )}
                </div>

                {modoManualFilial && !bloquearFilial ? (
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <input
                      type="text"
                      name="filial"
                      placeholder="Digite a filial (ou em branco p/ caneta)"
                      value={formData.filial}
                      onChange={handleChange}
                      style={{ height: '36px', fontSize: '13px', flex: 1 }}
                    />
                    <button
                      type="button"
                      onClick={() => setFormData((prev) => ({ ...prev, filial: '' }))}
                      title="Limpar campo para manter em branco"
                      style={{
                        padding: '0 8px',
                        height: '36px',
                        background: '#334155',
                        color: '#cbd5e1',
                        border: '1px solid #475569',
                        borderRadius: '6px',
                        fontSize: '11px',
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      Em Branco
                    </button>
                  </div>
                ) : (
                  <select
                    name="filial"
                    value={formData.filial}
                    onChange={(e) => {
                      if (e.target.value === '__MANUAL__') {
                        setModoManualFilial(true);
                        setFormData((prev) => ({ ...prev, filial: '' }));
                      } else {
                        handleChange(e);
                      }
                    }}
                    disabled={bloquearFilial}
                    style={{
                      height: '36px',
                      fontSize: '13px',
                      ...(bloquearFilial
                        ? { cursor: 'not-allowed', background: 'rgba(30, 41, 59, 0.7)', color: '#38bdf8', fontWeight: 600 }
                        : {}),
                    }}
                  >
                    {bloquearFilial ? (
                      <option value={usuarioFilial || formData.filial}>
                        {usuarioFilial || formData.filial}
                        {ehFilialCompartilhadaUniformes(usuarioFilial || formData.filial) ? ' (Estoque Compartilhado 1, 4, 6 e 7)' : ''}
                      </option>
                    ) : (
                      <>
                        <option value="">-- [ Em branco (Preencher à caneta) ] --</option>
                        {FILIAIS_ENTREGA.map((f) => (
                          <option key={f} value={f}>
                            {f}
                          </option>
                        ))}
                        <option value="__MANUAL__">✏️ Identificar filial manualmente...</option>
                      </>
                    )}
                  </select>
                )}
              </div>

              <div className="form-row">
                <label className="required" style={{ fontSize: '12px', color: '#fed7aa', fontWeight: 600 }}>
                  🏬 Departamento:
                </label>
                <select
                  name="departamento"
                  value={formData.departamento}
                  onChange={handleChange}
                  style={{ height: '36px', fontSize: '13px' }}
                  required
                >
                  {getListaDepartamentos().map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Linha 4: Tamanho e Estado do Uniforme */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <div className="form-row">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                  <label style={{ fontSize: '12px', color: '#fed7aa', fontWeight: 600 }}>
                    📏 Tamanho do Uniforme:
                  </label>
                  <button
                    type="button"
                    onClick={() => setModoManualTamanho(!modoManualTamanho)}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: '#38bdf8',
                      fontSize: '11px',
                      cursor: 'pointer',
                      padding: 0,
                      fontWeight: 600,
                      textDecoration: 'underline',
                    }}
                  >
                    {modoManualTamanho ? '📋 Selecionar Lista' : '✏️ Digitar Manual'}
                  </button>
                </div>

                {modoManualTamanho ? (
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <input
                      type="text"
                      name="tamanho"
                      placeholder="Digite o tamanho (ou em branco p/ caneta)"
                      value={formData.tamanho}
                      onChange={handleChange}
                      style={{ height: '36px', fontSize: '13px', flex: 1 }}
                    />
                    <button
                      type="button"
                      onClick={() => setFormData((prev) => ({ ...prev, tamanho: '' }))}
                      title="Limpar campo para manter em branco"
                      style={{
                        padding: '0 8px',
                        height: '36px',
                        background: '#334155',
                        color: '#cbd5e1',
                        border: '1px solid #475569',
                        borderRadius: '6px',
                        fontSize: '11px',
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      Em Branco
                    </button>
                  </div>
                ) : (
                  <select
                    name="tamanho"
                    value={formData.tamanho}
                    onChange={(e) => {
                      if (e.target.value === '__MANUAL__') {
                        setModoManualTamanho(true);
                        setFormData((prev) => ({ ...prev, tamanho: '' }));
                      } else {
                        handleChange(e);
                      }
                    }}
                    style={{ height: '36px', fontSize: '13px' }}
                  >
                    <option value="">-- [ Em branco (Preencher à caneta) ] --</option>
                    {getTamanhosPorDepartamento(formData.departamento).map((t) => (
                      <option key={t} value={t}>
                        {t.startsWith('Boné') ? '🧢 ' : 'Tamanho: '}
                        {t}
                      </option>
                    ))}
                    <option value="__MANUAL__">✏️ Digitar tamanho manualmente...</option>
                  </select>
                )}
              </div>

              <div className="form-row">
                <label className="required" style={{ fontSize: '12px', color: '#fed7aa', fontWeight: 600 }}>
                  ✨ Estado do Uniforme:
                </label>
                <select
                  name="estado"
                  value={formData.estado}
                  onChange={handleChange}
                  style={{ height: '36px', fontSize: '13px' }}
                  required
                >
                  <option value="Novo">✨ Novo</option>
                  <option value="Usado">🔄 Usado</option>
                </select>
              </div>
            </div>

            {/* Linha 5: Quantidade Entregue */}
            <div className="form-row">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <label className="required" style={{ fontSize: '12px', color: '#fed7aa', fontWeight: 600 }}>
                  🔢 Quantidade Entregue:
                </label>
                <span
                  style={{
                    fontSize: '11.5px',
                    fontWeight: 700,
                    color: saldoDisponivel > 0 ? '#34d399' : '#f87171',
                  }}
                >
                  Saldo: {saldoDisponivel} un
                </span>
              </div>
              <input
                type="number"
                name="quantidade"
                min="1"
                max={Math.max(1, saldoDisponivel)}
                step="1"
                value={formData.quantidade}
                onChange={handleChange}
                style={{
                  height: '36px',
                  fontSize: '13px',
                  fontWeight: 700,
                  borderColor: saldoDisponivel <= 0 ? '#ef4444' : undefined,
                }}
                required
              />
            </div>

            {/* Linha 5: Confirmação de Troca / Devolução do Usado */}
            <div
              onClick={(e) => {
                if (e.target.id !== 'trocaDevolucao') {
                  handleToggleTrocaDevolucao(!formData.trocaDevolucao);
                }
              }}
              style={{
                background: '#111827',
                border: formData.trocaDevolucao ? '1px solid #10b981' : '1px solid #1e293b',
                borderRadius: '6px',
                padding: '10px 14px',
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                transition: 'border-color 0.2s ease',
                cursor: 'pointer',
                userSelect: 'none',
              }}
            >
              <input
                type="checkbox"
                id="trocaDevolucao"
                name="trocaDevolucao"
                checked={formData.trocaDevolucao}
                onChange={(e) => handleToggleTrocaDevolucao(e.target.checked)}
                style={{ width: '18px', height: '18px', cursor: 'pointer' }}
              />
              <label
                htmlFor="trocaDevolucao"
                onClick={(e) => e.preventDefault()}
                style={{ fontSize: '12.5px', color: '#f8fafc', cursor: 'pointer', margin: 0 }}
              >
                <strong>Troca com Devolução:</strong> Confirmo que o colaborador entregou o uniforme velho/usado na troca.
              </label>
            </div>

            {/* Declaração de Recebido exibida na tela ao marcar a caixa */}
            {formData.trocaDevolucao && (
              <div
                style={{
                  background: 'rgba(16, 185, 129, 0.08)',
                  border: '1px solid rgba(16, 185, 129, 0.35)',
                  borderRadius: '6px',
                  padding: '10px 14px',
                  fontSize: '12px',
                  color: '#e2e8f0',
                  lineHeight: 1.5,
                }}
              >
                <div style={{ fontWeight: 700, color: '#34d399', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span>📜</span> Declaração do Recebido (Inclusa no Termo Impresso):
                </div>
                <div style={{ fontStyle: 'italic', color: '#cbd5e1' }}>
                  "Eu, <strong style={{ color: '#f8fafc' }}>{formData.nome.trim() ? formData.nome.trim().toUpperCase() : '[Nome do Colaborador]'}</strong>, inscrito na matrícula nº <strong style={{ color: '#f8fafc' }}>{formData.matricula.trim() || '[Número da Matrícula]'}</strong>, declaro ter solicitado a substituição do meu uniforme de trabalho por desgaste de uso, tendo realizado nesta data a devolução das peças antigas e recebido de imediato os novos itens em perfeitas condições de uso, firmando o presente termo para os devidos fins."
                </div>
              </div>
            )}

            {/* Linha 6: Campo de Assinatura na Folha A4 Impressa */}
            <div className="form-row" style={{ marginTop: '6px' }}>
              <label style={{ fontSize: '12px', color: '#fed7aa', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '6px' }}>
                ✍️ Assinatura do Colaborador:
              </label>

              <div
                style={{
                  border: '2px dashed #475569',
                  borderRadius: '8px',
                  background: 'rgba(15, 23, 42, 0.65)',
                  padding: '16px 20px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  textAlign: 'center',
                }}
              >
                <div
                  style={{
                    width: '100%',
                    maxWidth: '380px',
                    borderBottom: '1.5px solid #94a3b8',
                    height: '24px',
                    marginBottom: '6px',
                  }}
                />
                <div style={{ fontSize: '13px', fontWeight: 700, color: '#f8fafc' }}>
                  {formData.nome ? String(formData.nome).toUpperCase() : 'NOME DO COLABORADOR'}
                </div>
                <div style={{ fontSize: '11.5px', color: '#94a3b8' }}>
                  Matrícula: {formData.matricula || '---'} • Função: {formData.funcao || '---'} • Unidade: {formData.filial || 'Filial 1'}
                </div>
                <span style={{ fontSize: '11.5px', color: '#38bdf8', marginTop: '4px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  {/* <span>📄</span> A assinatura será coletada manualmente na folha impressa (Termo A4) no momento da entrega. */}
                </span>
              </div>
            </div>

            {/* Rodapé de Ações: Fechar, Salvar Rascunho, Imprimir e Finalizar Entrega */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                borderTop: '1px solid #1e293b',
                paddingTop: '12px',
                marginTop: '6px',
                flexWrap: 'wrap',
                gap: '8px',
              }}
            >
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="button"
                  onClick={handleFechar}
                  disabled={salvando}
                  style={{
                    background: '#242b35',
                    border: '1px solid #334155',
                    color: '#cbd5e1',
                    borderRadius: '6px',
                    padding: '8px 14px',
                    fontSize: '12.5px',
                    cursor: 'pointer',
                  }}
                  title="Fechar e manter em rascunho se houver preenchimento"
                >
                  Fechar
                </button>

                <button
                  type="button"
                  onClick={handleSalvarRascunhoManual}
                  disabled={salvando}
                  style={{
                    background: '#0f172a',
                    border: '1px solid #f59e0b',
                    color: '#fbbf24',
                    borderRadius: '6px',
                    padding: '8px 14px',
                    fontSize: '12.5px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                  title="Salvar progresso atual como rascunho para finalizar depois"
                >
                  <span>📝</span> Salvar Rascunho
                </button>
              </div>

              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="button"
                  onClick={handleImprimir}
                  disabled={salvando}
                  style={{
                    background: '#1e293b',
                    border: '1px solid #38bdf8',
                    color: '#38bdf8',
                    padding: '8px 14px',
                    borderRadius: '6px',
                    fontSize: '12.5px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  <span>🖨️</span> Imprimir Termo
                </button>

                <button
                  type="submit"
                  disabled={salvando}
                  style={{
                    background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                    color: '#fff',
                    border: 'none',
                    padding: '8px 18px',
                    fontSize: '12.5px',
                    borderRadius: '6px',
                    cursor: 'pointer',
                    fontWeight: 700,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    boxShadow: '0 2px 10px rgba(16, 185, 129, 0.35)',
                  }}
                  title="Todos os campos devem estar preenchidos para finalizar"
                >
                  {salvando ? 'Finalizando...' : '✅ Finalizar Entrega'}
                </button>
              </div>
            </div>
          </form>
        </div>

      </div>

      {/* Modal de Visualização Nativa do Termo de Entrega */}
      <ModalVisualizadorDocumento
        isOpen={modalTermoAberto}
        onClose={() => setModalTermoAberto(false)}
        titulo="Termo Oficial de Entrega de Uniforme"
        subtitulo={`Colaborador(a): ${formData.nome} • Departamento: ${formData.departamento} • Tamanho: ${formData.tamanho}`}
        blob={termoBlob}
        nomeArquivo={`Termo_Entrega_Uniforme_${(formData.nome || 'Colaborador').replace(/\s+/g, '_')}.pdf`}
      />

      {/* Modal do Sistema: Confirmação de Devolução do Uniforme */}
      <ModalConfirmacaoSistema
        isOpen={modalConfirmarDevolucaoAberto}
        onClose={() => setModalConfirmarDevolucaoAberto(false)}
        onConfirmar={() => {
          setFormData((prev) => ({ ...prev, trocaDevolucao: true }));
        }}
        titulo="Controle de Uniformes"
        mensagem="Houve devolução de uniforme?"
        textoConfirmar="Sim, houve devolução"
        textoCancelar="Não"
        tipo="alerta"
      />
    </ModalPortal>
  );
}
