// src/pages/Combustivel/ModalGerarRequisicao.jsx
import React, { useState, useEffect, useMemo } from 'react';
import { toast } from 'react-toastify';
import ModalPortal from '../../components/Visual Geral do Sistema/ModalPortal';
import ModalVisualizadorDocumento from '../Uniformes/ModalVisualizadorDocumento';
import { gerarRequisicaoFrotaBlob } from '../../utils/gerarRequisicaoFrotaPDF';
import { formatarPlaca } from '../../services/abastecimentoService';
import {
  listarRequisicoesFrota,
  gerarProximoNumeroRequisicaoFrota,
  salvarRequisicaoFrota,
  excluirRequisicaoFrota,
} from '../../services/combustivelHerbicidasService';
import { getUser } from '../../auth/auth';
import { logEvent } from '../../utils/logger';
import { normalizarNomeFilial } from '../../utils/filialUtils';
import '../../components/Visual Geral do Sistema/modal.css';

const TIPOS_REQUISICAO = [
  {
    id: 'abastecimento',
    titulo: 'Abastecimento',
    icone: '⛽',
    cor: '#fbbf24',
    bg: 'rgba(245, 158, 11, 0.16)',
    borda: '#f59e0b',
  },
  {
    id: 'manutencao',
    titulo: 'Manutenção',
    icone: '🔧',
    cor: '#60a5fa',
    bg: 'rgba(37, 99, 235, 0.16)',
    borda: '#3b82f6',
  },
  {
    id: 'troca_oleo',
    titulo: 'Troca de Óleo',
    icone: '🛢️',
    cor: '#2dd4bf',
    bg: 'rgba(13, 148, 136, 0.16)',
    borda: '#14b8a6',
  },
];

const FILTROS_OLEO_OPCOES = [
  'Filtro de Óleo',
  'Filtro de Combustível',
  'Filtro de Ar',
  'Filtro de Cabine',
  'Filtro Racor / Separador',
];

export default function ModalGerarRequisicao({ isOpen, onClose, filial = 'Filial 1' }) {
  const [abaModal, setAbaModal] = useState('nova'); // 'nova' | 'historico'
  const [tipo, setTipo] = useState('abastecimento');
  const [historico, setHistorico] = useState([]);
  const [gerando, setGerando] = useState(false);

  // Campos comuns
  const [data, setData] = useState('');
  const [hora, setHora] = useState('');
  const [placa, setPlaca] = useState('');
  const [modeloVeiculo, setModeloVeiculo] = useState('');
  const [km, setKm] = useState('');
  const [motorista, setMotorista] = useState('');
  const [fornecedor, setFornecedor] = useState('');
  const [autorizadoPor, setAutorizadoPor] = useState('');
  const [valorEstimado, setValorEstimado] = useState('');
  const [observacoes, setObservacoes] = useState('');

  // Campos de Abastecimento
  const [tipoCombustivel, setTipoCombustivel] = useState('Diesel S10');
  const [litros, setLitros] = useState('');
  const [completarTanque, setCompletarTanque] = useState(false);

  // Campos de Manutenção
  const [categoriaManutencao, setCategoriaManutencao] = useState('Corretiva / Mecânica');
  const [urgencia, setUrgencia] = useState('Normal');
  const [descricaoServico, setDescricaoServico] = useState('');

  // Campos de Troca de Óleo
  const [tipoOleo, setTipoOleo] = useState('15W40 Mineral / Diesel');
  const [litrosOleo, setLitrosOleo] = useState('');
  const [proximaTrocaKm, setProximaTrocaKm] = useState('');
  const [filtrosSelecionados, setFiltrosSelecionados] = useState(['Filtro de Óleo', 'Filtro de Combustível']);

  // Preview PDF
  const [docPreview, setDocPreview] = useState({
    isOpen: false,
    titulo: '',
    subtitulo: '',
    blob: null,
    nomeArquivo: '',
  });

  const filialNorm = normalizarNomeFilial(filial || 'Filial 1');

  const resetarFormulario = () => {
    const agora = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const u = getUser() || {};
    setData(`${agora.getFullYear()}-${pad(agora.getMonth() + 1)}-${pad(agora.getDate())}`);
    setHora(`${pad(agora.getHours())}:${pad(agora.getMinutes())}`);
    setPlaca('');
    setModeloVeiculo('');
    setKm('');
    setMotorista('');
    setFornecedor('');
    setAutorizadoPor(u.name || u.nome || u.username || 'Gestor de Frota');
    setValorEstimado('');
    setObservacoes('');
    setTipoCombustivel('Diesel S10');
    setLitros('');
    setCompletarTanque(false);
    setCategoriaManutencao('Corretiva / Mecânica');
    setUrgencia('Normal');
    setDescricaoServico('');
    setTipoOleo('15W40 Mineral / Diesel');
    setLitrosOleo('');
    setProximaTrocaKm('');
    setFiltrosSelecionados(['Filtro de Óleo', 'Filtro de Combustível']);
  };

  useEffect(() => {
    if (isOpen) {
      setHistorico(listarRequisicoesFrota('todas'));
      resetarFormulario();
      setAbaModal('nova');
    }
  }, [isOpen, filial]);

  useEffect(() => {
    const onUpdate = () => setHistorico(listarRequisicoesFrota('todas'));
    window.addEventListener('jsa:requisicoes_combustivel_atualizadas', onUpdate);
    return () => window.removeEventListener('jsa:requisicoes_combustivel_atualizadas', onUpdate);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const onEsc = (e) => {
      if (e.key === 'Escape' && !docPreview.isOpen) onClose?.();
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [isOpen, docPreview.isOpen, onClose]);

  const historicoFilial = useMemo(() => {
    return (historico || []).filter(
      (r) => normalizarNomeFilial(r.filial || 'Filial 1').toLowerCase() === filialNorm.toLowerCase()
    );
  }, [historico, filialNorm]);

  const proximoNumero = useMemo(() => gerarProximoNumeroRequisicaoFrota(), [historico]);

  if (!isOpen) return null;

  const alternarFiltroOleo = (filtro) => {
    setFiltrosSelecionados((prev) =>
      prev.includes(filtro) ? prev.filter((f) => f !== filtro) : [...prev, filtro]
    );
  };

  const abrirVisualizacaoPDF = async (registro) => {
    setGerando(true);
    try {
      const blob = await gerarRequisicaoFrotaBlob(registro);
      const tipoLabel =
        registro.tipo === 'manutencao'
          ? 'Manutenção'
          : registro.tipo === 'troca_oleo'
            ? 'Troca de Óleo'
            : 'Abastecimento';
      setDocPreview({
        isOpen: true,
        titulo: `Requisição ${registro.numero} • ${tipoLabel}`,
        subtitulo: `Placa: ${registro.placa || '---'} • Motorista: ${registro.motorista || '---'} • ${registro.filial}`,
        blob,
        nomeArquivo: `Requisicao_${tipoLabel.replace(/\s+/g, '_')}_${registro.numero}.pdf`,
      });
    } catch (err) {
      console.error('[ModalGerarRequisicao] Erro ao gerar PDF:', err);
      toast.error('Erro ao gerar o PDF da requisição.');
    } finally {
      setGerando(false);
    }
  };

  const handleGerarRequisicao = async (e) => {
    e.preventDefault();

    if (!placa.trim()) {
      toast.warn('Informe a placa ou identificação do veículo.');
      return;
    }
    if (!motorista.trim()) {
      toast.warn('Informe o nome do motorista / condutor.');
      return;
    }
    if (tipo === 'abastecimento' && !completarTanque && (!Number(litros) || Number(litros) <= 0)) {
      toast.warn('Informe a quantidade de litros ou marque "Completar Tanque".');
      return;
    }
    if (tipo === 'manutencao' && !descricaoServico.trim()) {
      toast.warn('Descreva o serviço ou as peças necessárias para a manutenção.');
      return;
    }
    if (tipo === 'troca_oleo' && (!Number(litrosOleo) || Number(litrosOleo) <= 0)) {
      toast.warn('Informe a quantidade de litros de óleo.');
      return;
    }

    const registro = salvarRequisicaoFrota({
      tipo,
      filial: filialNorm,
      data,
      hora,
      placa: formatarPlaca(placa.trim()),
      modeloVeiculo: modeloVeiculo.trim(),
      km: km ? Number(km) : 0,
      motorista: motorista.trim(),
      fornecedor: fornecedor.trim(),
      autorizadoPor: autorizadoPor.trim() || 'Gestor',
      valorEstimado: valorEstimado ? Number(valorEstimado) : 0,
      observacoes: observacoes.trim(),
      // Abastecimento
      tipoCombustivel,
      litros: completarTanque ? 0 : Number(litros) || 0,
      completarTanque,
      // Manutenção
      categoriaManutencao,
      urgencia,
      descricaoServico: descricaoServico.trim(),
      // Troca de Óleo
      tipoOleo,
      litrosOleo: Number(litrosOleo) || 0,
      proximaTrocaKm: proximaTrocaKm ? Number(proximaTrocaKm) : 0,
      filtrosSelecionados,
    });

    setHistorico(listarRequisicoesFrota('todas'));

    logEvent('COMBUSTIVEL_REQUISICAO_GERADA', {
      numero: registro.numero,
      tipo: registro.tipo,
      placa: registro.placa,
      filial: registro.filial,
    });

    toast.success(`Requisição ${registro.numero} gerada e salva com sucesso!`);
    await abrirVisualizacaoPDF(registro);
  };

  const handleExcluirRequisicao = (id) => {
    excluirRequisicaoFrota(id);
    setHistorico(listarRequisicoesFrota('todas'));
    toast.info('Requisição removida do histórico.');
  };

  return (
    <ModalPortal>
      <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true">
        <div
          className="modal-box"
          onClick={(e) => e.stopPropagation()}
          style={{
            maxWidth: '880px',
            width: '96vw',
            padding: '16px 20px',
          }}
        >
          {/* Cabeçalho */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '10px',
              borderBottom: '1px solid #1e293b',
              paddingBottom: '10px',
              marginBottom: '10px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '22px' }}>📝</span>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <h2 style={{ margin: 0, fontSize: '17px', color: '#f8fafc', fontWeight: 800 }}>
                    Gerar Requisição de Frota
                  </h2>
                  <span
                    style={{
                      background: 'rgba(14, 165, 233, 0.14)',
                      border: '1px solid rgba(56, 189, 248, 0.45)',
                      color: '#38bdf8',
                      padding: '2px 9px',
                      borderRadius: '999px',
                      fontSize: '11px',
                      fontWeight: 800,
                    }}
                  >
                    {proximoNumero} • {filialNorm}
                  </span>
                </div>
                <p style={{ margin: '2px 0 0', fontSize: '11.5px', color: '#94a3b8' }}>
                  Emita requisições oficiais em PDF para abastecimento, manutenção ou troca de óleo.
                </p>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <button
                type="button"
                onClick={() => setAbaModal(abaModal === 'nova' ? 'historico' : 'nova')}
                style={{
                  background: abaModal === 'historico' ? 'rgba(56, 189, 248, 0.2)' : '#1e293b',
                  color: abaModal === 'historico' ? '#38bdf8' : '#cbd5e1',
                  border: '1px solid #334155',
                  padding: '6px 11px',
                  borderRadius: '7px',
                  fontSize: '12px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                {abaModal === 'nova'
                  ? `📋 Histórico (${historicoFilial.length})`
                  : '➕ Nova Requisição'}
              </button>

              <button
                type="button"
                onClick={onClose}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#94a3b8',
                  fontSize: '20px',
                  cursor: 'pointer',
                  lineHeight: 1,
                }}
                title="Fechar"
              >
                ✕
              </button>
            </div>
          </div>

          {abaModal === 'historico' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {historicoFilial.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '32px 16px', color: '#94a3b8', fontSize: '13px' }}>
                  Nenhuma requisição emitida ainda para <strong>{filialNorm}</strong>.
                </div>
              ) : (
                <div style={{ maxHeight: '380px', overflowY: 'auto', border: '1px solid #1e293b', borderRadius: '8px' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px', textAlign: 'left' }}>
                    <thead>
                      <tr style={{ background: '#1e293b', color: '#94a3b8' }}>
                        <th style={{ padding: '8px 10px' }}>Protocolo</th>
                        <th style={{ padding: '8px 10px' }}>Finalidade</th>
                        <th style={{ padding: '8px 10px' }}>Veículo / Placa</th>
                        <th style={{ padding: '8px 10px' }}>Motorista</th>
                        <th style={{ padding: '8px 10px' }}>Data</th>
                        <th style={{ padding: '8px 10px', textAlign: 'center' }}>Ações</th>
                      </tr>
                    </thead>
                    <tbody>
                      {historicoFilial.map((req) => (
                        <tr key={req.id} style={{ borderBottom: '1px solid #1e293b' }}>
                          <td style={{ padding: '8px 10px', fontWeight: 800, color: '#38bdf8' }}>{req.numero}</td>
                          <td style={{ padding: '8px 10px', fontWeight: 700, color: '#f8fafc' }}>
                            {req.tipo === 'manutencao'
                              ? '🔧 Manutenção'
                              : req.tipo === 'troca_oleo'
                                ? '🛢️ Troca de Óleo'
                                : '⛽ Abastecimento'}
                          </td>
                          <td style={{ padding: '8px 10px', color: '#cbd5e1' }}>
                            <strong>{req.placa}</strong> {req.modeloVeiculo ? `• ${req.modeloVeiculo}` : ''}
                          </td>
                          <td style={{ padding: '8px 10px', color: '#cbd5e1' }}>{req.motorista}</td>
                          <td style={{ padding: '8px 10px', color: '#94a3b8' }}>
                            {req.data} {req.hora}
                          </td>
                          <td style={{ padding: '8px 10px', textAlign: 'center', whiteSpace: 'nowrap' }}>
                            <div style={{ display: 'inline-flex', gap: '6px' }}>
                              <button
                                type="button"
                                onClick={() => abrirVisualizacaoPDF(req)}
                                style={{
                                  background: 'rgba(56, 189, 248, 0.14)',
                                  color: '#38bdf8',
                                  border: '1px solid rgba(56, 189, 248, 0.35)',
                                  padding: '4px 8px',
                                  borderRadius: '6px',
                                  fontSize: '11px',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                }}
                              >
                                🖨️ PDF
                              </button>
                              <button
                                type="button"
                                onClick={() => handleExcluirRequisicao(req.id)}
                                style={{
                                  background: 'rgba(239, 68, 68, 0.12)',
                                  color: '#f87171',
                                  border: '1px solid rgba(239, 68, 68, 0.3)',
                                  padding: '4px 8px',
                                  borderRadius: '6px',
                                  fontSize: '11px',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                }}
                              >
                                🗑️
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '6px' }}>
                <button
                  type="button"
                  onClick={() => setAbaModal('nova')}
                  style={{
                    background: '#1e293b',
                    color: '#f8fafc',
                    border: '1px solid #334155',
                    padding: '8px 16px',
                    borderRadius: '7px',
                    fontSize: '12.5px',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  Voltar para Nova Requisição
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleGerarRequisicao} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {/* Seletor de Necessidade (Abastecimento / Manutenção / Troca de Óleo) */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '8px' }}>
                {TIPOS_REQUISICAO.map((opt) => {
                  const ativo = tipo === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setTipo(opt.id)}
                      style={{
                        background: ativo ? opt.bg : '#111827',
                        border: ativo ? `1.5px solid ${opt.borda}` : '1px solid #1e293b',
                        color: ativo ? opt.cor : '#94a3b8',
                        borderRadius: '9px',
                        padding: '9px 10px',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '7px',
                        fontSize: '13px',
                        fontWeight: 800,
                        transition: 'all 0.18s ease',
                      }}
                    >
                      <span style={{ fontSize: '16px' }}>{opt.icone}</span>
                      <span>{opt.titulo}</span>
                    </button>
                  );
                })}
              </div>

              {/* Linha 1: Data, Hora, Placa, KM */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 0.85fr 1fr 1fr', gap: '8px' }}>
                <div className="form-row">
                  <label style={{ fontSize: '11.5px', color: '#fed7aa' }}>📅 Data:</label>
                  <input type="date" value={data} onChange={(e) => setData(e.target.value)} style={{ height: '34px' }} required />
                </div>

                <div className="form-row">
                  <label style={{ fontSize: '11.5px', color: '#fed7aa' }}>⏰ Hora:</label>
                  <input type="time" value={hora} onChange={(e) => setHora(e.target.value)} style={{ height: '34px' }} required />
                </div>

                <div className="form-row">
                  <label className="required" style={{ fontSize: '11.5px', color: '#fed7aa' }}>🚚 Placa / Veículo:</label>
                  <input
                    type="text"
                    placeholder="Ex: ABC-1234"
                    value={placa}
                    onChange={(e) => setPlaca(e.target.value.toUpperCase())}
                    style={{ height: '34px', fontWeight: 700 }}
                    required
                  />
                </div>

                <div className="form-row">
                  <label style={{ fontSize: '11.5px', color: '#cbd5e1' }}>⏱️ KM / Horímetro:</label>
                  <input
                    type="number"
                    min="0"
                    placeholder="Ex: 145200"
                    value={km}
                    onChange={(e) => setKm(e.target.value)}
                    style={{ height: '34px' }}
                  />
                </div>
              </div>

              {/* Linha 2: Modelo, Motorista, Posto/Oficina, Autorizado por */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1.1fr 1fr', gap: '8px' }}>
                <div className="form-row">
                  <label style={{ fontSize: '11.5px', color: '#cbd5e1' }}>🚘 Modelo / Frota:</label>
                  <input
                    type="text"
                    placeholder="Ex: Strada, Hilux, Volvo..."
                    value={modeloVeiculo}
                    onChange={(e) => setModeloVeiculo(e.target.value)}
                    style={{ height: '34px' }}
                  />
                </div>

                <div className="form-row">
                  <label className="required" style={{ fontSize: '11.5px', color: '#fed7aa' }}>👤 Motorista / Condutor:</label>
                  <input
                    type="text"
                    placeholder="Nome do condutor"
                    value={motorista}
                    onChange={(e) => setMotorista(e.target.value)}
                    style={{ height: '34px' }}
                    required
                  />
                </div>

                <div className="form-row">
                  <label style={{ fontSize: '11.5px', color: '#cbd5e1' }}>
                    {tipo === 'abastecimento' ? '⛽ Posto Autorizado:' : '🏢 Oficina / Prestador:'}
                  </label>
                  <input
                    type="text"
                    placeholder={tipo === 'abastecimento' ? 'Ex: Posto Big Master / Interno' : 'Ex: Auto Center / Oficina'}
                    value={fornecedor}
                    onChange={(e) => setFornecedor(e.target.value)}
                    style={{ height: '34px' }}
                  />
                </div>

                <div className="form-row">
                  <label style={{ fontSize: '11.5px', color: '#cbd5e1' }}>✍️ Autorizado Por:</label>
                  <input
                    type="text"
                    placeholder="Responsável"
                    value={autorizadoPor}
                    onChange={(e) => setAutorizadoPor(e.target.value)}
                    style={{ height: '34px' }}
                  />
                </div>
              </div>

              {/* Campos Dinâmicos conforme a Necessidade */}
              {tipo === 'abastecimento' && (
                <div
                  style={{
                    background: 'rgba(245, 158, 11, 0.07)',
                    border: '1px solid rgba(245, 158, 11, 0.3)',
                    borderRadius: '9px',
                    padding: '10px 12px',
                    display: 'grid',
                    gridTemplateColumns: '1.1fr 1fr 1fr',
                    gap: '8px',
                    alignItems: 'end',
                  }}
                >
                  <div className="form-row">
                    <label className="required" style={{ fontSize: '11.5px', color: '#fbbf24' }}>
                      ⛽ Combustível / Insumo:
                    </label>
                    <select
                      value={tipoCombustivel}
                      onChange={(e) => setTipoCombustivel(e.target.value)}
                      style={{ height: '34px' }}
                    >
                      <option value="Diesel S10">Diesel S10</option>
                      <option value="Diesel Comum (S500)">Diesel Comum (S500)</option>
                      <option value="Gasolina Comum">Gasolina Comum</option>
                      <option value="Gasolina Aditivada">Gasolina Aditivada</option>
                      <option value="Etanol">Etanol</option>
                      <option value="Arla 32">Arla 32</option>
                    </select>
                  </div>

                  <div className="form-row">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '4px' }}>
                      <label className="required" style={{ fontSize: '11.5px', color: '#fbbf24' }}>
                        🔢 Quantidade (Litros):
                      </label>
                      <label style={{ fontSize: '11px', color: '#38bdf8', display: 'inline-flex', alignItems: 'center', gap: '4px', cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={completarTanque}
                          onChange={(e) => setCompletarTanque(e.target.checked)}
                        />
                        Completar
                      </label>
                    </div>
                    <input
                      type="number"
                      min="1"
                      step="0.01"
                      disabled={completarTanque}
                      placeholder={completarTanque ? 'Completar Tanque' : 'Ex: 150'}
                      value={completarTanque ? '' : litros}
                      onChange={(e) => setLitros(e.target.value)}
                      style={{ height: '34px', opacity: completarTanque ? 0.65 : 1 }}
                    />
                  </div>

                  <div className="form-row">
                    <label style={{ fontSize: '11.5px', color: '#cbd5e1' }}>💵 Valor Limite / Estimado (R$):</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="Opcional (Ex: 850.00)"
                      value={valorEstimado}
                      onChange={(e) => setValorEstimado(e.target.value)}
                      style={{ height: '34px' }}
                    />
                  </div>
                </div>
              )}

              {tipo === 'manutencao' && (
                <div
                  style={{
                    background: 'rgba(37, 99, 235, 0.08)',
                    border: '1px solid rgba(59, 130, 246, 0.35)',
                    borderRadius: '9px',
                    padding: '10px 12px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px',
                  }}
                >
                  <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 0.9fr 1fr', gap: '8px' }}>
                    <div className="form-row">
                      <label className="required" style={{ fontSize: '11.5px', color: '#60a5fa' }}>
                        🔧 Tipo de Manutenção:
                      </label>
                      <select
                        value={categoriaManutencao}
                        onChange={(e) => setCategoriaManutencao(e.target.value)}
                        style={{ height: '34px' }}
                      >
                        <option value="Corretiva / Mecânica">Corretiva / Mecânica</option>
                        <option value="Preventiva / Revisão">Preventiva / Revisão</option>
                        <option value="Elétrica / Bateria">Elétrica / Bateria</option>
                        <option value="Pneus / Alinhamento / Balanceamento">Pneus / Alinhamento / Balanceamento</option>
                        <option value="Freios / Suspensão">Freios / Suspensão</option>
                        <option value="Funilaria / Pintura / Outros">Funilaria / Pintura / Outros</option>
                      </select>
                    </div>

                    <div className="form-row">
                      <label style={{ fontSize: '11.5px', color: '#60a5fa' }}>🚨 Prioridade:</label>
                      <select value={urgencia} onChange={(e) => setUrgencia(e.target.value)} style={{ height: '34px' }}>
                        <option value="Normal">Normal</option>
                        <option value="Alta">Alta</option>
                        <option value="Urgente (Veículo Parado)">Urgente (Veículo Parado)</option>
                      </select>
                    </div>

                    <div className="form-row">
                      <label style={{ fontSize: '11.5px', color: '#cbd5e1' }}>💵 Valor Orçado / Limite (R$):</label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        placeholder="Opcional (Ex: 1200.00)"
                        value={valorEstimado}
                        onChange={(e) => setValorEstimado(e.target.value)}
                        style={{ height: '34px' }}
                      />
                    </div>
                  </div>

                  <div className="form-row">
                    <label className="required" style={{ fontSize: '11.5px', color: '#60a5fa' }}>
                      🛠️ Descrição do Serviço / Peças Necessárias:
                    </label>
                    <textarea
                      rows="2"
                      placeholder="Descreva o defeito relatado, peças autorizadas e serviços a executar..."
                      value={descricaoServico}
                      onChange={(e) => setDescricaoServico(e.target.value)}
                      style={{ minHeight: '46px', resize: 'vertical' }}
                      required
                    />
                  </div>
                </div>
              )}

              {tipo === 'troca_oleo' && (
                <div
                  style={{
                    background: 'rgba(13, 148, 136, 0.08)',
                    border: '1px solid rgba(20, 184, 166, 0.35)',
                    borderRadius: '9px',
                    padding: '10px 12px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px',
                  }}
                >
                  <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 0.8fr 0.95fr 0.95fr', gap: '8px' }}>
                    <div className="form-row">
                      <label className="required" style={{ fontSize: '11.5px', color: '#2dd4bf' }}>
                        🛢️ Tipo / Viscosidade do Óleo:
                      </label>
                      <select value={tipoOleo} onChange={(e) => setTipoOleo(e.target.value)} style={{ height: '34px' }}>
                        <option value="15W40 Mineral / Diesel">15W40 Mineral / Diesel</option>
                        <option value="10W40 Semissintético">10W40 Semissintético</option>
                        <option value="5W30 Sintético">5W30 Sintético</option>
                        <option value="5W40 Sintético">5W40 Sintético</option>
                        <option value="20W50 Mineral">20W50 Mineral</option>
                        <option value="Óleo Hidráulico / Câmbio / Diferencial">Óleo Hidráulico / Câmbio / Diferencial</option>
                        <option value="Outro (Especificar nas observações)">Outro (Especificar nas observações)</option>
                      </select>
                    </div>

                    <div className="form-row">
                      <label className="required" style={{ fontSize: '11.5px', color: '#2dd4bf' }}>🔢 Litros:</label>
                      <input
                        type="number"
                        min="0.5"
                        step="0.5"
                        placeholder="Ex: 10"
                        value={litrosOleo}
                        onChange={(e) => setLitrosOleo(e.target.value)}
                        style={{ height: '34px' }}
                        required
                      />
                    </div>

                    <div className="form-row">
                      <label style={{ fontSize: '11.5px', color: '#cbd5e1' }}>⏭️ Próx. Troca (KM):</label>
                      <input
                        type="number"
                        min="0"
                        placeholder="Ex: 155200"
                        value={proximaTrocaKm}
                        onChange={(e) => setProximaTrocaKm(e.target.value)}
                        style={{ height: '34px' }}
                      />
                    </div>

                    <div className="form-row">
                      <label style={{ fontSize: '11.5px', color: '#cbd5e1' }}>💵 Valor Estimado (R$):</label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        placeholder="Opcional"
                        value={valorEstimado}
                        onChange={(e) => setValorEstimado(e.target.value)}
                        style={{ height: '34px' }}
                      />
                    </div>
                  </div>

                  <div>
                    <span style={{ fontSize: '11.5px', color: '#2dd4bf', fontWeight: 700, display: 'block', marginBottom: '5px' }}>
                      🧩 Filtros Autorizados para Substituição:
                    </span>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                      {FILTROS_OLEO_OPCOES.map((filtro) => {
                        const marcado = filtrosSelecionados.includes(filtro);
                        return (
                          <button
                            key={filtro}
                            type="button"
                            onClick={() => alternarFiltroOleo(filtro)}
                            style={{
                              background: marcado ? 'rgba(20, 184, 166, 0.22)' : '#111827',
                              color: marcado ? '#5eead4' : '#94a3b8',
                              border: marcado ? '1px solid #14b8a6' : '1px solid #334155',
                              padding: '4px 10px',
                              borderRadius: '999px',
                              fontSize: '11.5px',
                              fontWeight: 700,
                              cursor: 'pointer',
                            }}
                          >
                            {marcado ? '✓ ' : '+ '}
                            {filtro}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* Observações */}
              <div className="form-row">
                <label style={{ fontSize: '11.5px', color: '#cbd5e1' }}>📝 Observações / Justificativa (Opcional):</label>
                <input
                  type="text"
                  placeholder="Ex: Emitir cupom fiscal no CNPJ da empresa, urgente para viagem..."
                  value={observacoes}
                  onChange={(e) => setObservacoes(e.target.value)}
                  style={{ height: '34px' }}
                />
              </div>

              {/* Rodapé */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  borderTop: '1px solid #1e293b',
                  paddingTop: '10px',
                  marginTop: '2px',
                  gap: '8px',
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    type="button"
                    onClick={onClose}
                    style={{
                      background: '#242b35',
                      border: '1px solid #334155',
                      color: '#cbd5e1',
                      borderRadius: '7px',
                      padding: '8px 14px',
                      fontSize: '12.5px',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    Fechar
                  </button>
                  <button
                    type="button"
                    onClick={resetarFormulario}
                    style={{
                      background: '#0f172a',
                      border: '1px solid #334155',
                      color: '#94a3b8',
                      borderRadius: '7px',
                      padding: '8px 12px',
                      fontSize: '12.5px',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    Limpar
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={gerando}
                  style={{
                    background: 'linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%)',
                    color: '#ffffff',
                    border: '1px solid #38bdf8',
                    padding: '9px 18px',
                    borderRadius: '8px',
                    fontSize: '13px',
                    fontWeight: 800,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '7px',
                    boxShadow: '0 4px 14px rgba(14, 165, 233, 0.35)',
                  }}
                >
                  <span>🖨️</span>
                  <span>{gerando ? 'Gerando PDF...' : 'Gerar & Imprimir Requisição'}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>

      <ModalVisualizadorDocumento
        isOpen={docPreview.isOpen}
        onClose={() => setDocPreview((prev) => ({ ...prev, isOpen: false }))}
        titulo={docPreview.titulo}
        subtitulo={docPreview.subtitulo}
        blob={docPreview.blob}
        nomeArquivo={docPreview.nomeArquivo}
      />
    </ModalPortal>
  );
}
