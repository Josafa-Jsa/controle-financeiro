// src/pages/Combustivel/ModalAcaoTanque.jsx
import React, { useState, useEffect, useMemo } from 'react';
import ModalPortal from '../../components/Visual Geral do Sistema/ModalPortal.jsx';
import {
  registrarEntradaTanque,
  registrarBaixaTanque,
} from '../../services/combustivelHerbicidasService';
import { getUser } from '../../auth/auth';
import { formatarPlaca } from '../../services/abastecimentoService';
import { toast } from 'react-toastify';
import '../../components/Visual Geral do Sistema/modal.css';

export default function ModalAcaoTanque({ isOpen, onClose, tanque, onSucesso, filial }) {
  const [modo, setModo] = useState('baixa'); // 'baixa' (saída) ou 'entrada' (abastecimento do reservatório)

  // Campos Comuns
  const [data, setData] = useState('');
  const [hora, setHora] = useState('');
  const [litros, setLitros] = useState('');
  const [responsavel, setResponsavel] = useState('');
  const [observacao, setObservacao] = useState('');

  // Campos de Entrada
  const [fornecedor, setFornecedor] = useState('');
  const [notaFiscal, setNotaFiscal] = useState('');
  const [valorLitro, setValorLitro] = useState('');

  // Campos de Baixa / Saída
  const [motivo, setMotivo] = useState('Abastecimento de Veículo / Frota');
  const [placa, setPlaca] = useState('');
  const [km, setKm] = useState('');
  const [motorista, setMotorista] = useState('');
  const [destino, setDestino] = useState('');

  const [processando, setProcessando] = useState(false);

  useEffect(() => {
    if (isOpen && tanque) {
      const agora = new Date();
      const pad = (n) => String(n).padStart(2, '0');
      setData(`${agora.getFullYear()}-${pad(agora.getMonth() + 1)}-${pad(agora.getDate())}`);
      setHora(`${pad(agora.getHours())}:${pad(agora.getMinutes())}`);

      const u = getUser() || {};
      setResponsavel(u.name || u.nome || u.login || 'Operador');

      setLitros('');
      setObservacao('');
      setFornecedor('');
      setNotaFiscal('');
      setValorLitro('');
      setPlaca('');
      setKm('');
      setMotorista('');
      setDestino('');
      setProcessando(false);

      if (tanque.tipo === 'herbicida') {
        setMotivo('Aplicação em Lavoura / Talhão');
      } else {
        setMotivo('Abastecimento de Veículo / Frota');
      }
    }
  }, [isOpen, tanque]);

  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === 'Escape' && isOpen) onClose?.();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  if (!isOpen || !tanque) return null;

  const cap = Number(tanque.capacidade) || 1;
  const saldoAtual = Number(tanque.saldoAtual) || 0;
  const litrosNum = Number(litros) || 0;

  // Cálculos dinâmicos da simulação
  let novoSaldoPrevisto = saldoAtual;
  if (modo === 'entrada') {
    novoSaldoPrevisto = Math.min(cap, saldoAtual + litrosNum);
  } else {
    novoSaldoPrevisto = Math.max(0, saldoAtual - litrosNum);
  }

  const percentualAtual = Math.min(100, Math.max(0, Math.round((saldoAtual / cap) * 100)));
  const percentualPrevisto = Math.min(100, Math.max(0, Math.round((novoSaldoPrevisto / cap) * 100)));

  const handleSubmit = (e) => {
    e.preventDefault();

    if (litrosNum <= 0) {
      toast.warn('⚠️ Informe uma quantidade de litros válida maior que zero.');
      return;
    }

    if (modo === 'baixa') {
      if (litrosNum > saldoAtual) {
        toast.error(`❌ Saldo insuficiente no reservatório. Disponível: ${saldoAtual.toLocaleString('pt-BR')} L`);
        return;
      }
    }

    setProcessando(true);

    try {
      let resultado = null;

      if (modo === 'entrada') {
        const valorLitroNum = Number(valorLitro) || 0;
        const totalCalculado = valorLitroNum > 0 ? (litrosNum * valorLitroNum) : 0;

        resultado = registrarEntradaTanque({
          tanqueId: tanque.id,
          data,
          hora,
          litros: litrosNum,
          fornecedor,
          notaFiscal,
          valorLitro: valorLitroNum,
          valorTotal: totalCalculado,
          responsavel,
          motorista: motorista.trim(),
          observacao,
          filial,
        });

        toast.success(`📥 Entrada de +${litrosNum} L no ${tanque.nome} registrada com sucesso!`);
      } else {
        resultado = registrarBaixaTanque({
          tanqueId: tanque.id,
          litros: litrosNum,
          motivo,
          destino: destino || motivo,
          placa: placa.trim().toUpperCase(),
          km: Number(km) || 0,
          motorista: motorista.trim(),
          responsavel,
          colaborador: responsavel,
          data,
          hora,
          observacao,
          filial,
        });

        toast.success(`📉 Baixa de -${litrosNum} L no ${tanque.nome} realizada com sucesso!`);
      }

      if (onSucesso) {
        onSucesso(resultado);
      }
      onClose();
    } catch (err) {
      console.error('Erro na movimentação do tanque:', err);
      toast.error(err.message || '❌ Falha ao processar operação no tanque.');
    } finally {
      setProcessando(false);
    }
  };

  return (
    <ModalPortal>
      <div
        className="modal-overlay"
        onClick={onClose}
        role="dialog"
        aria-modal="true"
        style={{
          zIndex: 999999,
          background: 'rgba(0, 0, 0, 0.85)',
          backdropFilter: 'blur(8px)',
          WebkitBackdropFilter: 'blur(8px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '16px',
        }}
      >
        <div
          className="modal-card"
          onClick={(e) => e.stopPropagation()}
          style={{
            maxWidth: '680px',
            width: '100%',
            background: 'linear-gradient(160deg, #111827 0%, #0b0f19 100%)',
            border: `1.5px solid ${tanque.cor || '#38bdf8'}`,
            borderRadius: '16px',
            boxShadow: `0 20px 50px rgba(0, 0, 0, 0.85), 0 0 35px ${tanque.cor}25`,
            maxHeight: '92vh',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
          }}
        >
          {/* Header do Modal com Identidade do Tanque */}
          <div
            style={{
              padding: '18px 22px',
              borderBottom: '1px solid #1e293b',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              background: 'rgba(15, 23, 42, 0.6)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
              <div
                style={{
                  width: '46px',
                  height: '46px',
                  borderRadius: '12px',
                  background: `${tanque.cor}22`,
                  border: `1px solid ${tanque.cor}55`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '24px',
                }}
              >
                {tanque.icone || '⛽'}
              </div>
              <div>
                <h2 style={{ margin: 0, fontSize: '1.25rem', color: '#f8fafc', fontWeight: 800 }}>
                  {tanque.nome}
                </h2>
                <div style={{ display: 'flex', gap: '12px', alignItems: 'center', marginTop: '3px' }}>
                  <span style={{ fontSize: '12px', color: '#94a3b8' }}>
                    Tipo: <strong style={{ color: tanque.cor }}>{tanque.subtipo || tanque.tipo}</strong>
                  </span>
                  <span style={{ color: '#475569' }}>•</span>
                  <span style={{ fontSize: '12px', color: '#94a3b8' }}>
                    Saldo Atual: <strong style={{ color: '#f8fafc' }}>{saldoAtual.toLocaleString('pt-BR')} L</strong> / {cap.toLocaleString('pt-BR')} L ({percentualAtual}%)
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              style={{
                background: 'rgba(255, 255, 255, 0.06)',
                border: '1px solid rgba(255, 255, 255, 0.12)',
                color: '#94a3b8',
                width: '32px',
                height: '32px',
                borderRadius: '8px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '16px',
                fontWeight: 700,
                transition: 'all 0.2s ease',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.color = '#f87171';
                e.currentTarget.style.borderColor = '#f87171';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.color = '#94a3b8';
                e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.12)';
              }}
            >
              ✕
            </button>
          </div>

          {/* Seletor de Operação: Entrada (+) vs Baixa / Saída (-) */}
          <div style={{ padding: '16px 22px 0 22px' }}>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '12px',
                background: '#090e17',
                padding: '6px',
                borderRadius: '12px',
                border: '1px solid #1e293b',
              }}
            >
              <button
                type="button"
                onClick={() => setModo('baixa')}
                style={{
                  padding: '12px 14px',
                  borderRadius: '8px',
                  border: modo === 'baixa' ? '1px solid #ef4444' : '1px solid transparent',
                  background: modo === 'baixa' ? 'linear-gradient(135deg, #b91c1c 0%, #991b1b 100%)' : 'transparent',
                  color: modo === 'baixa' ? '#ffffff' : '#94a3b8',
                  fontWeight: 800,
                  fontSize: '13.5px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  boxShadow: modo === 'baixa' ? '0 4px 14px rgba(220, 38, 38, 0.4)' : 'none',
                  transition: 'all 0.2s ease',
                }}
              >
                <span>🔻</span> DAR BAIXA / SAÍDA (-)
              </button>

              <button
                type="button"
                onClick={() => setModo('entrada')}
                style={{
                  padding: '12px 14px',
                  borderRadius: '8px',
                  border: modo === 'entrada' ? '1px solid #10b981' : '1px solid transparent',
                  background: modo === 'entrada' ? 'linear-gradient(135deg, #059669 0%, #047857 100%)' : 'transparent',
                  color: modo === 'entrada' ? '#ffffff' : '#94a3b8',
                  fontWeight: 800,
                  fontSize: '13.5px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  boxShadow: modo === 'entrada' ? '0 4px 14px rgba(16, 185, 129, 0.4)' : 'none',
                  transition: 'all 0.2s ease',
                }}
              >
                <span>📥</span> DAR ENTRADA / CARGA (+)
              </button>
            </div>
          </div>

          {/* Banner de Simulação em Tempo Real do Saldo da Pilha */}
          <div style={{ padding: '12px 22px 0 22px' }}>
            <div
              style={{
                background: modo === 'entrada' ? 'rgba(16, 185, 129, 0.08)' : 'rgba(239, 68, 68, 0.08)',
                border: `1px solid ${modo === 'entrada' ? 'rgba(16, 185, 129, 0.3)' : 'rgba(239, 68, 68, 0.3)'}`,
                borderRadius: '10px',
                padding: '12px 16px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '12px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span style={{ fontSize: '20px' }}>{modo === 'entrada' ? '📈' : '📉'}</span>
                <div>
                  <div style={{ fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.5px', color: '#94a3b8', fontWeight: 700 }}>
                    {modo === 'entrada' ? 'Simulação de Reabastecimento' : 'Simulação de Desconto no Tanque'}
                  </div>
                  <div style={{ fontSize: '14px', fontWeight: 700, color: '#f8fafc', marginTop: '2px' }}>
                    {saldoAtual.toLocaleString('pt-BR')} L{' '}
                    <span style={{ color: modo === 'entrada' ? '#34d399' : '#f87171' }}>
                      {modo === 'entrada' ? '+' : '-'} {litrosNum.toLocaleString('pt-BR')} L
                    </span>{' '}
                    ={' '}
                    <span style={{ color: tanque.cor || '#38bdf8', fontSize: '15px' }}>
                      {novoSaldoPrevisto.toLocaleString('pt-BR')} L
                    </span>
                  </div>
                </div>
              </div>

              {/* Barra de Progresso Prevista */}
              <div style={{ minWidth: '150px', flex: 1, maxWidth: '240px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: '#94a3b8', marginBottom: '4px' }}>
                  <span>Nível Final:</span>
                  <strong style={{ color: modo === 'entrada' ? '#34d399' : '#f87171' }}>
                    {percentualPrevisto}%
                  </strong>
                </div>
                <div style={{ width: '100%', height: '8px', background: '#1e293b', borderRadius: '999px', overflow: 'hidden' }}>
                  <div
                    style={{
                      height: '100%',
                      width: `${percentualPrevisto}%`,
                      background: modo === 'entrada' ? '#10b981' : (percentualPrevisto <= 15 ? '#ef4444' : tanque.cor || '#38bdf8'),
                      transition: 'width 0.3s ease',
                      borderRadius: '999px',
                    }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Formulário com Scroll se necessário */}
          <form
            onSubmit={handleSubmit}
            style={{
              padding: '16px 22px 20px 22px',
              overflowY: 'auto',
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              gap: '14px',
            }}
          >
            {/* Linha 1: Quantidade em Litros (Destaque Principal) */}
            <div>
              <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 800, color: modo === 'entrada' ? '#34d399' : '#f87171', marginBottom: '6px' }}>
                {modo === 'entrada' ? '➕ Quantidade a Adicionar no Tanque (Litros): *' : '➖ Quantidade a Retirar do Tanque (Litros): *'}
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  type="number"
                  step="0.01"
                  min="0.1"
                  max={modo === 'baixa' ? saldoAtual : (cap - saldoAtual > 0 ? cap - saldoAtual : cap)}
                  value={litros}
                  onChange={(e) => setLitros(e.target.value)}
                  placeholder="Ex: 150.00"
                  required
                  autoFocus
                  style={{
                    width: '100%',
                    padding: '12px 14px',
                    paddingRight: '45px',
                    borderRadius: '8px',
                    border: `1.5px solid ${modo === 'entrada' ? '#059669' : '#dc2626'}`,
                    background: '#0f172a',
                    color: '#ffffff',
                    fontSize: '18px',
                    fontWeight: 800,
                    boxSizing: 'border-box',
                    outline: 'none',
                  }}
                />
                <span style={{ position: 'absolute', right: '14px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8', fontWeight: 800, fontSize: '14px' }}>
                  L
                </span>
              </div>
              {modo === 'baixa' && litrosNum > saldoAtual && (
                <span style={{ fontSize: '11.5px', color: '#f87171', fontWeight: 700, marginTop: '4px', display: 'block' }}>
                  ⚠️ Atenção: A quantidade informada excede o saldo disponível de {saldoAtual.toLocaleString('pt-BR')} L!
                </span>
              )}
            </div>

            {/* SE MODO BAIXA / SAÍDA */}
            {modo === 'baixa' && (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                      📋 Motivo / Finalidade da Baixa: *
                    </label>
                    <select
                      value={motivo}
                      onChange={(e) => setMotivo(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '10px 12px',
                        borderRadius: '8px',
                        border: '1px solid #334155',
                        background: '#1e293b',
                        color: '#f8fafc',
                        fontSize: '13px',
                        outline: 'none',
                        boxSizing: 'border-box',
                      }}
                    >
                      <option value="Abastecimento de Veículo / Frota">🚚 Abastecimento de Veículo / Frota</option>
                      <option value="Maquinários e Geradores de Energia">⚡ Maquinários e Geradores de Emergência</option>
                      <option value="Aplicação em Lavoura / Talhão">🌿 Aplicação em Lavoura / Talhão (Herbicida)</option>
                      <option value="Transferência entre Reservatórios">🔄 Transferência entre Reservatórios</option>
                      <option value="Manutenção e Limpeza Técnica">🔧 Manutenção e Limpeza Técnica</option>
                      <option value="Ajuste / Regularização de Inventário">⚖️ Ajuste / Regularização de Inventário</option>
                      <option value="Outros Fins / Uso Interno">📌 Outros Fins / Uso Interno</option>
                    </select>
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                      🚚 Placa do Veículo / Identificação:
                    </label>
                    <input
                      type="text"
                      maxLength={8}
                      value={placa}
                      onChange={(e) => setPlaca(formatarPlaca(e.target.value))}
                      placeholder="Ex: ABC-1234 ou Trator 01"
                      style={{
                        width: '100%',
                        padding: '10px 12px',
                        borderRadius: '8px',
                        border: '1px solid #334155',
                        background: '#0f172a',
                        color: '#f8fafc',
                        fontSize: '13px',
                        textTransform: 'uppercase',
                        outline: 'none',
                        boxSizing: 'border-box',
                      }}
                    />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                      ⏱️ Odômetro / KM Atual:
                    </label>
                    <input
                      type="number"
                      value={km}
                      onChange={(e) => setKm(e.target.value)}
                      placeholder="Ex: 145000"
                      style={{
                        width: '100%',
                        padding: '10px 12px',
                        borderRadius: '8px',
                        border: '1px solid #334155',
                        background: '#0f172a',
                        color: '#f8fafc',
                        fontSize: '13px',
                        outline: 'none',
                        boxSizing: 'border-box',
                      }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                      👤 Motorista / Operador:
                    </label>
                    <input
                      type="text"
                      value={motorista}
                      onChange={(e) => setMotorista(e.target.value)}
                      placeholder="Nome de quem recebeu o combustível"
                      style={{
                        width: '100%',
                        padding: '10px 12px',
                        borderRadius: '8px',
                        border: '1px solid #334155',
                        background: '#0f172a',
                        color: '#f8fafc',
                        fontSize: '13px',
                        outline: 'none',
                        boxSizing: 'border-box',
                      }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                      📍 Destino / Setor / Talhão:
                    </label>
                    <input
                      type="text"
                      value={destino}
                      onChange={(e) => setDestino(e.target.value)}
                      placeholder="Ex: Rota Centro ou Talhão 04"
                      style={{
                        width: '100%',
                        padding: '10px 12px',
                        borderRadius: '8px',
                        border: '1px solid #334155',
                        background: '#0f172a',
                        color: '#f8fafc',
                        fontSize: '13px',
                        outline: 'none',
                        boxSizing: 'border-box',
                      }}
                    />
                  </div>
                </div>
              </>
            )}

            {/* SE MODO ENTRADA / CARGA */}
            {modo === 'entrada' && (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                      🏢 Fornecedor / Distribuidora:
                    </label>
                    <input
                      type="text"
                      value={fornecedor}
                      onChange={(e) => setFornecedor(e.target.value)}
                      placeholder="Ex: Vibra Energia, Ipiranga, Raízen..."
                      style={{
                        width: '100%',
                        padding: '10px 12px',
                        borderRadius: '8px',
                        border: '1px solid #334155',
                        background: '#0f172a',
                        color: '#f8fafc',
                        fontSize: '13px',
                        outline: 'none',
                        boxSizing: 'border-box',
                      }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                      📄 Número da Nota Fiscal (NF):
                    </label>
                    <input
                      type="text"
                      value={notaFiscal}
                      onChange={(e) => setNotaFiscal(e.target.value)}
                      placeholder="Ex: NF-e 004829"
                      style={{
                        width: '100%',
                        padding: '10px 12px',
                        borderRadius: '8px',
                        border: '1px solid #334155',
                        background: '#0f172a',
                        color: '#f8fafc',
                        fontSize: '13px',
                        outline: 'none',
                        boxSizing: 'border-box',
                      }}
                    />
                  </div>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                    👤 Motorista / Condutor da Distribuidora (para assinatura no comprovante):
                  </label>
                  <input
                    type="text"
                    value={motorista}
                    onChange={(e) => setMotorista(e.target.value)}
                    placeholder="Nome do motorista que entregou o combustível"
                    style={{
                      width: '100%',
                      padding: '10px 12px',
                      borderRadius: '8px',
                      border: '1px solid #334155',
                      background: '#0f172a',
                      color: '#f8fafc',
                      fontSize: '13px',
                      outline: 'none',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                      💵 Valor Unitário por Litro (R$):
                    </label>
                    <input
                      type="number"
                      step="0.001"
                      value={valorLitro}
                      onChange={(e) => setValorLitro(e.target.value)}
                      placeholder="Ex: 5.89"
                      style={{
                        width: '100%',
                        padding: '10px 12px',
                        borderRadius: '8px',
                        border: '1px solid #334155',
                        background: '#0f172a',
                        color: '#f8fafc',
                        fontSize: '13px',
                        outline: 'none',
                        boxSizing: 'border-box',
                      }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                      💰 Valor Total Estimado (R$):
                    </label>
                    <div
                      style={{
                        padding: '10px 12px',
                        borderRadius: '8px',
                        border: '1px solid #1e293b',
                        background: '#1e293b',
                        color: '#34d399',
                        fontSize: '14px',
                        fontWeight: 800,
                        boxSizing: 'border-box',
                      }}
                    >
                      {Number(valorLitro) > 0 && litrosNum > 0
                        ? `R$ ${(litrosNum * Number(valorLitro)).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                        : 'R$ 0,00'}
                    </div>
                  </div>
                </div>
              </>
            )}

            {/* Linha de Data, Hora e Responsável */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '12px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                  📅 Data da Operação: *
                </label>
                <input
                  type="date"
                  value={data}
                  onChange={(e) => setData(e.target.value)}
                  required
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: '8px',
                    border: '1px solid #334155',
                    background: '#0f172a',
                    color: '#f8fafc',
                    fontSize: '13px',
                    outline: 'none',
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                  ⏰ Hora: *
                </label>
                <input
                  type="time"
                  value={hora}
                  onChange={(e) => setHora(e.target.value)}
                  required
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: '8px',
                    border: '1px solid #334155',
                    background: '#0f172a',
                    color: '#f8fafc',
                    fontSize: '13px',
                    outline: 'none',
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                  👷 Responsável / Operador: *
                </label>
                <input
                  type="text"
                  value={responsavel}
                  onChange={(e) => setResponsavel(e.target.value)}
                  required
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: '8px',
                    border: '1px solid #334155',
                    background: '#0f172a',
                    color: '#f8fafc',
                    fontSize: '13px',
                    outline: 'none',
                    boxSizing: 'border-box',
                  }}
                />
              </div>
            </div>

            {/* Observações */}
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                📝 Observações Complementares:
              </label>
              <textarea
                value={observacao}
                onChange={(e) => setObservacao(e.target.value)}
                rows={2}
                placeholder="Insira detalhes adicionais sobre esta operação..."
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  borderRadius: '8px',
                  border: '1px solid #334155',
                  background: '#0f172a',
                  color: '#f8fafc',
                  fontSize: '13px',
                  resize: 'none',
                  outline: 'none',
                  boxSizing: 'border-box',
                }}
              />
            </div>

            {/* Rodapé com Botões de Submissão */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'flex-end',
                gap: '12px',
                marginTop: '8px',
                paddingTop: '14px',
                borderTop: '1px solid #1e293b',
              }}
            >
              <button
                type="button"
                onClick={onClose}
                disabled={processando}
                style={{
                  background: '#1e293b',
                  color: '#cbd5e1',
                  border: '1px solid #334155',
                  padding: '11px 20px',
                  borderRadius: '8px',
                  fontSize: '13px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  transition: 'background 0.2s ease',
                }}
              >
                Cancelar
              </button>

              <button
                type="submit"
                disabled={processando || (modo === 'baixa' && litrosNum > saldoAtual)}
                style={{
                  background:
                    modo === 'entrada'
                      ? 'linear-gradient(135deg, #10b981 0%, #059669 100%)'
                      : 'linear-gradient(135deg, #dc2626 0%, #b91c1c 100%)',
                  color: '#ffffff',
                  border: `1px solid ${modo === 'entrada' ? '#34d399' : '#f87171'}`,
                  padding: '11px 24px',
                  borderRadius: '8px',
                  fontSize: '13.5px',
                  fontWeight: 800,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  boxShadow:
                    modo === 'entrada'
                      ? '0 4px 15px rgba(16, 185, 129, 0.4)'
                      : '0 4px 15px rgba(220, 38, 38, 0.4)',
                  transition: 'all 0.2s ease',
                  opacity: processando || (modo === 'baixa' && litrosNum > saldoAtual) ? 0.6 : 1,
                }}
              >
                {processando ? (
                  <>⏳ Processando...</>
                ) : modo === 'entrada' ? (
                  <>📥 Confirmar Entrada (+{litrosNum > 0 ? litrosNum : ''} L)</>
                ) : (
                  <>📉 Confirmar Baixa (-{litrosNum > 0 ? litrosNum : ''} L)</>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </ModalPortal>
  );
}
