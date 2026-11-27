// src/pages/Combustivel/ModalEntradaCombustivel.jsx
import React, { useState, useEffect } from 'react';
import { registrarEntradaTanque, listarTanques } from '../../services/combustivelHerbicidasService';
import { toast } from 'react-toastify';
import '../../components/Visual Geral do Sistema/modal.css';

export default function ModalEntradaCombustivel({ isOpen, onClose, onSucesso, filial }) {
  const [tanques, setTanques] = useState([]);
  const [tanqueId, setTanqueId] = useState('diesel_s10');
  const [data, setData] = useState('');
  const [hora, setHora] = useState('');
  const [litros, setLitros] = useState('');
  const [fornecedor, setFornecedor] = useState('');
  const [notaFiscal, setNotaFiscal] = useState('');
  const [motorista, setMotorista] = useState('');
  const [valorLitro, setValorLitro] = useState('');
  const [observacao, setObservacao] = useState('');

  useEffect(() => {
    if (isOpen) {
      setTanques(listarTanques(filial));
      const agora = new Date();
      const pad = (n) => String(n).padStart(2, '0');
      setData(`${agora.getFullYear()}-${pad(agora.getMonth() + 1)}-${pad(agora.getDate())}`);
      setHora(`${pad(agora.getHours())}:${pad(agora.getMinutes())}`);
      setLitros('');
      setFornecedor('');
      setNotaFiscal('');
      setMotorista('');
      setValorLitro('');
      setObservacao('');
    }
  }, [isOpen, filial]);

  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === 'Escape' && isOpen) onClose?.();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const tanqueAlvo = tanques.find((t) => t.id === tanqueId) || tanques[0];
  const litrosNum = Number(litros) || 0;
  const valorLitroNum = Number(valorLitro) || 0;
  const totalPrevisto = valorLitroNum > 0 ? (litrosNum * valorLitroNum) : 0;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (litrosNum <= 0) {
      toast.warn('⚠️ Informe a quantidade de litros recebidos.');
      return;
    }

    try {
      const resultado = registrarEntradaTanque({
        tanqueId,
        data,
        hora,
        litros: litrosNum,
        fornecedor,
        notaFiscal,
        valorLitro: valorLitroNum,
        valorTotal: totalPrevisto,
        motorista: motorista.trim(),
        observacao,
        filial,
      });

      toast.success(`📥 Entrada de +${litrosNum} L no ${tanqueAlvo?.nome || 'tanque'} registrada com sucesso!`);
      onSucesso?.(resultado);
      onClose?.();
    } catch (err) {
      console.error('Erro ao registrar entrada:', err);
      toast.error('❌ Falha ao registrar entrada no tanque.');
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '580px' }}>
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '18px', borderBottom: '1px solid #1e293b', paddingBottom: '14px' }}>
          <div style={{ width: '42px', height: '42px', borderRadius: '10px', background: 'rgba(2, 132, 199, 0.2)', color: '#38bdf8', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '22px' }}>
            📥
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.25rem', color: '#f8fafc', fontWeight: 800 }}>
              Entrada de Combustível / Insumos no Tanque
            </h2>
            <span style={{ fontSize: '12px', color: '#94a3b8' }}>
              Reabastecimento do reservatório principal (aumenta o nível da pilha)
            </span>
          </div>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
              🛢️ Tanque / Reservatório de Destino: *
            </label>
            <select
              value={tanqueId}
              onChange={(e) => setTanqueId(e.target.value)}
              style={{
                width: '100%',
                padding: '10px 12px',
                background: '#1e293b',
                border: '1px solid #334155',
                borderRadius: '8px',
                color: '#f8fafc',
                fontSize: '13.5px',
                boxSizing: 'border-box',
              }}
            >
              {tanques.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.icone} {t.nome} (Saldo Atual: {t.saldoAtual} L / Cap: {t.capacidade} L)
                </option>
              ))}
            </select>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                📅 Data da Entrada: *
              </label>
              <input
                type="date"
                required
                value={data}
                onChange={(e) => setData(e.target.value)}
                style={{ width: '100%', padding: '9px 12px', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#f8fafc', boxSizing: 'border-box' }}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                ⏰ Horário: *
              </label>
              <input
                type="time"
                required
                value={hora}
                onChange={(e) => setHora(e.target.value)}
                style={{ width: '100%', padding: '9px 12px', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#f8fafc', boxSizing: 'border-box' }}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '12px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                ⛽ Litros Recebidos: *
              </label>
              <input
                type="number"
                step="0.01"
                min="0.1"
                required
                autoFocus
                placeholder="Ex: 3000"
                value={litros}
                onChange={(e) => setLitros(e.target.value)}
                style={{ width: '100%', padding: '10px 12px', background: '#1e293b', border: '1px solid #38bdf8', borderRadius: '8px', color: '#38bdf8', fontSize: '15px', fontWeight: 800, boxSizing: 'border-box' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                💰 Valor do Litro (R$):
              </label>
              <input
                type="number"
                step="0.001"
                min="0"
                placeholder="Ex: 5.89"
                value={valorLitro}
                onChange={(e) => setValorLitro(e.target.value)}
                style={{ width: '100%', padding: '10px 12px', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#f8fafc', boxSizing: 'border-box' }}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                🏢 Fornecedor / Distribuidora:
              </label>
              <input
                type="text"
                placeholder="Ex: Petrobras, Raízen, Bayer..."
                value={fornecedor}
                onChange={(e) => setFornecedor(e.target.value)}
                style={{ width: '100%', padding: '9px 12px', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#f8fafc', boxSizing: 'border-box' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                📑 Número da Nota Fiscal (NF):
              </label>
              <input
                type="text"
                placeholder="Ex: NF-e 45892"
                value={notaFiscal}
                onChange={(e) => setNotaFiscal(e.target.value)}
                style={{ width: '100%', padding: '9px 12px', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#f8fafc', boxSizing: 'border-box' }}
              />
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
              👤 Motorista / Condutor da Distribuidora (para assinatura):
            </label>
            <input
              type="text"
              placeholder="Nome do motorista que realizou a entrega"
              value={motorista}
              onChange={(e) => setMotorista(e.target.value)}
              style={{ width: '100%', padding: '9px 12px', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#f8fafc', boxSizing: 'border-box' }}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
              📝 Observações da Carga:
            </label>
            <input
              type="text"
              placeholder="Ex: Tanque cheio, Lacres conferidos, Densidade aprovada..."
              value={observacao}
              onChange={(e) => setObservacao(e.target.value)}
              style={{ width: '100%', padding: '9px 12px', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#f8fafc', boxSizing: 'border-box' }}
            />
          </div>

          {tanqueAlvo && litrosNum > 0 && (
            <div style={{ background: '#090e17', border: '1px solid #1e293b', borderRadius: '8px', padding: '10px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <span style={{ fontSize: '11px', color: '#94a3b8', textTransform: 'uppercase' }}>Novo Nível do Tanque:</span>
                <strong style={{ fontSize: '14px', color: '#34d399', display: 'block' }}>
                  {Math.min(tanqueAlvo.capacidade, Number(tanqueAlvo.saldoAtual || 0) + litrosNum).toLocaleString('pt-BR')} L / {tanqueAlvo.capacidade.toLocaleString('pt-BR')} L
                </strong>
              </div>
              {totalPrevisto > 0 && (
                <div style={{ textAlign: 'right' }}>
                  <span style={{ fontSize: '11px', color: '#94a3b8', textTransform: 'uppercase' }}>Valor Total da NF:</span>
                  <strong style={{ fontSize: '14px', color: '#fbbf24', display: 'block' }}>
                    R$ {totalPrevisto.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </strong>
                </div>
              )}
            </div>
          )}

          <div className="modal-actions" style={{ marginTop: '14px' }}>
            <button type="button" className="btn-cancel" onClick={onClose}>
              Cancelar
            </button>
            <button
              type="submit"
              className="btn-save"
              style={{ background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)', borderColor: '#38bdf8' }}
            >
              📥 Confirmar Entrada no Tanque
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
