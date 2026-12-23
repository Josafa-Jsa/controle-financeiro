// src/components/Modais/ModalEntradaUniforme.jsx
import React, { useState, useEffect, useRef } from 'react';
import { toast } from 'react-toastify';
import {
  getListaDepartamentos,
  TAMANHOS_PADRAO,
  FABRICANTES_PADRAO,
  getTamanhosPorDepartamento,
  salvarRascunhoUniforme,
  excluirRascunhoUniforme,
  consultarProximoProtocoloUniforme,
  reservarProximoProtocoloUniforme,
  concluirFichaImpressaUniforme,
} from '../../services/uniformesService';
import { getUser, isAdmin } from '../../auth/auth';
import {
  ehFilialCompartilhadaUniformes,
  FILIAIS_COMPARTILHADAS_UNIFORMES,
  normalizarNomeFilial,
} from '../../utils/filialUtils';
import ModalPortal from '../../components/Visual Geral do Sistema/ModalPortal';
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

export default function ModalEntradaUniforme({
  isOpen,
  onClose,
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
  const filiaisDisponiveisModal = isUserAdmin
    ? FILIAIS_ENTREGA
    : ehFilialCompartilhadaUniformes(filialCadastradaUsuario)
      ? FILIAIS_COMPARTILHADAS_UNIFORMES
      : [filialCadastradaUsuario];
  const filialEfetivaInicial = filialCadastradaUsuario;

  const [formData, setFormData] = useState({
    filial: filialEfetivaInicial,
    departamento: 'Hortifruti',
    tamanho: 'M',
    quantidade: '1',
    estado: 'Novo',
    fabricante: 'Jucicler',
    outroFabricante: '',
    observacoes: '',
  });

  const [salvando, setSalvando] = useState(false);
  const [tamanhoCustom, setTamanhoCustom] = useState('');
  const [protocoloGlobalAtual, setProtocoloGlobalAtual] = useState('');
  const draftIdRef = useRef(null);
  const foiFinalizadoRef = useRef(false);

  const temDadosEntrada = (d) =>
    Boolean(
      (d.observacoes && d.observacoes.trim()) ||
      (d.outroFabricante && d.outroFabricante.trim()) ||
      (parseInt(d.quantidade, 10) > 1) ||
      (d.departamento && d.departamento !== 'Hortifruti') ||
      (d.tamanho && d.tamanho !== 'M')
    );

  useEffect(() => {
    if (isOpen) {
      foiFinalizadoRef.current = false;
      setTamanhoCustom('');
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
          filial: d.filial || '',
          departamento: d.departamento || '',
          tamanho: d.tamanho || '',
          quantidade: d.quantidade ? String(d.quantidade) : '',
          estado: d.estado || '',
          fabricante: d.fabricante || '',
          outroFabricante: d.outroFabricante || '',
          observacoes: d.observacoes || '',
        });
      } else if (rascunhoAtivo && rascunhoAtivo.dados) {
        draftIdRef.current = rascunhoAtivo.id;
        const d = rascunhoAtivo.dados;
        setFormData({
          filial: d.filial !== undefined ? d.filial : (usuarioFilial || getFilialPadrao()),
          departamento: d.departamento || 'Hortifruti',
          tamanho: d.tamanho || 'M',
          quantidade: String(d.quantidade || '1'),
          estado: d.estado || 'Novo',
          fabricante: d.fabricante || 'Jucicler',
          outroFabricante: d.outroFabricante || '',
          observacoes: d.observacoes || '',
        });
      } else {
        draftIdRef.current = `draft_entrada_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
        setFormData({
          filial: filialCadastradaUsuario,
          departamento: departamentoInicial || 'Hortifruti',
          tamanho: 'M',
          quantidade: '1',
          estado: 'Novo',
          fabricante: 'Jucicler',
          outroFabricante: '',
          observacoes: '',
        });
      }
    }
  }, [isOpen, rascunhoAtivo, fichaImpressaAtiva, bloquearFilial, usuarioFilial, departamentoInicial]);

  // Auto-salva rascunho de entrada no banco para compartilhamento com a filial
  useEffect(() => {
    if (!isOpen || foiFinalizadoRef.current) return;
    if (!temDadosEntrada(formData)) return;

    const timer = setTimeout(() => {
      salvarRascunhoUniforme({
        id: draftIdRef.current,
        tipo: 'ENTRADA',
        identificador: `${formData.departamento || 'Setor'} (${formData.fabricante || 'Fabricante'})`,
        detalhes: `Tam: ${formData.tamanho || 'M'} • ${formData.quantidade || 1} un • ${formData.estado || 'Novo'}`,
        dados: { ...formData },
      });
      onRascunhosChange?.();
    }, 650);

    return () => clearTimeout(timer);
  }, [formData, isOpen, onRascunhosChange]);

  const handleFechar = () => {
    if (!foiFinalizadoRef.current && temDadosEntrada(formData)) {
      salvarRascunhoUniforme({
        id: draftIdRef.current,
        tipo: 'ENTRADA',
        identificador: `${formData.departamento || 'Setor'} (${formData.fabricante || 'Fabricante'})`,
        detalhes: `Tam: ${formData.tamanho || 'M'} • ${formData.quantidade || 1} un • ${formData.estado || 'Novo'}`,
        dados: { ...formData },
      });
      onRascunhosChange?.();
      toast.info('Entrada em andamento salva em rascunho para sua filial.');
    }
    onClose();
  };

  useEffect(() => {
    const onEsc = (e) => e.key === 'Escape' && isOpen && handleFechar();
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [isOpen, formData]);

  if (!isOpen) return null;

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (fichaImpressaAtiva && !formData.filial) {
      toast.warn('Preencha a Filial informada manualmente na ficha impressa.');
      return;
    }
    if (!formData.departamento) {
      toast.warn('Selecione o departamento.');
      return;
    }
    if (!formData.tamanho) {
      toast.warn('Selecione o tamanho.');
      return;
    }
    if (fichaImpressaAtiva && !formData.estado) {
      toast.warn('Selecione o Estado (Novo ou Usado) informado na ficha impressa.');
      return;
    }
    if (fichaImpressaAtiva && !formData.fabricante) {
      toast.warn('Selecione o Fabricante informado na ficha impressa.');
      return;
    }
    const qtd = parseInt(formData.quantidade, 10);
    if (!qtd || qtd <= 0) {
      toast.warn('Informe uma quantidade maior que zero.');
      return;
    }
    if (formData.fabricante === 'Outro' && !formData.outroFabricante.trim()) {
      toast.warn('Informe o nome do fabricante.');
      return;
    }

    setSalvando(true);
    try {
      const fabricanteFinal =
        formData.fabricante === 'Outro'
          ? formData.outroFabricante.trim()
          : formData.fabricante;

      const tamanhoFinal =
        formData.tamanho === 'Personalizado'
          ? tamanhoCustom.trim()
          : formData.tamanho;
      if (!tamanhoFinal) {
        toast.warn('Informe o tamanho personalizado.');
        setSalvando(false);
        return;
      }

      let protocoloDefinitivo = fichaImpressaAtiva?.protocolo || protocoloGlobalAtual || '';
      if (!fichaImpressaAtiva?.protocolo) {
        try {
          const seq = await reservarProximoProtocoloUniforme('ENTRADA');
          if (seq?.protocoloFicha) protocoloDefinitivo = seq.protocoloFicha;
        } catch (_) {}
      }

      const payload = {
        filial: formData.filial || getFilialPadrao(),
        departamento: formData.departamento,
        tamanho: tamanhoFinal,
        quantidade: qtd,
        estado: formData.estado || 'Novo',
        fabricante: fabricanteFinal || 'Jucicler',
        observacoes: fichaImpressaAtiva
          ? `[Ficha Impressa ${fichaImpressaAtiva.protocolo}] ${formData.observacoes.trim()}`.trim()
          : formData.observacoes.trim(),
        protocolo: protocoloDefinitivo,
        protocoloFicha: protocoloDefinitivo,
      };

      await onSave(payload);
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
          ? `Ficha ${fichaImpressaAtiva.protocolo} lançada! Entrada de ${qtd} uniforme(s) registrada no estoque.`
          : `Entrada de ${qtd} uniforme(s) para ${formData.departamento} cadastrada com sucesso!`
      );
      onClose();
    } catch (err) {
      console.error('Erro ao cadastrar entrada de uniforme:', err);
      toast.error('Erro ao salvar a entrada do uniforme.');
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
            alignItems: 'center',
            gap: '12px',
            marginBottom: '16px',
            borderBottom: '1px solid #1e293b',
            paddingBottom: '12px',
          }}
        >
          <div
            style={{
              width: '40px',
              height: '40px',
              borderRadius: '8px',
              background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '20px',
            }}
          >
            ➕
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
              <h2 style={{ margin: 0, fontSize: '17px', color: '#f8fafc' }}>
                Cadastrar Entrada de Uniforme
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
            <p style={{ margin: '4px 0 0', fontSize: '12px', color: '#94a3b8' }}>
              Registre o recebimento e abastecimento de uniformes novos ou usados no estoque.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {fichaImpressaAtiva && (
            <div
              style={{
                background: 'rgba(14, 165, 233, 0.14)',
                border: '1.5px solid #38bdf8',
                borderRadius: '8px',
                padding: '10px 12px',
                fontSize: '12px',
                color: '#e0f2fe',
                lineHeight: 1.45,
              }}
            >
              <strong style={{ color: '#38bdf8', display: 'block', marginBottom: '2px' }}>
                📄 Lançamento de Ficha Impressa • Protocolo {fichaImpressaAtiva.protocolo} ({fichaImpressaAtiva.codigoRegistro})
              </strong>
              Preencha todos os campos conforme anotado manualmente na ficha de papel para efetivar a <strong>entrada no estoque</strong>.
            </div>
          )}

          {/* Linha 1: Filial, Departamento e Estado */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.3fr 1fr', gap: '10px' }}>
            <div className="form-row">
              <label className="required" style={{ fontSize: '12px', color: '#fed7aa', fontWeight: 600 }}>
                🏢 Filial:
              </label>
              <select
                name="filial"
                value={formData.filial}
                onChange={handleChange}
                style={{
                  height: '36px',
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
                🏢 Departamento:
              </label>
              <select
                name="departamento"
                value={formData.departamento}
                onChange={handleChange}
                style={{ height: '36px', fontSize: '13px' }}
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

            <div className="form-row">
              <label className="required" style={{ fontSize: '12px', color: '#fed7aa', fontWeight: 600 }}>
                🏷️ Estado:
              </label>
              <select
                name="estado"
                value={formData.estado}
                onChange={handleChange}
                style={{ height: '36px', fontSize: '13px' }}
                required
              >
                {fichaImpressaAtiva && <option value="">-- Selecione --</option>}
                <option value="Novo">✨ Novo</option>
                <option value="Usado">🔄 Usado</option>
              </select>
            </div>
          </div>

          {/* Linha 2: Tamanho e Quantidade */}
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
                <option value="Personalizado">Outro Tamanho (Digitar)...</option>
              </select>
              {formData.tamanho === 'Personalizado' && (
                <input
                  type="text"
                  placeholder="Ex: 56, Sob Medida..."
                  value={tamanhoCustom}
                  onChange={(e) => setTamanhoCustom(e.target.value)}
                  style={{ marginTop: '6px', height: '34px', fontSize: '12.5px' }}
                  required
                />
              )}
            </div>

            <div className="form-row">
              <label className="required" style={{ fontSize: '12px', color: '#fed7aa', fontWeight: 600 }}>
                🔢 Quantidade a ser dada Entrada:
              </label>
              <input
                type="number"
                name="quantidade"
                min="1"
                step="1"
                placeholder="Ex: 5"
                value={formData.quantidade}
                onChange={handleChange}
                style={{ height: '36px', fontSize: '13px', fontWeight: 700 }}
                required
              />
            </div>
          </div>

          {/* Linha 3: Empresa Responsável pela Fabricação */}
          <div className="form-row">
            <label className="required" style={{ fontSize: '12px', color: '#fed7aa', fontWeight: 600 }}>
              🏭 Empresa Responsável pela Fabricação:
            </label>
            <select
              name="fabricante"
              value={formData.fabricante}
              onChange={handleChange}
              style={{ height: '36px', fontSize: '13px' }}
              required
            >
              {fichaImpressaAtiva && <option value="">-- Selecione o fabricante da ficha --</option>}
              {FABRICANTES_PADRAO.map((fab) => (
                <option key={fab} value={fab}>
                  {fab}
                </option>
              ))}
            </select>
            {formData.fabricante === 'Outro' && (
              <input
                type="text"
                placeholder="Digite o nome da confecção/fabricante..."
                value={fabricanteCustom}
                onChange={(e) => setFabricanteCustom(e.target.value)}
                style={{ marginTop: '6px', height: '34px', fontSize: '12.5px' }}
                required
              />
            )}
          </div>

          {/* Linha 4: Observações / Lote / Detalhes */}
          <div className="form-row">
            <label style={{ fontSize: '12px', color: '#cbd5e1' }}>
              📝 Observações / Nº Nota / Lote (Opcional):
            </label>
            <textarea
              name="observacoes"
              rows="2"
              value={formData.observacoes}
              onChange={handleChange}
              placeholder="Ex: Lote recebido em perfeito estado referente ao pedido #4491..."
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

          {/* Rodapé de Ações */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '8px' }}>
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
            >
              Cancelar
            </button>

            <button
              type="submit"
              disabled={salvando}
              style={{
                background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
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
                boxShadow: '0 2px 8px rgba(2, 132, 199, 0.35)',
              }}
            >
              {salvando ? 'Salvando...' : '💾 Confirmar Entrada no Estoque'}
            </button>
          </div>
        </form>
      </div>
    </div>
  </ModalPortal>
  );
}
