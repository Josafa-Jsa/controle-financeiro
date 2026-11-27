// src/pages/Combustivel/ModalAplicacaoHerbicida.jsx
import React, { useState, useEffect } from 'react';
import { registrarAplicacaoHerbicida, listarTanques } from '../../services/combustivelHerbicidasService';
import { getUser } from '../../auth/auth';
import { toast } from 'react-toastify';
import '../../components/Visual Geral do Sistema/modal.css';

export default function ModalAplicacaoHerbicida({ isOpen, onClose, onSucesso, filial }) {
  const [data, setData] = useState('');
  const [hora, setHora] = useState('');
  const [produto, setProduto] = useState('');
  const [litros, setLitros] = useState('');
  const [setorTalhao, setSetorTalhao] = useState('');
  const [alvoPraga, setAlvoPraga] = useState('');
  const [aplicador, setAplicador] = useState('');
  const [observacao, setObservacao] = useState('');

  const tanques = listarTanques(filial);
  const tanqueHerb = tanques.find((t) => t.id === 'herbicidas_venenos');
  const saldoDisponivel = Number(tanqueHerb?.saldoAtual || 0);

  useEffect(() => {
    if (isOpen) {
      const agora = new Date();
      const pad = (n) => String(n).padStart(2, '0');
      setData(`${agora.getFullYear()}-${pad(agora.getMonth() + 1)}-${pad(agora.getDate())}`);
      setHora(`${pad(agora.getHours())}:${pad(agora.getMinutes())}`);

      const u = getUser() || {};
      setAplicador(u.name || u.nome || 'Aplicador Agrícola');
      setProduto('Glifosato 480 SL');
      setLitros('');
      setSetorTalhao('');
      setAlvoPraga('Ervas Daninhas / Capim');
      setObservacao('');
    }
  }, [isOpen]);

  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === 'Escape' && isOpen) onClose?.();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const litrosNum = Number(litros) || 0;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (litrosNum <= 0) {
      toast.warn('⚠️ Informe a quantidade de litros aplicada.');
      return;
    }

    if (litrosNum > saldoDisponivel) {
      toast.error(`❌ Saldo insuficiente no reservatório. Disponível: ${saldoDisponivel} L`);
      return;
    }

    try {
      const resultado = registrarAplicacaoHerbicida({
        data,
        hora,
        produto,
        litros: litrosNum,
        setorTalhao,
        alvoPraga,
        aplicador,
        observacao,
        filial,
      });

      toast.success(`🧪 Aplicação de ${litrosNum} L de ${produto} registrada com sucesso!`);
      onSucesso?.(resultado);
      onClose?.();
    } catch (err) {
      console.error('Erro ao registrar aplicação:', err);
      toast.error('❌ Falha ao registrar aplicação de herbicida.');
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '580px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '18px', borderBottom: '1px solid #1e293b', paddingBottom: '14px' }}>
          <div style={{ width: '42px', height: '42px', borderRadius: '10px', background: 'rgba(16, 185, 129, 0.2)', color: '#34d399', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '22px' }}>
            🧪
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.25rem', color: '#f8fafc', fontWeight: 800 }}>
              Aplicação de Herbicida / Defensivo (Veneno)
            </h2>
            <span style={{ fontSize: '12px', color: '#94a3b8' }}>
              Baixa no reservatório químico para controle de lavoura e talhões
            </span>
          </div>
        </div>

        <div style={{ background: '#090e17', border: '1px solid #1e293b', borderRadius: '8px', padding: '10px 14px', marginBottom: '14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <span style={{ fontSize: '11px', color: '#94a3b8', textTransform: 'uppercase' }}>Saldo Atual do Reservatório:</span>
            <strong style={{ fontSize: '15px', color: saldoDisponivel > 0 ? '#34d399' : '#f87171', display: 'block' }}>
              {saldoDisponivel.toLocaleString('pt-BR')} L disponível
            </strong>
          </div>
          {litrosNum > 0 && (
            <div style={{ textAlign: 'right' }}>
              <span style={{ fontSize: '11px', color: '#94a3b8', textTransform: 'uppercase' }}>Saldo Após Aplicação:</span>
              <strong style={{ fontSize: '15px', color: (saldoDisponivel - litrosNum) < 0 ? '#f87171' : '#38bdf8', display: 'block' }}>
                {Math.max(0, saldoDisponivel - litrosNum).toLocaleString('pt-BR')} L
              </strong>
            </div>
          )}
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '12px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                🌿 Produto / Princípio Ativo: *
              </label>
              <input
                type="text"
                required
                autoFocus
                placeholder="Ex: Glifosato, 2,4-D, Paraquat..."
                value={produto}
                onChange={(e) => setProduto(e.target.value)}
                style={{ width: '100%', padding: '9px 12px', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#f8fafc', boxSizing: 'border-box' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                🧪 Litros Aplicados: *
              </label>
              <input
                type="number"
                step="0.01"
                min="0.1"
                max={saldoDisponivel}
                required
                placeholder="Ex: 50.00"
                value={litros}
                onChange={(e) => setLitros(e.target.value)}
                style={{ width: '100%', padding: '9px 12px', background: '#1e293b', border: '1px solid #10b981', borderRadius: '8px', color: '#34d399', fontSize: '15px', fontWeight: 800, boxSizing: 'border-box' }}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                📅 Data da Aplicação: *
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

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                📍 Setor / Talhão / Lavoura: *
              </label>
              <input
                type="text"
                required
                placeholder="Ex: Talhão 05 - Soja, Setor Sul, Pátio..."
                value={setorTalhao}
                onChange={(e) => setSetorTalhao(e.target.value)}
                style={{ width: '100%', padding: '9px 12px', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#f8fafc', boxSizing: 'border-box' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                🎯 Alvo Biológico / Praga:
              </label>
              <input
                type="text"
                placeholder="Ex: Buva, Capim-amargoso, Fungos..."
                value={alvoPraga}
                onChange={(e) => setAlvoPraga(e.target.value)}
                style={{ width: '100%', padding: '9px 12px', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#f8fafc', boxSizing: 'border-box' }}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                👤 Aplicador Responsável: *
              </label>
              <input
                type="text"
                required
                value={aplicador}
                onChange={(e) => setAplicador(e.target.value)}
                style={{ width: '100%', padding: '9px 12px', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#f8fafc', boxSizing: 'border-box' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                📝 Observações da Aplicação:
              </label>
              <input
                type="text"
                placeholder="Ex: Pulverizador tratorizado, bicos leque..."
                value={observacao}
                onChange={(e) => setObservacao(e.target.value)}
                style={{ width: '100%', padding: '9px 12px', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#f8fafc', boxSizing: 'border-box' }}
              />
            </div>
          </div>

          <div className="modal-actions" style={{ marginTop: '14px' }}>
            <button type="button" className="btn-cancel" onClick={onClose}>
              Cancelar
            </button>
            <button
              type="submit"
              className="btn-save"
              disabled={saldoDisponivel <= 0 || litrosNum > saldoDisponivel}
              style={{ background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)', borderColor: '#34d399' }}
            >
              🧪 Confirmar Aplicação
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
