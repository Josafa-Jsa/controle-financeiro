// src/components/Modais/ModalEquipamentosInternet.jsx
import React, { useState, useEffect, useMemo } from 'react';
import { toast } from 'react-toastify';
import '../../components/Visual Geral do Sistema/modal.css';

const VAZIO_EQUIPAMENTOS = {
  clienteId: '',
  modalidade: 'comodato', // 'comodato' ou 'aquisicao'
  // Configurações de Comodato:
  fidelidadeComodato: 'Sim',
  valorFixoAnual: '300.00',
  parcelasAnual: '6', // até 6x
  // Configurações de Aquisição (Compra):
  parcelasAquisicao: '3', // 1 a 12x
  taxaJurosMensal: '2.5', // % de juros inserida pelo vendedor se parcelas > 3
  // Itens:
  modeloRadio: '',
  valorRadio: '',
  metrosBarra: '',
  valorBarra: '',
  qtdAbracadeira: '',
  valorAbracadeira: '',
  metrosCabo: '',
  valorCabo: '',
  modeloRoteador: '',
  valorRoteador: '',
  outrosEquipamentos: '',
  valorOutros: '',
  observacoes: '',
};

export default function ModalEquipamentosInternet({
  isOpen,
  onClose,
  onSave,
  clientes = [],
  contratoSelecionado = null,
}) {
  const [formData, setFormData] = useState(VAZIO_EQUIPAMENTOS);

  useEffect(() => {
    if (isOpen) {
      if (contratoSelecionado) {
        const eq = contratoSelecionado.equipamentos || {};
        setFormData({
          clienteId: contratoSelecionado.id,
          modalidade: eq.modalidade || 'comodato',
          fidelidadeComodato: eq.fidelidadeComodato || 'Sim',
          valorFixoAnual: String(eq.valorFixoAnual ?? '300.00'),
          parcelasAnual: String(eq.parcelasAnual ?? '6'),
          parcelasAquisicao: String(eq.parcelasAquisicao ?? '3'),
          taxaJurosMensal: String(eq.taxaJurosMensal ?? '2.5'),
          modeloRadio: eq.modeloRadio || '',
          valorRadio: eq.valorRadio ?? '',
          metrosBarra: eq.metrosBarra || '',
          valorBarra: eq.valorBarra ?? '',
          qtdAbracadeira: eq.qtdAbracadeira || '',
          valorAbracadeira: eq.valorAbracadeira ?? '',
          metrosCabo: eq.metrosCabo || '',
          valorCabo: eq.valorCabo ?? '',
          modeloRoteador: eq.modeloRoteador || '',
          valorRoteador: eq.valorRoteador ?? '',
          outrosEquipamentos: eq.outrosEquipamentos || '',
          valorOutros: eq.valorOutros ?? '',
          observacoes: eq.observacoes || '',
        });
      } else if (clientes.length > 0) {
        const primeiro = clientes[0];
        const eq = primeiro.equipamentos || {};
        setFormData({
          clienteId: primeiro.id,
          modalidade: eq.modalidade || 'comodato',
          fidelidadeComodato: eq.fidelidadeComodato || 'Sim',
          valorFixoAnual: String(eq.valorFixoAnual ?? '300.00'),
          parcelasAnual: String(eq.parcelasAnual ?? '6'),
          parcelasAquisicao: String(eq.parcelasAquisicao ?? '3'),
          taxaJurosMensal: String(eq.taxaJurosMensal ?? '2.5'),
          modeloRadio: eq.modeloRadio || '',
          valorRadio: eq.valorRadio ?? '',
          metrosBarra: eq.metrosBarra || '',
          valorBarra: eq.valorBarra ?? '',
          qtdAbracadeira: eq.qtdAbracadeira || '',
          valorAbracadeira: eq.valorAbracadeira ?? '',
          metrosCabo: eq.metrosCabo || '',
          valorCabo: eq.valorCabo ?? '',
          modeloRoteador: eq.modeloRoteador || '',
          valorRoteador: eq.valorRoteador ?? '',
          outrosEquipamentos: eq.outrosEquipamentos || '',
          valorOutros: eq.valorOutros ?? '',
          observacoes: eq.observacoes || '',
        });
      } else {
        setFormData(VAZIO_EQUIPAMENTOS);
      }
    }
  }, [isOpen, contratoSelecionado, clientes]);

  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === 'Escape' && isOpen) onClose?.();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleClienteChange = (e) => {
    const id = Number(e.target.value);
    const cli = clientes.find((c) => c.id === id);
    if (cli) {
      const eq = cli.equipamentos || {};
      setFormData({
        clienteId: cli.id,
        modalidade: eq.modalidade || 'comodato',
        fidelidadeComodato: eq.fidelidadeComodato || 'Sim',
        valorFixoAnual: String(eq.valorFixoAnual ?? '300.00'),
        parcelasAnual: String(eq.parcelasAnual ?? '6'),
        parcelasAquisicao: String(eq.parcelasAquisicao ?? '3'),
        taxaJurosMensal: String(eq.taxaJurosMensal ?? '2.5'),
        modeloRadio: eq.modeloRadio || '',
        valorRadio: eq.valorRadio ?? '',
        metrosBarra: eq.metrosBarra || '',
        valorBarra: eq.valorBarra ?? '',
        qtdAbracadeira: eq.qtdAbracadeira || '',
        valorAbracadeira: eq.valorAbracadeira ?? '',
        metrosCabo: eq.metrosCabo || '',
        valorCabo: eq.valorCabo ?? '',
        modeloRoteador: eq.modeloRoteador || '',
        valorRoteador: eq.valorRoteador ?? '',
        outrosEquipamentos: eq.outrosEquipamentos || '',
        valorOutros: eq.valorOutros ?? '',
        observacoes: eq.observacoes || '',
      });
    } else {
      setFormData((prev) => ({ ...prev, clienteId: id }));
    }
  };

  // Cálculo do Total Bruto dos Equipamentos em R$
  const valorTotalEquipamentos = useMemo(() => {
    const num = (v) => {
      if (!v) return 0;
      const parsed = parseFloat(String(v).replace(',', '.'));
      return isNaN(parsed) ? 0 : parsed;
    };

    return (
      num(formData.valorRadio) +
      num(formData.valorBarra) +
      num(formData.valorAbracadeira) +
      num(formData.valorCabo) +
      num(formData.valorRoteador) +
      num(formData.valorOutros)
    );
  }, [
    formData.valorRadio,
    formData.valorBarra,
    formData.valorAbracadeira,
    formData.valorCabo,
    formData.valorRoteador,
    formData.valorOutros,
  ]);

  // Cálculos de Comodato
  const valorFixoAnualNum = useMemo(() => {
    const n = parseFloat(String(formData.valorFixoAnual || '0').replace(',', '.'));
    return isNaN(n) ? 0 : n;
  }, [formData.valorFixoAnual]);

  const parcelasAnualNum = useMemo(() => {
    const p = parseInt(formData.parcelasAnual, 10);
    return isNaN(p) || p <= 0 ? 1 : Math.min(p, 6);
  }, [formData.parcelasAnual]);

  const valorParcelaAnual = useMemo(() => {
    return valorFixoAnualNum > 0 ? valorFixoAnualNum / parcelasAnualNum : 0;
  }, [valorFixoAnualNum, parcelasAnualNum]);

  // Cálculos de Aquisição (Compra)
  const parcelasAquisicaoNum = useMemo(() => {
    const p = parseInt(formData.parcelasAquisicao, 10);
    return isNaN(p) || p <= 0 ? 1 : p;
  }, [formData.parcelasAquisicao]);

  const taxaJurosNum = useMemo(() => {
    const j = parseFloat(String(formData.taxaJurosMensal || '0').replace(',', '.'));
    return isNaN(j) ? 0 : j;
  }, [formData.taxaJurosMensal]);

  const calculoAquisicao = useMemo(() => {
    if (parcelasAquisicaoNum <= 3) {
      // Até 3x no valor à vista (Sem Juros)
      return {
        temJuros: false,
        taxaJuros: 0,
        totalJuros: 0,
        valorTotalFinal: valorTotalEquipamentos,
        valorParcela: parcelasAquisicaoNum > 0 ? valorTotalEquipamentos / parcelasAquisicaoNum : 0,
        parcelas: parcelasAquisicaoNum,
      };
    } else {
      // Mais de 3x: com juros conforme porcentagem inserida pelo vendedor
      const totalJuros = valorTotalEquipamentos * (taxaJurosNum / 100) * parcelasAquisicaoNum;
      const valorTotalFinal = valorTotalEquipamentos + totalJuros;
      return {
        temJuros: true,
        taxaJuros: taxaJurosNum,
        totalJuros,
        valorTotalFinal,
        valorParcela: parcelasAquisicaoNum > 0 ? valorTotalFinal / parcelasAquisicaoNum : 0,
        parcelas: parcelasAquisicaoNum,
      };
    }
  }, [valorTotalEquipamentos, parcelasAquisicaoNum, taxaJurosNum]);

  const clienteAtual = useMemo(() => {
    return clientes.find((c) => c.id === Number(formData.clienteId));
  }, [clientes, formData.clienteId]);

  const handleSubmit = (e) => {
    e.preventDefault();

    if (!formData.clienteId) {
      toast.warn('Por favor, selecione o cliente para vincular os equipamentos.');
      return;
    }

    const payload = {
      clienteId: Number(formData.clienteId),
      equipamentos: {
        modalidade: formData.modalidade, // 'comodato' ou 'aquisicao'
        // Comodato
        fidelidadeComodato: formData.fidelidadeComodato,
        valorFixoAnual: valorFixoAnualNum,
        parcelasAnual: parcelasAnualNum,
        valorParcelaAnual,
        // Aquisição
        parcelasAquisicao: parcelasAquisicaoNum,
        taxaJurosMensal: taxaJurosNum,
        temJuros: calculoAquisicao.temJuros,
        totalJuros: calculoAquisicao.totalJuros,
        valorTotalFinal: formData.modalidade === 'aquisicao' ? calculoAquisicao.valorTotalFinal : valorTotalEquipamentos,
        valorParcelaAquisicao: calculoAquisicao.valorParcela,
        // Itens
        modeloRadio: formData.modeloRadio.trim(),
        valorRadio: formData.valorRadio ? parseFloat(String(formData.valorRadio).replace(',', '.')) : 0,
        metrosBarra: formData.metrosBarra ? parseFloat(String(formData.metrosBarra).replace(',', '.')) : 0,
        valorBarra: formData.valorBarra ? parseFloat(String(formData.valorBarra).replace(',', '.')) : 0,
        qtdAbracadeira: formData.qtdAbracadeira ? parseInt(formData.qtdAbracadeira, 10) : 0,
        valorAbracadeira: formData.valorAbracadeira ? parseFloat(String(formData.valorAbracadeira).replace(',', '.')) : 0,
        metrosCabo: formData.metrosCabo ? parseFloat(String(formData.metrosCabo).replace(',', '.')) : 0,
        valorCabo: formData.valorCabo ? parseFloat(String(formData.valorCabo).replace(',', '.')) : 0,
        modeloRoteador: formData.modeloRoteador.trim(),
        valorRoteador: formData.valorRoteador ? parseFloat(String(formData.valorRoteador).replace(',', '.')) : 0,
        outrosEquipamentos: formData.outrosEquipamentos.trim(),
        valorOutros: formData.valorOutros ? parseFloat(String(formData.valorOutros).replace(',', '.')) : 0,
        valorTotalEquipamentos,
        observacoes: formData.observacoes.trim(),
        dataInstalacao: new Date().toISOString(),
      },
    };

    onSave?.(payload);
    const msgModalidade = formData.modalidade === 'comodato'
      ? ` (Comodato - Anual ${parcelasAnualNum}x de ${formatBRL(valorParcelaAnual)})`
      : ` (Aquisição - ${parcelasAquisicaoNum}x de ${formatBRL(calculoAquisicao.valorParcela)})`;
    toast.success(`📡 Equipamentos salvos para "${clienteAtual?.nome || 'Cliente'}"${msgModalidade}!`);
    onClose?.();
  };

  if (!isOpen) return null;

  const formatBRL = (val) => {
    const n = parseFloat(String(val || 0).replace(',', '.'));
    return isNaN(n) ? 'R$ 0,00' : n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  };

  return (
    <div
      className="modal-overlay"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      style={{
        zIndex: 99999,
        alignItems: 'flex-start',
        paddingTop: '14px',
        paddingBottom: '14px',
        overflow: 'hidden',
      }}
    >
      <div
        className="modal-box"
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: '1060px',
          width: '96%',
          backgroundColor: '#0c1322',
          border: '1px solid #1e293b',
          borderRadius: '14px',
          padding: '14px 18px',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.95)',
          color: '#f8fafc',
          maxHeight: 'calc(100vh - 28px)',
          overflow: 'visible',
          display: 'flex',
          flexDirection: 'column',
          boxSizing: 'border-box',
          scrollbarWidth: 'none',
        }}
      >
        {/* Cabeçalho Compacto */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '10px',
            borderBottom: '1px solid #1e293b',
            paddingBottom: '6px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div
              style={{
                width: '34px',
                height: '34px',
                borderRadius: '8px',
                background: 'rgba(168, 85, 247, 0.2)',
                color: '#c084fc',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '17px',
              }}
            >
              📡
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.05rem', color: '#f8fafc', fontWeight: 800 }}>
                Inserir Equipamentos de Instalação & Infraestrutura
              </h2>
              <span style={{ fontSize: '11px', color: '#94a3b8' }}>
                Opção de Comodato (Anual em até 6x) ou Aquisição (3x à vista ou até 12x com juros)
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            style={{
              background: '#1e293b',
              border: 'none',
              color: '#94a3b8',
              fontSize: '16px',
              cursor: 'pointer',
              padding: '2px 8px',
              borderRadius: '6px',
            }}
          >
            ✕
          </button>
        </div>

        {/* Layout 2 Colunas: Esquerda (Cliente + Modalidade + Itens) + Direita (Terminal de Apuração) */}
        <form onSubmit={handleSubmit} style={{ display: 'grid', gridTemplateColumns: '1.25fr 1fr', gap: '12px', alignItems: 'start' }}>
          {/* COLUNA DA ESQUERDA: CLIENTE, MODALIDADE (COMODATO/AQUISIÇÃO) E ITENS */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {/* Seletor de Cliente */}
            <div
              style={{
                background: '#111827',
                border: '1px solid #1e293b',
                borderRadius: '8px',
                padding: '7px 10px',
              }}
            >
              <label style={{ fontSize: '11px', color: '#38bdf8', fontWeight: 700, display: 'block', marginBottom: '2px' }}>
                👤 Cliente / Contrato: *
              </label>
              <select
                value={formData.clienteId}
                onChange={handleClienteChange}
                required
                className="internet-select"
                style={{ height: '32px', fontSize: '12px' }}
              >
                <option value="">-- Selecione o Cliente --</option>
                {clientes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nome} - CPF: {c.cpf || 'Sem CPF'} ({c.velocidade || 0}M)
                  </option>
                ))}
              </select>
            </div>

            {/* SELETOR DE MODALIDADE: COMODATO vs AQUISIÇÃO (COMPRA) */}
            <div
              style={{
                background: '#111827',
                border: '1px solid #1e293b',
                borderRadius: '8px',
                padding: '8px 10px',
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
              }}
            >
              <label style={{ fontSize: '11px', color: '#c084fc', fontWeight: 800, display: 'block', textTransform: 'uppercase', letterSpacing: '0.3px' }}>
                🏷️ Modalidade dos Equipamentos: *
              </label>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
                <button
                  type="button"
                  onClick={() => setFormData((prev) => ({ ...prev, modalidade: 'comodato' }))}
                  style={{
                    background: formData.modalidade === 'comodato' ? 'rgba(56, 189, 248, 0.2)' : '#0f172a',
                    border: `1.5px solid ${formData.modalidade === 'comodato' ? '#38bdf8' : '#1e293b'}`,
                    color: formData.modalidade === 'comodato' ? '#38bdf8' : '#94a3b8',
                    padding: '6px 8px',
                    borderRadius: '6px',
                    fontSize: '11.5px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '4px',
                    transition: 'all 0.15s ease',
                  }}
                >
                  <span>📻</span> Comodato (Locação)
                </button>

                <button
                  type="button"
                  onClick={() => setFormData((prev) => ({ ...prev, modalidade: 'aquisicao' }))}
                  style={{
                    background: formData.modalidade === 'aquisicao' ? 'rgba(16, 185, 129, 0.2)' : '#0f172a',
                    border: `1.5px solid ${formData.modalidade === 'aquisicao' ? '#34d399' : '#1e293b'}`,
                    color: formData.modalidade === 'aquisicao' ? '#34d399' : '#94a3b8',
                    padding: '6px 8px',
                    borderRadius: '6px',
                    fontSize: '11.5px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '4px',
                    transition: 'all 0.15s ease',
                  }}
                >
                  <span>🛍️</span> Aquisição (Compra)
                </button>
              </div>

              {/* REGRAS ESPECÍFICAS DE COMODATO: VALOR FIXO ANUAL PÓS-FIDELIDADE DIVIDIDO EM ATÉ 6X */}
              {formData.modalidade === 'comodato' ? (
                <div
                  style={{
                    background: 'rgba(56, 189, 248, 0.08)',
                    border: '1px solid rgba(56, 189, 248, 0.25)',
                    borderRadius: '6px',
                    padding: '8px 10px',
                    marginTop: '2px',
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr 1fr',
                    gap: '8px',
                    alignItems: 'center',
                  }}
                >
                  <div>
                    <label style={{ fontSize: '10px', color: '#94a3b8', fontWeight: 600, display: 'block', marginBottom: '2px' }}>
                      ⭐ Fidelidade:
                    </label>
                    <select
                      name="fidelidadeComodato"
                      value={formData.fidelidadeComodato}
                      onChange={handleChange}
                      className="internet-select"
                      style={{ height: '30px', fontSize: '11px' }}
                    >
                      <option value="Sim">Sim (12 Meses)</option>
                      <option value="Não">Sem Fidelidade</option>
                    </select>
                  </div>

                  <div>
                    <label style={{ fontSize: '10px', color: '#38bdf8', fontWeight: 700, display: 'block', marginBottom: '2px' }}>
                      💵 Fixo Anual Pós-Fid (R$):
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      name="valorFixoAnual"
                      value={formData.valorFixoAnual}
                      onChange={handleChange}
                      placeholder="300.00"
                      className="internet-input"
                      style={{ height: '30px', fontSize: '11.5px' }}
                    />
                  </div>

                  <div>
                    <label style={{ fontSize: '10px', color: '#34d399', fontWeight: 700, display: 'block', marginBottom: '2px' }}>
                      📅 Dividir Anual em:
                    </label>
                    <select
                      name="parcelasAnual"
                      value={formData.parcelasAnual}
                      onChange={handleChange}
                      className="internet-select"
                      style={{ height: '30px', fontSize: '11px', fontWeight: 700, color: '#34d399' }}
                    >
                      <option value="1">1x de {formatBRL(valorFixoAnualNum)}</option>
                      <option value="2">2x de {formatBRL(valorFixoAnualNum / 2)}</option>
                      <option value="3">3x de {formatBRL(valorFixoAnualNum / 3)}</option>
                      <option value="4">4x de {formatBRL(valorFixoAnualNum / 4)}</option>
                      <option value="5">5x de {formatBRL(valorFixoAnualNum / 5)}</option>
                      <option value="6">6x de {formatBRL(valorFixoAnualNum / 6)}</option>
                    </select>
                  </div>
                </div>
              ) : (
                /* REGRAS DE AQUISIÇÃO: 3X SEM JUROS OU MAIS VEZES COM JUROS DEFINIDOS PELO VENDEDOR */
                <div
                  style={{
                    background: 'rgba(16, 185, 129, 0.08)',
                    border: '1px solid rgba(16, 185, 129, 0.25)',
                    borderRadius: '6px',
                    padding: '8px 10px',
                    marginTop: '2px',
                    display: 'grid',
                    gridTemplateColumns: parcelasAquisicaoNum > 3 ? '1.4fr 1fr' : '1fr',
                    gap: '8px',
                    alignItems: 'center',
                  }}
                >
                  <div>
                    <label style={{ fontSize: '10px', color: '#34d399', fontWeight: 700, display: 'block', marginBottom: '2px' }}>
                      💳 Parcelamento da Compra:
                    </label>
                    <select
                      name="parcelasAquisicao"
                      value={formData.parcelasAquisicao}
                      onChange={handleChange}
                      className="internet-select"
                      style={{ height: '30px', fontSize: '11px', fontWeight: 700 }}
                    >
                      <option value="1">1x à vista ({formatBRL(valorTotalEquipamentos)})</option>
                      <option value="2">2x sem juros (2x de {formatBRL(valorTotalEquipamentos / 2)})</option>
                      <option value="3">3x sem juros (3x de {formatBRL(valorTotalEquipamentos / 3)})</option>
                      <option value="4">4x com juros</option>
                      <option value="5">5x com juros</option>
                      <option value="6">6x com juros</option>
                      <option value="7">7x com juros</option>
                      <option value="8">8x com juros</option>
                      <option value="9">9x com juros</option>
                      <option value="10">10x com juros</option>
                      <option value="11">11x com juros</option>
                      <option value="12">12x com juros</option>
                    </select>
                  </div>

                  {parcelasAquisicaoNum > 3 && (
                    <div>
                      <label style={{ fontSize: '10px', color: '#fbbf24', fontWeight: 700, display: 'block', marginBottom: '2px' }}>
                        📈 Juros Vendedor (% a.m.):
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        name="taxaJurosMensal"
                        value={formData.taxaJurosMensal}
                        onChange={handleChange}
                        placeholder="2.5"
                        className="internet-input"
                        style={{ height: '30px', fontSize: '11.5px', borderColor: 'rgba(245, 158, 11, 0.5)' }}
                      />
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Grade de Itens e Valores */}
            <div
              style={{
                background: '#111827',
                border: '1px solid #1e293b',
                borderRadius: '8px',
                padding: '8px 10px',
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '10.5px', fontWeight: 800, color: '#c084fc', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                  🛠️ Itens & Valores Unitários (R$)
                </span>
                <span style={{ fontSize: '11px', color: '#38bdf8', fontWeight: 700 }}>
                  Subtotal: {formatBRL(valorTotalEquipamentos)}
                </span>
              </div>

              {/* 1. Rádio / Antena */}
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '6px', alignItems: 'center' }}>
                <div>
                  <label style={{ fontSize: '10px', color: '#cbd5e1', fontWeight: 600, display: 'block', marginBottom: '1px' }}>
                    📻 Modelo do Rádio / Antena:
                  </label>
                  <input
                    type="text"
                    name="modeloRadio"
                    value={formData.modeloRadio}
                    onChange={handleChange}
                    placeholder="Ubiquiti LiteBeam 5AC / Mikrotik"
                    className="internet-input"
                    style={{ height: '28px', fontSize: '11.5px' }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '10px', color: '#34d399', fontWeight: 700, display: 'block', marginBottom: '1px' }}>
                    💵 Valor (R$):
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    name="valorRadio"
                    value={formData.valorRadio}
                    onChange={handleChange}
                    placeholder="380.00"
                    className="internet-input"
                    style={{ height: '28px', fontSize: '11.5px', borderColor: 'rgba(52, 211, 153, 0.4)' }}
                  />
                </div>
              </div>

              {/* 2. Barra de Fixação */}
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '6px', alignItems: 'center' }}>
                <div>
                  <label style={{ fontSize: '10px', color: '#cbd5e1', fontWeight: 600, display: 'block', marginBottom: '1px' }}>
                    📏 Metros de Barra de Fixação:
                  </label>
                  <input
                    type="text"
                    name="metrosBarra"
                    value={formData.metrosBarra}
                    onChange={handleChange}
                    placeholder="3 metros / 2 canos galvanizados"
                    className="internet-input"
                    style={{ height: '28px', fontSize: '11.5px' }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '10px', color: '#34d399', fontWeight: 700, display: 'block', marginBottom: '1px' }}>
                    💵 Valor (R$):
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    name="valorBarra"
                    value={formData.valorBarra}
                    onChange={handleChange}
                    placeholder="65.00"
                    className="internet-input"
                    style={{ height: '28px', fontSize: '11.5px', borderColor: 'rgba(52, 211, 153, 0.4)' }}
                  />
                </div>
              </div>

              {/* 3. Abraçadeiras */}
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '6px', alignItems: 'center' }}>
                <div>
                  <label style={{ fontSize: '10px', color: '#cbd5e1', fontWeight: 600, display: 'block', marginBottom: '1px' }}>
                    🔗 Abraçadeiras (Qtd / Tipo):
                  </label>
                  <input
                    type="text"
                    name="qtdAbracadeira"
                    value={formData.qtdAbracadeira}
                    onChange={handleChange}
                    placeholder="4 abraçadeiras tipo U"
                    className="internet-input"
                    style={{ height: '28px', fontSize: '11.5px' }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '10px', color: '#34d399', fontWeight: 700, display: 'block', marginBottom: '1px' }}>
                    💵 Valor (R$):
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    name="valorAbracadeira"
                    value={formData.valorAbracadeira}
                    onChange={handleChange}
                    placeholder="20.00"
                    className="internet-input"
                    style={{ height: '28px', fontSize: '11.5px', borderColor: 'rgba(52, 211, 153, 0.4)' }}
                  />
                </div>
              </div>

              {/* 4. Metros de Cabo de Rede */}
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '6px', alignItems: 'center' }}>
                <div>
                  <label style={{ fontSize: '10px', color: '#cbd5e1', fontWeight: 600, display: 'block', marginBottom: '1px' }}>
                    🔌 Metros de Cabo de Rede (UTP/FTP):
                  </label>
                  <input
                    type="text"
                    name="metrosCabo"
                    value={formData.metrosCabo}
                    onChange={handleChange}
                    placeholder="25 metros Cabo CAT5e"
                    className="internet-input"
                    style={{ height: '28px', fontSize: '11.5px' }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '10px', color: '#34d399', fontWeight: 700, display: 'block', marginBottom: '1px' }}>
                    💵 Valor (R$):
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    name="valorCabo"
                    value={formData.valorCabo}
                    onChange={handleChange}
                    placeholder="75.00"
                    className="internet-input"
                    style={{ height: '28px', fontSize: '11.5px', borderColor: 'rgba(52, 211, 153, 0.4)' }}
                  />
                </div>
              </div>

              {/* 5. Roteador Wi-Fi */}
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '6px', alignItems: 'center' }}>
                <div>
                  <label style={{ fontSize: '10px', color: '#cbd5e1', fontWeight: 600, display: 'block', marginBottom: '1px' }}>
                    📶 Modelo do Roteador Wi-Fi:
                  </label>
                  <input
                    type="text"
                    name="modeloRoteador"
                    value={formData.modeloRoteador}
                    onChange={handleChange}
                    placeholder="TP-Link Archer C6 AC1200"
                    className="internet-input"
                    style={{ height: '28px', fontSize: '11.5px' }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '10px', color: '#34d399', fontWeight: 700, display: 'block', marginBottom: '1px' }}>
                    💵 Valor (R$):
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    name="valorRoteador"
                    value={formData.valorRoteador}
                    onChange={handleChange}
                    placeholder="220.00"
                    className="internet-input"
                    style={{ height: '28px', fontSize: '11.5px', borderColor: 'rgba(52, 211, 153, 0.4)' }}
                  />
                </div>
              </div>

              {/* 6. Outros Acessórios */}
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '6px', alignItems: 'center' }}>
                <div>
                  <label style={{ fontSize: '10px', color: '#cbd5e1', fontWeight: 600, display: 'block', marginBottom: '1px' }}>
                    📦 Outros Materiais / Conectores:
                  </label>
                  <input
                    type="text"
                    name="outrosEquipamentos"
                    value={formData.outrosEquipamentos}
                    onChange={handleChange}
                    placeholder="2 Conectores RJ45 Blindados"
                    className="internet-input"
                    style={{ height: '28px', fontSize: '11.5px' }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '10px', color: '#34d399', fontWeight: 700, display: 'block', marginBottom: '1px' }}>
                    💵 Valor (R$):
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    name="valorOutros"
                    value={formData.valorOutros}
                    onChange={handleChange}
                    placeholder="15.00"
                    className="internet-input"
                    style={{ height: '28px', fontSize: '11.5px', borderColor: 'rgba(52, 211, 153, 0.4)' }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* COLUNA DA DIREITA: TERMINAL DE APURAÇÃO COM COMODATO/AQUISIÇÃO */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {/* TERMINAL TECH DE TOTALIZAÇÃO */}
            <div
              style={{
                background: '#050811',
                border: '1px solid #1e3a5f',
                borderRadius: '8px',
                padding: '10px 12px',
                fontFamily: 'Consolas, Monaco, "Courier New", monospace',
                boxShadow: 'inset 0 2px 8px rgba(0, 0, 0, 0.8)',
                minHeight: '280px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
              }}
            >
              <div>
                {/* Topo do Terminal */}
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    borderBottom: '1px solid #132338',
                    paddingBottom: '5px',
                    marginBottom: '6px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <span style={{ width: '7px', height: '7px', borderRadius: '50%', backgroundColor: '#ef4444', display: 'inline-block' }} />
                    <span style={{ width: '7px', height: '7px', borderRadius: '50%', backgroundColor: '#f59e0b', display: 'inline-block' }} />
                    <span style={{ width: '7px', height: '7px', borderRadius: '50%', backgroundColor: '#10b981', display: 'inline-block' }} />
                    <span style={{ fontSize: '10px', color: '#38bdf8', marginLeft: '3px', fontWeight: 700 }}>
                      terminal@jsa-network:~/equipamentos
                    </span>
                  </div>
                  <span style={{ fontSize: '9.5px', color: '#64748b' }}>STATUS: OK</span>
                </div>

                {/* Linhas de Saída do Terminal */}
                <div style={{ fontSize: '11px', lineHeight: 1.45, color: '#e2e8f0' }}>
                  <div style={{ color: '#38bdf8', marginBottom: '2px' }}>
                    &gt; CLIENTE: <strong style={{ color: '#f8fafc' }}>{clienteAtual ? clienteAtual.nome : 'Selecione o cliente'}</strong>
                  </div>

                  <div style={{ color: formData.modalidade === 'comodato' ? '#38bdf8' : '#34d399', marginBottom: '4px' }}>
                    &gt; MODALIDADE: <strong>{formData.modalidade === 'comodato' ? 'COMODATO (LOCAÇÃO)' : 'AQUISIÇÃO (COMPRA)'}</strong>
                  </div>

                  {formData.modeloRadio && (
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: '#94a3b8' }}>&gt; [RÁDIO] {formData.modeloRadio}</span>
                      <span style={{ color: '#34d399', fontWeight: 700 }}>{formatBRL(formData.valorRadio)}</span>
                    </div>
                  )}

                  {formData.metrosBarra && (
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: '#94a3b8' }}>&gt; [FIXAÇÃO] {formData.metrosBarra}</span>
                      <span style={{ color: '#34d399', fontWeight: 700 }}>{formatBRL(formData.valorBarra)}</span>
                    </div>
                  )}

                  {formData.qtdAbracadeira && (
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: '#94a3b8' }}>&gt; [ABRAÇADEIRAS] {formData.qtdAbracadeira}</span>
                      <span style={{ color: '#34d399', fontWeight: 700 }}>{formatBRL(formData.valorAbracadeira)}</span>
                    </div>
                  )}

                  {formData.metrosCabo && (
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: '#94a3b8' }}>&gt; [CABO REDE] {formData.metrosCabo}</span>
                      <span style={{ color: '#34d399', fontWeight: 700 }}>{formatBRL(formData.valorCabo)}</span>
                    </div>
                  )}

                  {formData.modeloRoteador && (
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: '#94a3b8' }}>&gt; [ROTEADOR] {formData.modeloRoteador}</span>
                      <span style={{ color: '#34d399', fontWeight: 700 }}>{formatBRL(formData.valorRoteador)}</span>
                    </div>
                  )}

                  {formData.outrosEquipamentos && (
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: '#94a3b8' }}>&gt; [OUTROS] {formData.outrosEquipamentos}</span>
                      <span style={{ color: '#34d399', fontWeight: 700 }}>{formatBRL(formData.valorOutros)}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Bloco de Apuração de Acordo com a Modalidade */}
              <div style={{ borderTop: '1px dashed #334155', paddingTop: '5px', marginTop: '6px', display: 'flex', flexDirection: 'column', gap: '3px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '10.5px', fontWeight: 800, color: '#94a3b8', letterSpacing: '0.4px' }}>
                    &gt; PATRIMÔNIO DOS EQUIPAMENTOS:
                  </span>
                  <span style={{ fontSize: '13px', fontWeight: 800, color: '#f8fafc' }}>
                    {formatBRL(valorTotalEquipamentos)}
                  </span>
                </div>

                {formData.modalidade === 'comodato' ? (
                  /* COMODATO: TAXA FIXA ANUAL DIVIDIDA EM ATÉ 6X */
                  <div
                    style={{
                      background: 'rgba(56, 189, 248, 0.12)',
                      padding: '4px 8px',
                      borderRadius: '6px',
                      border: '1px solid rgba(56, 189, 248, 0.3)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '2px',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '11px', fontWeight: 700, color: '#38bdf8' }}>
                        📻 TAXA ANUAL PÓS-FIDELIDADE:
                      </span>
                      <span style={{ fontSize: '12.5px', fontWeight: 800, color: '#f8fafc' }}>
                        {formatBRL(valorFixoAnualNum)} / ano
                      </span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '11.5px', fontWeight: 800, color: '#34d399' }}>
                        ⭐ PARCELAMENTO ANUAL (EM ATÉ 6X):
                      </span>
                      <span style={{ fontSize: '15px', fontWeight: 900, color: '#34d399', textShadow: '0 0 6px rgba(52, 211, 153, 0.4)' }}>
                        {parcelasAnualNum}x de {formatBRL(valorParcelaAnual)}
                      </span>
                    </div>
                  </div>
                ) : (
                  /* AQUISIÇÃO: 3X SEM JUROS OU ATÉ 12X COM JUROS */
                  <div
                    style={{
                      background: 'rgba(16, 185, 129, 0.12)',
                      padding: '4px 8px',
                      borderRadius: '6px',
                      border: '1px solid rgba(16, 185, 129, 0.3)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '2px',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '11px', fontWeight: 700, color: calculoAquisicao.temJuros ? '#fbbf24' : '#34d399' }}>
                        🛍️ TOTAL DA COMPRA:
                      </span>
                      <span style={{ fontSize: '12.5px', fontWeight: 800, color: '#f8fafc' }}>
                        {formatBRL(calculoAquisicao.valorTotalFinal)}
                        {calculoAquisicao.temJuros ? ` (Juros: +${formatBRL(calculoAquisicao.totalJuros)})` : ' (À Vista)'}
                      </span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '11.5px', fontWeight: 800, color: '#34d399' }}>
                        💳 PARCELAMENTO:
                      </span>
                      <span style={{ fontSize: '15px', fontWeight: 900, color: '#34d399', textShadow: '0 0 6px rgba(52, 211, 153, 0.4)' }}>
                        {calculoAquisicao.parcelas}x de {formatBRL(calculoAquisicao.valorParcela)}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Informações Extras de Auditoria */}
            <div style={{ background: 'rgba(168, 85, 247, 0.08)', border: '1px solid rgba(168, 85, 247, 0.2)', borderRadius: '6px', padding: '6px 10px', fontSize: '10.5px', color: '#94a3b8' }}>
              {formData.modalidade === 'comodato' ? (
                <>ℹ️ <strong>Comodato:</strong> Os equipamentos pertencem ao provedor. Ao fim da fidelidade, aplica-se a taxa anual fixa dividida em até 6 parcelas na fatura.</>
              ) : (
                <>ℹ️ <strong>Aquisição:</strong> O cliente adquire a propriedade dos equipamentos. Pode dividir em 3x sem juros (preço à vista) ou em até 12x com acréscimo de juros.</>
              )}
            </div>

            {/* Botões de Ação */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'flex-end',
                gap: '8px',
                marginTop: 'auto',
                borderTop: '1px solid #1e293b',
                paddingTop: '6px',
              }}
            >
              <button
                type="button"
                onClick={onClose}
                style={{
                  background: '#1e293b',
                  border: '1px solid #334155',
                  color: '#cbd5e1',
                  padding: '6px 14px',
                  borderRadius: '6px',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Cancelar
              </button>

              <button
                type="submit"
                style={{
                  background: 'linear-gradient(135deg, #a855f7 0%, #7e22ce 100%)',
                  border: '1px solid #c084fc',
                  color: '#ffffff',
                  padding: '6px 18px',
                  borderRadius: '6px',
                  fontSize: '12px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '5px',
                  boxShadow: '0 3px 10px rgba(168, 85, 247, 0.35)',
                }}
              >
                <span>💾</span> Salvar Equipamentos
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
