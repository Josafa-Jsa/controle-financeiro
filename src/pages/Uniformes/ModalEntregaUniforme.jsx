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
  consultarProximoProtocoloUniforme,
  reservarProximoProtocoloUniforme,
  concluirFichaImpressaUniforme,
} from '../../services/uniformesService';
import {
  gerarComprovanteUniformeBlob,
} from '../../utils/gerarComprovanteUniformePDF';
import ModalVisualizadorDocumento from './ModalVisualizadorDocumento';
import ModalConfirmacaoSistema from './ModalConfirmacaoSistema';
import ModalPortal from '../../components/Visual Geral do Sistema/ModalPortal';
import { getUser, isAdmin } from '../../auth/auth';
import {
  ehFilialCompartilhadaUniformes,
  FILIAIS_COMPARTILHADAS_UNIFORMES,
  normalizarNomeFilial,
} from '../../utils/filialUtils';
import '../../components/Visual Geral do Sistema/modal.css';
import './uniformes.css';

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
  departamentoInicial = '',
  fichaImpressaAtiva = null,
  onFichaImpressaConcluida,
  bloquearFilial = false,
}) {
  const usuarioLogado = getUser();
  const isUserAdmin = isAdmin(usuarioLogado);
  const filialCadastradaUsuario = normalizarNomeFilial(
    usuarioFilial || usuarioLogado?.filial || getFilialPadrao()
  );

  // Opções de filial exibidas no seletor conforme o cadastro do usuário:
  // - ADMIN: todas as filiais
  // - Cadastrado em Filial 1, 4 ou 6: apenas Filial 1, Filial 4 e Filial 6
  // - Demais filiais: apenas a filial cadastrada do usuário
  const filiaisDisponiveisModal = useMemo(() => {
    if (isUserAdmin) {
      return FILIAIS_ENTREGA;
    }
    if (ehFilialCompartilhadaUniformes(filialCadastradaUsuario)) {
      return FILIAIS_COMPARTILHADAS_UNIFORMES;
    }
    return [filialCadastradaUsuario];
  }, [isUserAdmin, filialCadastradaUsuario]);

  const filialEfetivaInicial = filialCadastradaUsuario;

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
  const [modalConfirmarSemEstoqueAberto, setModalConfirmarSemEstoqueAberto] = useState(false);
  const [modoManualFilial, setModoManualFilial] = useState(false);
  const [modoManualTamanho, setModoManualTamanho] = useState(false);
  const [dropdownTamanhoAberto, setDropdownTamanhoAberto] = useState(false);
  const [tamanhoHover, setTamanhoHover] = useState(null);
  const [protocoloGlobalAtual, setProtocoloGlobalAtual] = useState('');
  const dropdownTamanhoRef = useRef(null);

  useEffect(() => {
    if (isOpen && !fichaImpressaAtiva?.protocolo) {
      consultarProximoProtocoloUniforme()
        .then((info) => {
          if (info?.proximoProtocoloFicha) {
            setProtocoloGlobalAtual(info.proximoProtocoloFicha);
          }
        })
        .catch(() => {});
    }
  }, [isOpen, fichaImpressaAtiva]);

  // Consulta ou gera o protocolo global da ficha (único para todas as filiais)
  const infoProtocolo = useMemo(() => {
    if (fichaImpressaAtiva?.protocolo) {
      return { protocolo: fichaImpressaAtiva.protocolo, isNovo: false };
    }
    const localInfo = consultarProtocoloColaborador({
      nome: formData.nome,
      matricula: formData.matricula,
      cpf: formData.cpf,
    });
    if (!localInfo.isNovo) return localInfo;
    return {
      protocolo: protocoloGlobalAtual || localInfo.protocolo,
      isNovo: true,
    };
  }, [fichaImpressaAtiva, protocoloGlobalAtual, formData.nome, formData.matricula, formData.cpf]);

  // Mapa de estoque atual por tamanho para o departamento, filial e estado selecionados
  const { estoquePorTamanho, totalEstoqueDepartamento } = useMemo(() => {
    const mapa = {};
    let totalDep = 0;
    const filialAlvo = formData.filial?.trim() || usuarioFilial || 'Filial 1';
    const ehCompartilhada = ehFilialCompartilhadaUniformes(filialAlvo);

    estoque.forEach((i) => {
      const itemFilial = i.filial || 'Filial 1';
      const matchFilial = !formData.filial?.trim()
        ? true
        : ehCompartilhada
          ? ehFilialCompartilhadaUniformes(itemFilial)
          : !i.filial || itemFilial === filialAlvo || itemFilial.toLowerCase() === filialAlvo.toLowerCase();

      if (!matchFilial) return;
      if (i.departamento !== formData.departamento) return;

      const qtdEstado =
        formData.estado === 'Novo'
          ? Number(i.estado_novo_qtd) || 0
          : Number(i.estado_usado_qtd) || 0;

      const tam = String(i.tamanho || '').trim();
      if (tam) {
        mapa[tam] = (mapa[tam] || 0) + qtdEstado;
      }
      totalDep += qtdEstado;
    });

    return { estoquePorTamanho: mapa, totalEstoqueDepartamento: totalDep };
  }, [estoque, formData.departamento, formData.estado, formData.filial, usuarioFilial]);

  // Saldo disponível para o tamanho selecionado (ou total do setor se tamanho estiver em branco)
  const saldoDisponivel = useMemo(() => {
    if (formData.tamanho && formData.tamanho.trim()) {
      return estoquePorTamanho[formData.tamanho.trim()] || 0;
    }
    return totalEstoqueDepartamento;
  }, [estoquePorTamanho, totalEstoqueDepartamento, formData.tamanho]);

  // Inicializa o formulário ao abrir (carrega rascunho ativo ou gera novo identificador)
  useEffect(() => {
    if (isOpen) {
      foiFinalizadoRef.current = false;

      if (fichaImpressaAtiva) {
        const d = rascunhoAtivo?.dados || {};
        draftIdRef.current = rascunhoAtivo?.id || `draft_ficha_${fichaImpressaAtiva.protocolo || Date.now()}`;
        setIsRascunhoAtivo(Boolean(rascunhoAtivo));
        setModoManualFilial(Boolean(d.filial && !filiaisDisponiveisModal.includes(d.filial)));
        setModoManualTamanho(false);
        setFormData({
          nome: d.nome || '',
          matricula: d.matricula || '',
          funcao: d.funcao || '',
          filial: d.filial || '',
          departamento: d.departamento || '',
          tamanho: d.tamanho || '',
          estado: d.estado || '',
          quantidade: d.quantidade ? String(d.quantidade) : '',
          trocaDevolucao: Boolean(d.trocaDevolucao),
          observacoes: d.observacoes || '',
        });
      } else if (rascunhoAtivo && rascunhoAtivo.dados) {
        const d = rascunhoAtivo.dados;
        draftIdRef.current = rascunhoAtivo.id;
        setIsRascunhoAtivo(true);
        const filialDraft = d.filial !== undefined ? d.filial : filialCadastradaUsuario;
        setModoManualFilial(
          Boolean(filialDraft && !filiaisDisponiveisModal.includes(filialDraft))
        );
        setFormData({
          nome: d.nome || '',
          matricula: d.matricula || '',
          funcao: d.funcao || '',
          filial: filialDraft,
          departamento: d.departamento || 'Hortifruti',
          tamanho: d.tamanho !== undefined ? d.tamanho : 'M',
          estado: d.estado || 'Novo',
          quantidade: String(d.quantidade || '1'),
          trocaDevolucao: Boolean(d.trocaDevolucao),
          observacoes: d.observacoes || '',
        });
      } else {
        const novoId = `draft_entrega_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
        draftIdRef.current = novoId;
        setIsRascunhoAtivo(false);
        setModoManualFilial(false);
        setFormData({
          nome: '',
          matricula: '',
          funcao: '',
          filial: filialCadastradaUsuario,
          departamento: departamentoInicial || 'Hortifruti',
          tamanho: 'M',
          estado: 'Novo',
          quantidade: '1',
          trocaDevolucao: false,
          observacoes: '',
        });
      }
      setModalConfirmarDevolucaoAberto(false);
      setModalConfirmarSemEstoqueAberto(false);
      setDropdownTamanhoAberto(false);
    }
  }, [isOpen, rascunhoAtivo, fichaImpressaAtiva, bloquearFilial, usuarioFilial, departamentoInicial]);

  // Fecha o dropdown customizado de tamanhos ao clicar fora
  useEffect(() => {
    if (!dropdownTamanhoAberto) return;
    const handleClickOutside = (e) => {
      if (dropdownTamanhoRef.current && !dropdownTamanhoRef.current.contains(e.target)) {
        setDropdownTamanhoAberto(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [dropdownTamanhoAberto]);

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
    const onEsc = (e) => {
      if (e.key !== 'Escape' || !isOpen) return;
      if (dropdownTamanhoAberto) {
        setDropdownTamanhoAberto(false);
        return;
      }
      if (!modalTermoAberto && !modalConfirmarDevolucaoAberto && !modalConfirmarSemEstoqueAberto) {
        handleFechar();
      }
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [isOpen, modalTermoAberto, modalConfirmarDevolucaoAberto, modalConfirmarSemEstoqueAberto, dropdownTamanhoAberto]);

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

  // Validação: permite finalizar se os parâmetros essenciais estiverem preenchidos; caso contrário salva como rascunho
  const validarCampos = () => {
    const camposFaltando = [];
    if (!formData.nome || !formData.nome.trim()) camposFaltando.push('Nome Completo');
    if (!formData.matricula || !formData.matricula.trim()) camposFaltando.push('Matrícula');
    if (!formData.funcao || !formData.funcao.trim()) camposFaltando.push('Função / Cargo');
    if (fichaImpressaAtiva && (!formData.filial || !formData.filial.trim())) camposFaltando.push('Filial');
    if (!formData.departamento || !formData.departamento.trim()) camposFaltando.push('Departamento');
    if (fichaImpressaAtiva && (!formData.tamanho || !formData.tamanho.trim())) camposFaltando.push('Tamanho');
    if (!formData.estado || !formData.estado.trim()) camposFaltando.push('Estado');

    const qtd = parseInt(formData.quantidade, 10);
    if (!qtd || qtd <= 0 || isNaN(qtd)) {
      camposFaltando.push('Quantidade válida (> 0)');
    }

    if (camposFaltando.length > 0) {
      if (fichaImpressaAtiva) {
        toast.warn(
          `⚠️ Preencha todos os campos anotados na ficha impressa (${camposFaltando.join(', ')}) para dar baixa no estoque.`
        );
        return false;
      }
      salvarRascunhoEntrega({
        id: draftIdRef.current,
        ...formData,
      });
      onRascunhosChange?.();

      toast.warn(
        `⚠️ Parâmetros incompletos (${camposFaltando.join(', ')}). A entrega foi salva em RASCUNHO para você concluir quando desejar!`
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
      const filialFinal = formData.filial?.trim() || 'Em branco (À caneta)';
      const tamanhoFinal = formData.tamanho?.trim() || 'Em branco (À caneta)';
      let protocoloDefinitivo = infoProtocolo.protocolo;
      if (!fichaImpressaAtiva?.protocolo && infoProtocolo.isNovo) {
        try {
          const seq = await reservarProximoProtocoloUniforme('ENTREGA');
          if (seq?.protocoloFicha) protocoloDefinitivo = seq.protocoloFicha;
        } catch (_) {}
      }
      const payload = {
        ...formData,
        empresa: 'BIG MASTER',
        filial: filialFinal,
        tamanho: tamanhoFinal,
        funcao: formData.funcao?.trim() || '',
        responsavel: user?.name || user?.nome || 'Operador',
        assinatura: 'Assinatura na Folha A4 Impressa',
        colaborador: formData.nome.trim(),
        protocoloFicha: protocoloDefinitivo,
        protocolo: protocoloDefinitivo,
      };

      await onSave(payload);
      if (fichaImpressaAtiva?.protocolo) {
        await concluirFichaImpressaUniforme(fichaImpressaAtiva.protocolo, payload);
        onFichaImpressaConcluida?.(fichaImpressaAtiva);
      }
      foiFinalizadoRef.current = true;

      // Exclui o rascunho caso existisse, pois foi concluído
      if (draftIdRef.current) {
        excluirRascunhoEntrega(draftIdRef.current);
      }
      onRascunhosChange?.();

      toast.success(
        fichaImpressaAtiva
          ? `Ficha ${fichaImpressaAtiva.protocolo} lançada! Baixa de ${formData.quantidade} uniforme(s) concluída no estoque.`
          : `Entrega de ${formData.quantidade} uniforme(s) finalizada com sucesso!`
      );
      onClose();
    } catch (err) {
      console.error('Erro ao salvar entrega de uniforme:', err);
      toast.error('Erro ao registrar a entrega do uniforme.');
    } finally {
      setSalvando(false);
    }
  };

  // Ação Salvar Entrega (se estoque for 0 ou menor que a quantidade, abre modal de confirmação)
  const handleSalvar = async (e) => {
    e.preventDefault();
    if (!validarCampos()) return;
    const qtd = parseInt(formData.quantidade, 10) || 1;
    if (saldoDisponivel <= 0 || qtd > saldoDisponivel) {
      setModalConfirmarSemEstoqueAberto(true);
      return;
    }
    await executarSalvarEntrega();
  };

  return (
    <ModalPortal>
      <div className="modal-overlay" onClick={handleFechar} role="dialog" aria-modal="true">
        <div
          className="modal-box uniformes-modal-box"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Cabeçalho */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '10px',
              marginBottom: '8px',
              borderBottom: '1px solid #1e293b',
              paddingBottom: '8px',
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0, flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <h2 style={{ margin: 0, fontSize: '17px', color: '#f8fafc', display: 'flex', alignItems: 'center', gap: '7px' }}>
                  <span>📦</span> Registrar Entrega de Uniforme
                </h2>
                <span
                  style={{
                    background: 'rgba(56, 189, 248, 0.15)',
                    color: '#38bdf8',
                    border: '1px solid rgba(56, 189, 248, 0.4)',
                    padding: '2px 9px',
                    borderRadius: '999px',
                    fontSize: '11px',
                    fontWeight: 800,
                    letterSpacing: '0.3px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    whiteSpace: 'nowrap',
                  }}
                  title="Protocolo oficial gerado e atribuído automaticamente à Ficha de Uniforme do Colaborador"
                >
                  <span>📋 Protocolo:</span>
                  <strong>{infoProtocolo.protocolo}</strong>
                  <span style={{ fontSize: '9.5px', opacity: 0.85 }}>({infoProtocolo.isNovo ? 'Novo' : 'Ficha Ativa'})</span>
                </span>
              </div>
              <p style={{ margin: 0, fontSize: '11.5px', color: '#94a3b8' }}>
                Preencha os campos obrigatórios para finalizar a entrega oficial ao colaborador.
              </p>
            </div>
            <button
              type="button"
              onClick={handleFechar}
              style={{
                background: 'none',
                border: 'none',
                color: '#94a3b8',
                fontSize: '20px',
                cursor: 'pointer',
                lineHeight: 1,
                flexShrink: 0,
              }}
              title="Fechar (Salva como rascunho se houver preenchimento)"
            >
              ✕
            </button>
          </div>

          {/* Banner de Lançamento de Ficha Impressa */}
          {fichaImpressaAtiva && (
            <div
              style={{
                background: 'rgba(16, 185, 129, 0.14)',
                border: '1px solid #10b981',
                borderRadius: '7px',
                padding: '7px 11px',
                marginBottom: '8px',
                fontSize: '11.5px',
                color: '#d1fae5',
                lineHeight: 1.35,
              }}
            >
              <strong style={{ color: '#34d399' }}>
                📄 Lançamento de Ficha Impressa • {fichaImpressaAtiva.protocolo} ({fichaImpressaAtiva.codigoRegistro}):
              </strong>{' '}
              Preencha os campos anotados à caneta na ficha para efetivar a <strong>baixa no estoque</strong> e atualizar a ficha do colaborador.
            </div>
          )}

          {/* Banner de Rascunho Ativo */}
          {isRascunhoAtivo && (
            <div
              style={{
                background: 'rgba(56, 189, 248, 0.12)',
                border: '1px solid #38bdf8',
                borderRadius: '6px',
                padding: '6px 10px',
                marginBottom: '8px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '8px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                <span style={{ fontSize: '14px' }}>📝</span>
                <span style={{ fontSize: '11.5px', color: '#7dd3fc', fontWeight: 700 }}>
                  Continuando Rascunho da Entrega. Todos os campos são obrigatórios para finalizar.
                </span>
              </div>
              <span style={{ fontSize: '10.5px', color: '#38bdf8', background: '#0f172a', padding: '2px 7px', borderRadius: '4px', fontWeight: 700, whiteSpace: 'nowrap' }}>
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
              padding: '6px 10px',
              marginBottom: '9px',
              display: 'flex',
              alignItems: 'center',
              gap: '7px',
            }}
          >
            <span style={{ fontSize: '14px', flexShrink: 0 }}>⚠️</span>
            <span style={{ fontSize: '11.5px', color: '#fca5a5', fontWeight: 700, lineHeight: 1.3 }}>
              REGRA DE TROCA: A substituição de uniforme é realizada somente mediante a DEVOLUÇÃO DO USADO (VELHO).
            </span>
          </div>

          <form onSubmit={handleSalvar} style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {/* Linha 1: Nome Completo, Matrícula e Função (3 colunas compactas) */}
            <div className="uniformes-entrega-grid-colab">
              <div className="form-row">
                <label className="required" style={{ fontSize: '11.5px', color: '#fed7aa', fontWeight: 600, margin: 0 }}>
                  👤 Nome Completo do Colaborador:
                </label>
                <input
                  type="text"
                  name="nome"
                  placeholder="Ex: João da Silva Santos"
                  value={formData.nome}
                  onChange={handleChange}
                  style={{ height: '34px', fontSize: '12.5px' }}
                  required
                />
              </div>

              <div className="form-row">
                <label className="required" style={{ fontSize: '11.5px', color: '#fed7aa', fontWeight: 600, margin: 0 }}>
                  🏷️ Matrícula / Registro:
                </label>
                <input
                  type="text"
                  name="matricula"
                  placeholder="Ex: 10458"
                  value={formData.matricula}
                  onChange={handleChange}
                  style={{ height: '34px', fontSize: '12.5px' }}
                  required
                />
              </div>

              <div className="form-row">
                <label className="required" style={{ fontSize: '11.5px', color: '#fed7aa', fontWeight: 600, margin: 0 }}>
                  📋 Função / Cargo:
                </label>
                <input
                  type="text"
                  name="funcao"
                  placeholder="Ex: Repositor, Operador de Caixa..."
                  value={formData.funcao}
                  onChange={handleChange}
                  style={{ height: '34px', fontSize: '12.5px' }}
                  required
                />
              </div>
            </div>

            {/* Linha 2: Filial e Departamento */}
            <div className="uniformes-entrega-grid-2">
              <div className="form-row">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label style={{ fontSize: '11.5px', color: '#fed7aa', fontWeight: 600, margin: 0 }}>
                    🏢 Filial:
                  </label>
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
                </div>

                {modoManualFilial ? (
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <input
                      type="text"
                      name="filial"
                      placeholder="Digite a filial (ou em branco p/ caneta)"
                      value={formData.filial}
                      onChange={handleChange}
                      style={{ height: '34px', fontSize: '12.5px', flex: 1 }}
                    />
                    <button
                      type="button"
                      onClick={() => setFormData((prev) => ({ ...prev, filial: '' }))}
                      title="Limpar campo para manter em branco"
                      style={{
                        padding: '0 8px',
                        height: '34px',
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
                    style={{
                      height: '34px',
                      fontSize: '12.5px',
                    }}
                  >
                    <option value="">-- [ Em branco (Preencher à caneta) ] --</option>
                    {filiaisDisponiveisModal.map((f) => (
                      <option key={f} value={f}>
                        {f}
                        {ehFilialCompartilhadaUniformes(f) ? ' (Estoque Compartilhado)' : ''}
                      </option>
                    ))}
                    <option value="__MANUAL__">✏️ Identificar filial manualmente...</option>
                  </select>
                )}
              </div>

              <div className="form-row">
                <label className="required" style={{ fontSize: '11.5px', color: '#fed7aa', fontWeight: 600, margin: 0 }}>
                  🏬 Departamento:
                </label>
                <select
                  name="departamento"
                  value={formData.departamento}
                  onChange={handleChange}
                  style={{ height: '34px', fontSize: '12.5px' }}
                  required
                >
                  {fichaImpressaAtiva && <option value="">-- Selecione o setor preenchido na ficha --</option>}
                  {getListaDepartamentos().map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Linha 3: Tamanho, Estado do Uniforme e Quantidade Entregue na mesma linha */}
            <div className="uniformes-entrega-grid-peca">
              <div className="form-row">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label style={{ fontSize: '11.5px', color: '#fed7aa', fontWeight: 600, margin: 0 }}>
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
                      placeholder="Digite o tamanho (ou em branco)"
                      value={formData.tamanho}
                      onChange={handleChange}
                      style={{ height: '34px', fontSize: '12.5px', flex: 1 }}
                    />
                    <button
                      type="button"
                      onClick={() => setFormData((prev) => ({ ...prev, tamanho: '' }))}
                      title="Limpar campo para manter em branco"
                      style={{
                        padding: '0 8px',
                        height: '34px',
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
                  <div ref={dropdownTamanhoRef} style={{ position: 'relative' }}>
                    <button
                      type="button"
                      onClick={() => setDropdownTamanhoAberto((prev) => !prev)}
                      style={{
                        width: '100%',
                        height: '34px',
                        fontSize: '12.5px',
                        padding: '0 10px',
                        background: '#0f172a',
                        color: '#f8fafc',
                        border: dropdownTamanhoAberto ? '1px solid #38bdf8' : '1px solid #334155',
                        borderRadius: '8px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '8px',
                        cursor: 'pointer',
                        textAlign: 'left',
                      }}
                    >
                      <span
                        style={{
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {!formData.tamanho
                          ? '-- [ Em branco (À caneta) ] --'
                          : `${formData.tamanho.startsWith('Boné') ? '🧢 ' : 'Tamanho: '}${formData.tamanho}`}
                      </span>

                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                        <span
                          style={{
                            fontSize: '11px',
                            fontWeight: 700,
                            padding: '1px 7px',
                            borderRadius: '999px',
                            background: saldoDisponivel > 0 ? 'rgba(16, 185, 129, 0.16)' : 'rgba(239, 68, 68, 0.16)',
                            color: saldoDisponivel > 0 ? '#34d399' : '#f87171',
                            border: `1px solid ${saldoDisponivel > 0 ? 'rgba(52, 211, 153, 0.35)' : 'rgba(248, 113, 113, 0.35)'}`,
                          }}
                        >
                          {saldoDisponivel} un
                        </span>
                        <span style={{ fontSize: '10px', color: '#94a3b8' }}>
                          {dropdownTamanhoAberto ? '▲' : '▼'}
                        </span>
                      </span>
                    </button>

                    {dropdownTamanhoAberto && (
                      <div
                        style={{
                          position: 'absolute',
                          top: 'calc(100% + 4px)',
                          left: 0,
                          right: 0,
                          zIndex: 9999,
                          background: '#0f172a',
                          border: '1px solid #38bdf8',
                          borderRadius: '8px',
                          boxShadow: '0 14px 32px rgba(0, 0, 0, 0.85)',
                          maxHeight: '220px',
                          overflowY: 'auto',
                          padding: '4px',
                        }}
                      >
                        {/* Opção Em branco */}
                        <div
                          onClick={() => {
                            setFormData((prev) => ({ ...prev, tamanho: '' }));
                            setDropdownTamanhoAberto(false);
                          }}
                          onMouseEnter={() => setTamanhoHover('__BRANCO__')}
                          onMouseLeave={() => setTamanhoHover(null)}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '8px',
                            padding: '7px 10px',
                            borderRadius: '5px',
                            cursor: 'pointer',
                            fontSize: '12.5px',
                            color: '#e2e8f0',
                            background:
                              formData.tamanho === ''
                                ? '#1d4ed8'
                                : tamanhoHover === '__BRANCO__'
                                  ? '#1e293b'
                                  : 'transparent',
                          }}
                        >
                          <span>-- [ Em branco (À caneta) ] --</span>
                          <span
                            style={{
                              fontSize: '11px',
                              fontWeight: 700,
                              padding: '2px 7px',
                              borderRadius: '999px',
                              background: totalEstoqueDepartamento > 0 ? 'rgba(16, 185, 129, 0.16)' : 'rgba(239, 68, 68, 0.16)',
                              color: totalEstoqueDepartamento > 0 ? '#34d399' : '#f87171',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            Total: {totalEstoqueDepartamento} un
                          </span>
                        </div>

                        {/* Tamanhos do setor selecionado com saldo atual à direita */}
                        {getTamanhosPorDepartamento(formData.departamento).map((t) => {
                          const qtdTam = estoquePorTamanho[t] || 0;
                          const isSelected = formData.tamanho === t;
                          const isHovered = tamanhoHover === t;
                          return (
                            <div
                              key={t}
                              onClick={() => {
                                setFormData((prev) => ({ ...prev, tamanho: t }));
                                setDropdownTamanhoAberto(false);
                              }}
                              onMouseEnter={() => setTamanhoHover(t)}
                              onMouseLeave={() => setTamanhoHover(null)}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: '8px',
                                padding: '6px 10px',
                                borderRadius: '5px',
                                cursor: 'pointer',
                                fontSize: '12.5px',
                                color: isSelected ? '#ffffff' : '#e2e8f0',
                                fontWeight: isSelected ? 700 : 500,
                                background: isSelected
                                  ? '#1d4ed8'
                                  : isHovered
                                    ? '#1e293b'
                                    : 'transparent',
                              }}
                            >
                              <span>
                                {t.startsWith('Boné') ? '🧢 ' : 'Tamanho: '}
                                {t}
                              </span>
                              <span
                                style={{
                                  fontSize: '11px',
                                  fontWeight: 700,
                                  padding: '2px 8px',
                                  borderRadius: '999px',
                                  background:
                                    qtdTam > 0
                                      ? isSelected
                                        ? 'rgba(16, 185, 129, 0.35)'
                                        : 'rgba(16, 185, 129, 0.16)'
                                      : isSelected
                                        ? 'rgba(239, 68, 68, 0.35)'
                                        : 'rgba(239, 68, 68, 0.14)',
                                  color: qtdTam > 0 ? '#34d399' : '#f87171',
                                  border: `1px solid ${qtdTam > 0 ? 'rgba(52, 211, 153, 0.35)' : 'rgba(248, 113, 113, 0.3)'}`,
                                  whiteSpace: 'nowrap',
                                }}
                              >
                                {qtdTam} un
                              </span>
                            </div>
                          );
                        })}

                        {/* Opção Digitar Manualmente */}
                        <div
                          onClick={() => {
                            setDropdownTamanhoAberto(false);
                            setModoManualTamanho(true);
                            setFormData((prev) => ({ ...prev, tamanho: '' }));
                          }}
                          onMouseEnter={() => setTamanhoHover('__MANUAL__')}
                          onMouseLeave={() => setTamanhoHover(null)}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: '7px 10px',
                            marginTop: '4px',
                            borderTop: '1px solid #1e293b',
                            borderRadius: '5px',
                            cursor: 'pointer',
                            fontSize: '12.5px',
                            color: '#38bdf8',
                            fontWeight: 600,
                            background: tamanhoHover === '__MANUAL__' ? '#1e293b' : 'transparent',
                          }}
                        >
                          <span>✏️ Digitar tamanho manualmente...</span>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="form-row">
                <label className="required" style={{ fontSize: '11.5px', color: '#fed7aa', fontWeight: 600, margin: 0 }}>
                  ✨ Estado do Uniforme:
                </label>
                <select
                  name="estado"
                  value={formData.estado}
                  onChange={handleChange}
                  style={{ height: '34px', fontSize: '12.5px' }}
                  required
                >
                  {fichaImpressaAtiva && <option value="">-- Selecione o estado da ficha --</option>}
                  <option value="Novo">✨ Novo</option>
                  <option value="Usado">🔄 Usado</option>
                </select>
              </div>

              <div className="form-row">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '4px' }}>
                  <label className="required" style={{ fontSize: '11.5px', color: '#fed7aa', fontWeight: 600, margin: 0 }}>
                    🔢 Qtd. Entregue:
                  </label>
                  <span
                    style={{
                      fontSize: '11px',
                      fontWeight: 700,
                      color: saldoDisponivel > 0 ? '#34d399' : '#f87171',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    Saldo: {saldoDisponivel} un
                  </span>
                </div>
                <input
                  type="number"
                  name="quantidade"
                  min="1"
                  step="1"
                  value={formData.quantidade}
                  onChange={handleChange}
                  style={{
                    height: '34px',
                    fontSize: '13px',
                    fontWeight: 700,
                    borderColor: saldoDisponivel <= 0 ? '#ef4444' : undefined,
                  }}
                  required
                />
              </div>
            </div>

            {/* Linha 4: Confirmação de Troca / Devolução do Usado */}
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
                padding: '7px 12px',
                display: 'flex',
                alignItems: 'center',
                gap: '9px',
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
                style={{ width: '16px', height: '16px', cursor: 'pointer', flexShrink: 0 }}
              />
              <label
                htmlFor="trocaDevolucao"
                onClick={(e) => e.preventDefault()}
                style={{ fontSize: '12px', color: '#f8fafc', cursor: 'pointer', margin: 0 }}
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
                  padding: '7px 10px',
                  fontSize: '11.5px',
                  color: '#e2e8f0',
                  lineHeight: 1.38,
                }}
              >
                <div style={{ fontWeight: 700, color: '#34d399', marginBottom: '2px', display: 'flex', alignItems: 'center', gap: '5px' }}>
                  <span>📜</span> Declaração do Recebido (Inclusa no Termo Impresso):
                </div>
                <div style={{ fontStyle: 'italic', color: '#cbd5e1' }}>
                  "Eu, <strong style={{ color: '#f8fafc' }}>{formData.nome.trim() ? formData.nome.trim().toUpperCase() : '[Nome do Colaborador]'}</strong>, inscrito na matrícula nº <strong style={{ color: '#f8fafc' }}>{formData.matricula.trim() || '[Número da Matrícula]'}</strong>, declaro ter solicitado a substituição do meu uniforme de trabalho por desgaste de uso, tendo realizado nesta data a devolução das peças antigas e recebido de imediato os novos itens em perfeitas condições de uso, firmando o presente termo para os devidos fins."
                </div>
              </div>
            )}

            {/* Linha 5: Campo de Assinatura na Folha A4 Impressa (compacto para caber sem corte) */}
            <div className="form-row">
              <div
                style={{
                  border: '1.5px dashed #475569',
                  borderRadius: '8px',
                  background: 'rgba(15, 23, 42, 0.65)',
                  padding: '8px 14px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '10px',
                }}
              >
                <span style={{ fontSize: '11.5px', color: '#fed7aa', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '5px' }}>
                  ✍️ Assinatura do Colaborador (Termo A4):
                </span>
                <div style={{ flex: '1 1 260px', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
                  <div
                    style={{
                      width: '100%',
                      maxWidth: '340px',
                      borderBottom: '1.5px solid #94a3b8',
                      height: '16px',
                      marginBottom: '4px',
                    }}
                  />
                  <div style={{ fontSize: '12px', fontWeight: 700, color: '#f8fafc' }}>
                    {formData.nome ? String(formData.nome).toUpperCase() : 'NOME DO COLABORADOR'}
                  </div>
                  <div style={{ fontSize: '11px', color: '#94a3b8' }}>
                    Matrícula: {formData.matricula || '---'} • Função: {formData.funcao || '---'} • Unidade: {formData.filial || 'Filial 1'}
                  </div>
                </div>
              </div>
            </div>

            {/* Rodapé de Ações: Fechar, Salvar Rascunho, Imprimir e Finalizar Entrega */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                borderTop: '1px solid #1e293b',
                paddingTop: '10px',
                marginTop: '2px',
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

      {/* Modal do Sistema: Confirmação de Entrega sem Estoque */}
      <ModalConfirmacaoSistema
        isOpen={modalConfirmarSemEstoqueAberto}
        onClose={() => setModalConfirmarSemEstoqueAberto(false)}
        onConfirmar={() => {
          executarSalvarEntrega();
        }}
        titulo="Estoque Zerado / Insuficiente"
        subtitulo={`${formData.departamento} • ${formData.tamanho ? `Tamanho ${formData.tamanho}` : 'Todos os tamanhos'} • ${formData.estado}`}
        mensagem={
          saldoDisponivel <= 0
            ? `O estoque atual para ${formData.departamento} (${formData.tamanho ? `Tamanho ${formData.tamanho}` : 'Todos os tamanhos'} - ${formData.estado}) está em 0 un. Deseja realmente salvar esta entrega sem estoque?`
            : `A quantidade informada (${formData.quantidade} un) é maior que o saldo atual em estoque (${saldoDisponivel} un) para ${formData.departamento} (${formData.tamanho ? `Tamanho ${formData.tamanho}` : 'Todos os tamanhos'} - ${formData.estado}). Deseja realmente salvar esta entrega mesmo sem estoque suficiente?`
        }
        textoConfirmar="Sim, Salvar Sem Estoque"
        textoCancelar="Cancelar"
        tipo="alerta"
      />
    </ModalPortal>
  );
}
