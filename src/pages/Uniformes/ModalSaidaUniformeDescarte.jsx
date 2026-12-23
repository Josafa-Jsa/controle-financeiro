import React, { useState, useEffect, useMemo, useRef } from 'react';
import { toast } from 'react-toastify';
import {
  getListaDepartamentos,
  TAMANHOS_PADRAO,
  getTamanhosPorDepartamento,
  salvarRascunhoUniforme,
  excluirRascunhoUniforme,
  consultarProximoProtocoloUniforme,
  reservarProximoProtocoloUniforme,
  concluirFichaImpressaUniforme,
} from '../../services/uniformesService';
import {
  gerarRelatorioBaixasUniformePDF,
  gerarRelatorioBaixasUniformeBlob,
} from '../../utils/gerarRelatorioBaixasUniformePDF';
import ModalVisualizadorDocumento from './ModalVisualizadorDocumento';
import ModalPortal from '../../components/Visual Geral do Sistema/ModalPortal';
import { getUser, isAdmin } from '../../auth/auth';
import {
  ehFilialCompartilhadaUniformes,
  FILIAIS_COMPARTILHADAS_UNIFORMES,
  normalizarNomeFilial,
} from '../../utils/filialUtils';
import '../../components/Visual Geral do Sistema/modal.css';
import './uniformes.css';

export const MOTIVOS_DESCARTE = [
  'Rasgado',
  'Manchado',
  'Impróprio para o Uso',
  'Desgaste Natural / Fim de Vida Útil',
  'Defeito de Fabricação',
  'Outro Motivo',
];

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

export default function ModalSaidaUniformeDescarte({
  isOpen,
  onClose,
  estoque = [],
  onSalvarBaixa,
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
  const filiaisDisponiveisModal = isUserAdmin
    ? FILIAIS_ENTREGA
    : ehFilialCompartilhadaUniformes(filialCadastradaUsuario)
      ? FILIAIS_COMPARTILHADAS_UNIFORMES
      : [filialCadastradaUsuario];
  const filialEfetivaInicial = filialCadastradaUsuario;

  const [formData, setFormData] = useState({
    motivo: 'Rasgado',
    outroMotivoTexto: '',
    filial: filialEfetivaInicial,
    departamento: 'Hortifruti',
    tamanho: 'M',
    estado: 'Usado',
    quantidade: '1',
    observacoes: '',
  });

  const [salvando, setSalvando] = useState(false);
  const [modalRelatorioAberto, setModalRelatorioAberto] = useState(false);
  const [relatorioBlob, setRelatorioBlob] = useState(null);
  const [protocoloGlobalAtual, setProtocoloGlobalAtual] = useState('');
  const draftIdRef = useRef(null);
  const foiFinalizadoRef = useRef(false);

  const temDadosBaixa = (d) =>
    Boolean(
      (d.observacoes && d.observacoes.trim()) ||
      (d.outroMotivoTexto && d.outroMotivoTexto.trim()) ||
      (parseInt(d.quantidade, 10) > 1) ||
      (d.motivo && d.motivo !== 'Rasgado') ||
      (d.departamento && d.departamento !== 'Hortifruti')
    );

  useEffect(() => {
    if (isOpen) {
      foiFinalizadoRef.current = false;
      if (!fichaImpressaAtiva?.protocolo) {
        consultarProximoProtocoloUniforme()
          .then((info) => {
            if (info?.proximoProtocoloFicha) setProtocoloGlobalAtual(info.proximoProtocoloFicha);
          })
          .catch(() => {});
      } else {
        setProtocoloGlobalAtual(fichaImpressaAtiva.protocolo);
      }
      if (fichaImpressaAtiva) {
        const d = rascunhoAtivo?.dados || {};
        draftIdRef.current = rascunhoAtivo?.id || `draft_ficha_${fichaImpressaAtiva.protocolo || Date.now()}`;
        setFormData({
          motivo: d.motivo || '',
          outroMotivoTexto: d.outroMotivoTexto || '',
          filial: d.filial || '',
          departamento: d.departamento || '',
          tamanho: d.tamanho || '',
          estado: d.estado || '',
          quantidade: d.quantidade ? String(d.quantidade) : '',
          observacoes: d.observacoes || '',
        });
      } else if (rascunhoAtivo && rascunhoAtivo.dados) {
        draftIdRef.current = rascunhoAtivo.id;
        const d = rascunhoAtivo.dados;
        setFormData({
          motivo: d.motivo || 'Rasgado',
          outroMotivoTexto: d.outroMotivoTexto || '',
          filial: d.filial !== undefined ? d.filial : (usuarioFilial || getFilialPadrao()),
          departamento: d.departamento || 'Hortifruti',
          tamanho: d.tamanho !== undefined ? d.tamanho : 'M',
          estado: d.estado || 'Usado',
          quantidade: String(d.quantidade || '1'),
          observacoes: d.observacoes || '',
        });
      } else {
        draftIdRef.current = `draft_baixa_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
        setFormData({
          motivo: 'Rasgado',
          outroMotivoTexto: '',
          filial: filialCadastradaUsuario,
          departamento: departamentoInicial || 'Hortifruti',
          tamanho: 'M',
          estado: 'Usado',
          quantidade: '1',
          observacoes: '',
        });
      }
      setModalRelatorioAberto(false);
      setRelatorioBlob(null);
    }
  }, [isOpen, rascunhoAtivo, fichaImpressaAtiva, bloquearFilial, usuarioFilial, departamentoInicial]);

  // Auto-salva rascunho de baixa no banco para compartilhamento com a filial
  useEffect(() => {
    if (!isOpen || foiFinalizadoRef.current) return;
    if (!temDadosBaixa(formData)) return;

    const timer = setTimeout(() => {
      const mot = formData.motivo === 'Outro Motivo' && formData.outroMotivoTexto
        ? `Outro: ${formData.outroMotivoTexto.trim()}`
        : formData.motivo;
      salvarRascunhoUniforme({
        id: draftIdRef.current,
        tipo: 'BAIXA',
        identificador: `${formData.departamento || 'Setor'} • ${mot || 'Baixa'}`,
        detalhes: `Tam: ${formData.tamanho || 'N/I'} • ${formData.quantidade || 1} un • ${formData.estado || 'Usado'}`,
        dados: { ...formData },
      });
      onRascunhosChange?.();
    }, 650);

    return () => clearTimeout(timer);
  }, [formData, isOpen, onRascunhosChange]);

  const handleFechar = () => {
    if (!foiFinalizadoRef.current && temDadosBaixa(formData)) {
      const mot = formData.motivo === 'Outro Motivo' && formData.outroMotivoTexto
        ? `Outro: ${formData.outroMotivoTexto.trim()}`
        : formData.motivo;
      salvarRascunhoUniforme({
        id: draftIdRef.current,
        tipo: 'BAIXA',
        identificador: `${formData.departamento || 'Setor'} • ${mot || 'Baixa'}`,
        detalhes: `Tam: ${formData.tamanho || 'N/I'} • ${formData.quantidade || 1} un • ${formData.estado || 'Usado'}`,
        dados: { ...formData },
      });
      onRascunhosChange?.();
      toast.info('Baixa em andamento salva em rascunho para sua filial.');
    }
    onClose();
  };

  useEffect(() => {
    const onEsc = (e) => e.key === 'Escape' && isOpen && handleFechar();
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [isOpen, formData]);

  // Consulta saldo disponível em estoque para a combinação levando em conta a filial
  const saldoDisponivel = useMemo(() => {
    const filialAlvo = formData.filial?.trim() || usuarioFilial || 'Filial 1';
    const ehCompartilhada = ehFilialCompartilhadaUniformes(filialAlvo);
    const itensFiltrados = estoque.filter((i) => {
      const itemFilial = i.filial || 'Filial 1';
      const matchFilial = !formData.filial?.trim()
        ? true
        : (ehCompartilhada
          ? ehFilialCompartilhadaUniformes(itemFilial)
          : (!i.filial || itemFilial === filialAlvo || itemFilial.toLowerCase() === filialAlvo.toLowerCase()));
      const matchDepto = i.departamento === formData.departamento;
      if (!matchDepto || !matchFilial) return false;
      if (formData.tamanho && formData.tamanho.trim()) {
        return i.tamanho === formData.tamanho.trim();
      }
      return true;
    });
    return itensFiltrados.reduce((total, item) => {
      const qtd = formData.estado === 'Novo'
        ? (Number(item.estado_novo_qtd) || 0)
        : (Number(item.estado_usado_qtd) || 0);
      return total + qtd;
    }, 0);
  }, [estoque, formData.departamento, formData.tamanho, formData.estado, formData.filial, usuarioFilial]);

  if (!isOpen) return null;

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const validarCampos = () => {
    if (!formData.motivo) {
      toast.warn('Selecione o motivo da baixa / descarte.');
      return false;
    }
    if (formData.motivo === 'Outro Motivo' && !formData.outroMotivoTexto.trim()) {
      toast.warn('Por favor, informe e descreva o motivo no campo "Especifique o Outro Motivo".');
      return false;
    }
    if (fichaImpressaAtiva && !formData.filial) {
      toast.warn('Selecione a Filial anotada na ficha impressa.');
      return false;
    }
    if (!formData.departamento) {
      toast.warn('Selecione o departamento.');
      return false;
    }
    if (!formData.tamanho) {
      toast.warn('Selecione o tamanho.');
      return false;
    }
    if (fichaImpressaAtiva && !formData.estado) {
      toast.warn('Selecione o Estado (Novo ou Usado) anotado na ficha impressa.');
      return false;
    }
    const qtd = parseInt(formData.quantidade, 10);
    if (!qtd || qtd <= 0) {
      toast.warn('Informe uma quantidade maior que zero.');
      return false;
    }
    return true;
  };

  const motivoFormatado = formData.motivo === 'Outro Motivo'
    ? `Outro: ${formData.outroMotivoTexto.trim()}`
    : formData.motivo;

  // Ação Gerar Relatório de Baixas no Modal do Sistema
  const handleGerarRelatorio = async () => {
    if (!validarCampos()) return;
    const user = getUser();
    const dadosParaPDF = {
      ...formData,
      filial: formData.filial || getFilialPadrao(),
      motivo: motivoFormatado,
      responsavel: user?.name || user?.nome || 'Operador / Estoquista',
    };
    try {
      const blob = await gerarRelatorioBaixasUniformeBlob(dadosParaPDF);
      setRelatorioBlob(blob);
      setModalRelatorioAberto(true);
    } catch (err) {
      console.error('Erro ao gerar laudo em PDF:', err);
      toast.error('Erro ao abrir o relatório.');
    }
  };

  // Ação Salvar Baixa
  const handleSalvar = async (e) => {
    e.preventDefault();
    if (!validarCampos()) return;

    setSalvando(true);
    try {
      const user = getUser();
      let protocoloDefinitivo = fichaImpressaAtiva?.protocolo || protocoloGlobalAtual || '';
      if (!fichaImpressaAtiva?.protocolo) {
        try {
          const seq = await reservarProximoProtocoloUniforme('BAIXA');
          if (seq?.protocoloFicha) protocoloDefinitivo = seq.protocoloFicha;
        } catch (_) {}
      }

      const payload = {
        filial: formData.filial || getFilialPadrao(),
        departamento: formData.departamento,
        tamanho: formData.tamanho,
        quantidade: parseInt(formData.quantidade, 10),
        estado: formData.estado || 'Usado',
        colaborador: `Baixa por ${motivoFormatado}`,
        responsavel: user?.name || user?.nome || 'Operador',
        protocolo: protocoloDefinitivo,
        protocoloFicha: protocoloDefinitivo,
        observacoes: `${fichaImpressaAtiva ? `[Ficha Impressa ${fichaImpressaAtiva.protocolo}] ` : ''}[BAIXA/DESCARTE • ${motivoFormatado.toUpperCase()}] ${formData.observacoes.trim()}`,
      };

      await onSalvarBaixa(payload);
      if (fichaImpressaAtiva?.protocolo) {
        await concluirFichaImpressaUniforme(fichaImpressaAtiva.protocolo, payload);
        onFichaImpressaConcluida?.(fichaImpressaAtiva);
      }
      foiFinalizadoRef.current = true;
      if (draftIdRef.current) {
        excluirRascunhoUniforme(draftIdRef.current);
      }
      onRascunhosChange?.();
      toast.success(
        fichaImpressaAtiva
          ? `Ficha ${fichaImpressaAtiva.protocolo} lançada! Baixa/descarte de ${formData.quantidade} uniforme(s) abatida do estoque.`
          : `Baixa de ${formData.quantidade} uniforme(s) (${motivoFormatado}) registrada e abatida do estoque com sucesso!`
      );
      onClose();
    } catch (err) {
      console.error('Erro ao registrar baixa de uniforme:', err);
      toast.error('Erro ao salvar a baixa do uniforme.');
    } finally {
      setSalvando(false);
    }
  };

  return (
    <ModalPortal>
      <div className="modal-overlay" onClick={handleFechar} role="dialog" aria-modal="true">
      <div
        className="modal-box uniformes-modal-box--compact"
        onClick={(e) => e.stopPropagation()}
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
          <div style={{ width: '100%' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
              <h2 style={{ margin: 0, fontSize: '18px', color: '#f87171', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span>🗑️</span> Saída de Uniforme (Baixa / Avaria)
              </h2>
              {(fichaImpressaAtiva?.protocolo || protocoloGlobalAtual) && (
                <span
                  style={{
                    background: 'rgba(14, 165, 233, 0.14)',
                    border: '1px solid rgba(56, 189, 248, 0.45)',
                    color: '#38bdf8',
                    padding: '3px 9px',
                    borderRadius: '999px',
                    fontSize: '11px',
                    fontWeight: 800,
                  }}
                >
                  📋 Protocolo: {fichaImpressaAtiva?.protocolo || protocoloGlobalAtual}
                </span>
              )}
            </div>
            <p style={{ margin: '3px 0 0', fontSize: '12px', color: '#94a3b8' }}>
              Registre a baixa de uniformes rasgados, manchados ou impróprios para o uso abatendo do estoque.
            </p>
          </div>
        </div>

        <form onSubmit={handleSalvar} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {fichaImpressaAtiva && (
            <div
              style={{
                background: 'rgba(239, 68, 68, 0.14)',
                border: '1.5px solid #ef4444',
                borderRadius: '8px',
                padding: '10px 12px',
                fontSize: '12px',
                color: '#fee2e2',
                lineHeight: 1.45,
              }}
            >
              <strong style={{ color: '#f87171', display: 'block', marginBottom: '2px' }}>
                📄 Lançamento de Ficha Impressa • Protocolo {fichaImpressaAtiva.protocolo} ({fichaImpressaAtiva.codigoRegistro})
              </strong>
              Preencha obrigatoriamente todos os campos anotados à caneta na ficha de saída/descarte para efetivar o <strong>descarte e abatimento no estoque</strong>.
            </div>
          )}

          {/* Linha 1: Motivo do Descarte / Baixa */}
          <div className="form-row">
            <label className="required" style={{ fontSize: '12px', color: '#fca5a5', fontWeight: 700 }}>
              ⚠️ Motivo da Saída / Baixa:
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))', gap: '8px', marginTop: '4px' }}>
              {MOTIVOS_DESCARTE.map((mot) => (
                <button
                  key={mot}
                  type="button"
                  onClick={() => setFormData((prev) => ({ ...prev, motivo: mot }))}
                  style={{
                    padding: '8px 10px',
                    borderRadius: '6px',
                    border: formData.motivo === mot ? '1px solid #ef4444' : '1px solid #334155',
                    background: formData.motivo === mot ? 'rgba(239, 68, 68, 0.2)' : '#111827',
                    color: formData.motivo === mot ? '#fca5a5' : '#cbd5e1',
                    fontSize: '12px',
                    fontWeight: formData.motivo === mot ? 700 : 500,
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                    textAlign: 'center',
                  }}
                >
                  {mot === 'Rasgado' && '✂️ '}
                  {mot === 'Manchado' && '🎨 '}
                  {mot === 'Impróprio para o Uso' && '🚫 '}
                  {mot === 'Desgaste Natural / Fim de Vida Útil' && '⏳ '}
                  {mot === 'Defeito de Fabricação' && '⚠️ '}
                  {mot === 'Outro Motivo' && '📝 '}
                  {mot}
                </button>
              ))}
            </div>
          </div>

          {/* Campo Condicional: Especificação Obrigatória do Outro Motivo */}
          {formData.motivo === 'Outro Motivo' && (
            <div className="form-row" style={{ animation: 'fadeInPage 0.2s ease' }}>
              <label className="required" style={{ fontSize: '12px', color: '#fca5a5', fontWeight: 700 }}>
                📝 Especifique o Outro Motivo (Obrigatório):
              </label>
              <input
                type="text"
                name="outroMotivoTexto"
                placeholder="Descreva exatamente o motivo da baixa (Ex: Extraviado na lavanderia, Queimado por ferro...)"
                value={formData.outroMotivoTexto}
                onChange={handleChange}
                style={{
                  height: '38px',
                  fontSize: '13px',
                  border: '1px solid #ef4444',
                  background: '#181114',
                }}
                autoFocus
                required
              />
            </div>
          )}

          {/* Linha 2: Filial e Departamento */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.3fr', gap: '10px' }}>
            <div className="form-row">
              <label className="required" style={{ fontSize: '12px', color: '#fed7aa', fontWeight: 600 }}>
                🏢 Filial:
              </label>
              <select
                name="filial"
                value={formData.filial}
                onChange={handleChange}
                style={{
                  height: '38px',
                  fontSize: '13px',
                }}
              >
                <option value="">-- [ Em branco (Preencher à caneta) ] --</option>
                {filiaisDisponiveisModal.map((f) => (
                  <option key={f} value={f}>
                    {f}
                    {ehFilialCompartilhadaUniformes(f) ? ' (Estoque Compartilhado)' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-row">
              <label className="required" style={{ fontSize: '12px', color: '#fed7aa', fontWeight: 600 }}>
                🏢 Departamento Referente ao Uniforme:
              </label>
              <select
                name="departamento"
                value={formData.departamento}
                onChange={handleChange}
                style={{ height: '38px', fontSize: '13px' }}
                required
              >
                {fichaImpressaAtiva && <option value="">-- Selecione o setor da ficha --</option>}
                {getListaDepartamentos().map((dep) => (
                  <option key={dep} value={dep}>
                    {dep}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Linha 3: Tamanho e Estado */}
          <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '10px' }}>
            <div className="form-row">
              <label className="required" style={{ fontSize: '12px', color: '#fed7aa', fontWeight: 600 }}>
                📏 Tamanho do Uniforme:
              </label>
              <select
                name="tamanho"
                value={formData.tamanho}
                onChange={handleChange}
                style={{ height: '36px', fontSize: '13px' }}
                required
              >
                {fichaImpressaAtiva && <option value="">-- Selecione o tamanho da ficha --</option>}
                {getTamanhosPorDepartamento(formData.departamento).map((tam) => (
                  <option key={tam} value={tam}>
                    {tam.startsWith('Boné') ? '🧢 ' : 'Tamanho: '}
                    {tam}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-row">
              <label className="required" style={{ fontSize: '12px', color: '#fed7aa', fontWeight: 600 }}>
                🏷️ Estado da Peça:
              </label>
              <select
                name="estado"
                value={formData.estado}
                onChange={handleChange}
                style={{ height: '36px', fontSize: '13px' }}
                required
              >
                {fichaImpressaAtiva && <option value="">-- Selecione --</option>}
                <option value="Usado">🔄 Usado / Desgastado</option>
                <option value="Novo">✨ Novo (Defeito de Fábrica)</option>
              </select>
            </div>
          </div>

          {/* Linha 4: Quantidade e Saldo em Estoque */}
          <div className="form-row">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <label className="required" style={{ fontSize: '12px', color: '#fed7aa', fontWeight: 600 }}>
                🔢 Quantidade a Ser Dada Baixa (Abatimento):
              </label>
              <span style={{ fontSize: '12px', color: saldoDisponivel > 0 ? '#34d399' : '#f87171', fontWeight: 700 }}>
                Saldo Atual em Estoque: {saldoDisponivel} un
              </span>
            </div>
            <input
              type="number"
              name="quantidade"
              min="1"
              step="1"
              value={formData.quantidade}
              onChange={handleChange}
              style={{ height: '38px', fontSize: '13.5px', fontWeight: 700 }}
              required
            />
          </div>

          {/* Linha 5: Observações / Laudo */}
          <div className="form-row">
            <label style={{ fontSize: '12px', color: '#cbd5e1' }}>
              📝 Descrição do Dano / Justificativa de Descarte (Opcional):
            </label>
            <textarea
              name="observacoes"
              rows="2"
              value={formData.observacoes}
              onChange={handleChange}
              placeholder="Ex: Peça rasgada na costura lateral, sem condições de reparo..."
              style={{
                width: '100%',
                padding: '6px 10px',
                borderRadius: '6px',
                border: '1px solid #2b2b2e',
                background: '#121214',
                color: '#fff',
                fontSize: '12.5px',
                resize: 'vertical',
                minHeight: '44px',
              }}
            />
          </div>

          {/* Rodapé de Ações: Fechar, Gerar Relatório e Salvar */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              borderTop: '1px solid #1e293b',
              paddingTop: '12px',
              marginTop: '6px',
            }}
          >
            <button
              type="button"
              onClick={handleFechar}
              disabled={salvando}
              style={{
                background: '#242b35',
                border: '1px solid #334155',
                color: '#cbd5e1',
                borderRadius: '6px',
                padding: '8px 16px',
                fontSize: '12.5px',
                cursor: 'pointer',
              }}
            >
              Fechar
            </button>

            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="button"
                onClick={handleGerarRelatorio}
                disabled={salvando}
                style={{
                  background: '#1e293b',
                  border: '1px solid #ef4444',
                  color: '#fca5a5',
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
                <span>📄</span> Gerar Relatório de Baixas
              </button>

              <button
                type="submit"
                disabled={salvando}
                style={{
                  background: 'linear-gradient(135deg, #dc2626 0%, #b91c1c 100%)',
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
                  boxShadow: '0 2px 10px rgba(220, 38, 38, 0.35)',
                }}
              >
                {salvando ? 'Salvando Baixa...' : '💾 Salvar Baixa no Estoque'}
              </button>
            </div>
          </div>
        </form>
      </div>

          </div>

    {/* Modal de Visualização Nativa do Laudo de Baixa e Descarte */}
    <ModalVisualizadorDocumento
      isOpen={modalRelatorioAberto}
      onClose={() => setModalRelatorioAberto(false)}
      titulo="Laudo Oficial de Baixa & Descarte de Uniformes"
      subtitulo={`Departamento: ${formData.departamento} • Motivo: ${motivoFormatado} • Quantidade: ${formData.quantidade} un`}
      blob={relatorioBlob}
      nomeArquivo={`Laudo_Baixa_Uniforme_${formData.departamento}_${Date.now()}.pdf`}
    />
  </ModalPortal>
);
}
