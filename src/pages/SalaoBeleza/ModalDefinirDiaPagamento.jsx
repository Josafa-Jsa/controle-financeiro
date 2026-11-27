// src/pages/SalaoBeleza/ModalDefinirDiaPagamento.jsx
import React, { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import {
  salvarDiaVencimentoSalao,
  obterDiaVencimentoSalao,
  gerarOuAtualizarFaturaAoDefinirDia,
} from '../../services/salaoBelezaService';
import { sendTelegramEvent } from '../../utils/telegram';

export default function ModalDefinirDiaPagamento({
  isOpen,
  onClose,
  onConfirmado,
  salaoId,
  salaoNome,
  faturaAtiva,
  diaAtual = null,
}) {
  const [diaSelecionado, setDiaSelecionado] = useState(10);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (isOpen) {
      const diaSalvo = diaAtual || obterDiaVencimentoSalao(salaoId) || 10;
      setDiaSelecionado(Number(diaSalvo) || 10);
    }
  }, [isOpen, diaAtual, salaoId]);

  if (!isOpen) return null;

  const opcoesRapidas = [5, 10, 15, 20, 25, 28];

  // Calcula preview da data de vencimento
  const hoje = new Date();
  const anoAtual = hoje.getFullYear();
  const mesAtual = hoje.getMonth() + 1;
  const ultDiaMes = new Date(anoAtual, mesAtual, 0).getDate();
  const diaAjustado = Math.min(Number(diaSelecionado), ultDiaMes);
  const dataPreviewFmt = `${String(diaAjustado).padStart(2, '0')}/${String(mesAtual).padStart(2, '0')}/${anoAtual}`;

  const handleConfirmar = async (e) => {
    e?.preventDefault();
    if (!diaSelecionado || diaSelecionado < 1 || diaSelecionado > 31) {
      toast.warn('⚠️ Escolha um dia válido entre 1 e 31.');
      return;
    }

    setSalvando(true);
    try {
      await gerarOuAtualizarFaturaAoDefinirDia(salaoId, diaSelecionado);

      // Notifica Telegram
      sendTelegramEvent({
        title: 'Dia de Pagamento Definido pelo Salão',
        emoji: '🗓️',
        lines: [
          `Salão: ${salaoNome || 'Salão'}`,
          `Dia Escolhido: Todo dia ${diaSelecionado} de cada mês`,
          `Próximo Vencimento: ${dataPreviewFmt}`,
          `Status: Recorrência Mensal Automatizada`,
        ],
      });

      toast.success(
        `🗓️ Dia ${diaSelecionado} definido com sucesso! A data de vencimento foi atualizada para todo dia ${diaSelecionado} de cada mês.`
      );

      if (onConfirmado) onConfirmado(diaSelecionado);
      onClose();
    } catch (err) {
      console.error('Erro ao salvar dia de vencimento:', err);
      toast.error('Erro ao salvar data de pagamento: ' + (err.message || 'Tente novamente.'));
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div
      className="modal-overlay"
      onClick={onClose}
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        background: 'rgba(5, 8, 16, 0.88)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 99999,
        padding: '16px',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: '#0f172a',
          border: '1.5px solid rgba(56, 189, 248, 0.5)',
          borderRadius: '16px',
          width: '100%',
          maxWidth: '520px',
          boxShadow: '0 25px 60px rgba(0, 0, 0, 0.7), 0 0 35px rgba(56, 189, 248, 0.25)',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          animation: 'fadeInModal 0.25s ease-out',
        }}
      >
        {/* Header do Modal */}
        <div
          style={{
            padding: '18px 22px',
            background: 'linear-gradient(135deg, rgba(56, 189, 248, 0.18) 0%, rgba(139, 92, 246, 0.18) 100%)',
            borderBottom: '1px solid #1e293b',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontSize: '26px' }}>🗓️</span>
            <div>
              <h3 style={{ margin: 0, fontSize: '16.5px', color: '#f8fafc', fontWeight: 800 }}>
                Melhor Dia para Pagamento da Manutenção
              </h3>
              <span style={{ fontSize: '12px', color: '#94a3b8' }}>
                Salão: <strong style={{ color: '#38bdf8' }}>{salaoNome || 'Seu Estabelecimento'}</strong>
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{
              background: 'transparent',
              border: 'none',
              color: '#94a3b8',
              fontSize: '20px',
              cursor: 'pointer',
              lineHeight: 1,
            }}
          >
            ✕
          </button>
        </div>

        {/* Corpo do Modal */}
        <form onSubmit={handleConfirmar} style={{ padding: '22px', display: 'flex', flexDirection: 'column', gap: '18px' }}>
          {/* Caixa explicativa */}
          <div
            style={{
              background: 'rgba(56, 189, 248, 0.08)',
              border: '1px solid rgba(56, 189, 248, 0.25)',
              borderRadius: '10px',
              padding: '12px 14px',
              fontSize: '12.5px',
              color: '#cbd5e1',
              lineHeight: '1.5',
            }}
          >
            <p style={{ margin: 0 }}>
              👋 Para que a fatura do sistema fique perfeitamente alinhada ao seu fluxo de caixa,{' '}
              <strong style={{ color: '#38bdf8' }}>escolha qual o melhor dia do mês</strong> para o vencimento da sua mensalidade.
            </p>
            <p style={{ margin: '6px 0 0 0', color: '#94a3b8', fontSize: '11.5px' }}>
              💡 O sistema utilizará esta data para gerar automaticamente as faturas todos os meses.
            </p>
          </div>

          {/* Opções Rápidas de Dias Mais Comuns */}
          <div>
            <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 700, color: '#f8fafc', marginBottom: '8px' }}>
              ⚡ Escolha Rápida (Dias Mais Usados):
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: '8px' }}>
              {opcoesRapidas.map((dia) => {
                const ativo = Number(diaSelecionado) === dia;
                return (
                  <button
                    key={dia}
                    type="button"
                    onClick={() => setDiaSelecionado(dia)}
                    style={{
                      padding: '10px 4px',
                      borderRadius: '8px',
                      border: ativo ? '2px solid #38bdf8' : '1px solid #334155',
                      background: ativo
                        ? 'linear-gradient(135deg, rgba(56, 189, 248, 0.3) 0%, rgba(139, 92, 246, 0.35) 100%)'
                        : '#1e293b',
                      color: ativo ? '#ffffff' : '#cbd5e1',
                      fontWeight: ativo ? 800 : 600,
                      fontSize: '13px',
                      cursor: 'pointer',
                      textAlign: 'center',
                      boxShadow: ativo ? '0 2px 10px rgba(56, 189, 248, 0.4)' : 'none',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    Dia {dia}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Seleção Manual / Dropdown ou Slider de 1 a 31 */}
          <div>
            <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 700, color: '#f8fafc', marginBottom: '6px' }}>
              🔢 Ou Selecione Outro Dia Específico (1 a 31):
            </label>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <select
                value={diaSelecionado}
                onChange={(e) => setDiaSelecionado(Number(e.target.value))}
                style={{
                  flex: 1,
                  padding: '10px 14px',
                  borderRadius: '8px',
                  border: '1.5px solid #38bdf8',
                  background: '#1e293b',
                  color: '#ffffff',
                  fontSize: '14px',
                  fontWeight: 700,
                  outline: 'none',
                  cursor: 'pointer',
                }}
              >
                {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                  <option key={d} value={d}>
                    Todo dia {d} do mês {d === 5 ? '(Padrão Comercial)' : d === 10 ? '(Padrão Recomendado)' : d === 20 ? '(Adiantamento)' : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Card de Pré-visualização do Vencimento */}
          <div
            style={{
              padding: '12px 16px',
              borderRadius: '10px',
              background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.12) 0%, rgba(5, 150, 105, 0.18) 100%)',
              border: '1px solid rgba(16, 185, 129, 0.35)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
            }}
          >
            <div>
              <span style={{ fontSize: '11px', color: '#a7f3d0', textTransform: 'uppercase', fontWeight: 800 }}>
                Configuração Escolhida
              </span>
              <h4 style={{ margin: '2px 0 0 0', fontSize: '14.5px', color: '#ffffff', fontWeight: 800 }}>
                Todo dia <span style={{ color: '#34d399', fontSize: '16px' }}>{diaSelecionado}</span> de cada mês
              </h4>
            </div>
            <div style={{ textAlign: 'right' }}>
              <span style={{ fontSize: '11px', color: '#94a3b8', display: 'block' }}>Vencimento Deste Mês</span>
              <strong style={{ color: '#34d399', fontSize: '14px' }}>{dataPreviewFmt}</strong>
            </div>
          </div>

          {/* Botões do Rodapé */}
          <div style={{ display: 'flex', gap: '10px', marginTop: '4px', borderTop: '1px solid #1e293b', paddingTop: '16px' }}>
            <button
              type="button"
              onClick={onClose}
              disabled={salvando}
              style={{
                flex: 1,
                padding: '11px',
                borderRadius: '8px',
                border: '1px solid #334155',
                background: '#1e293b',
                color: '#cbd5e1',
                fontWeight: 600,
                fontSize: '13px',
                cursor: salvando ? 'not-allowed' : 'pointer',
              }}
            >
              Escolher Depois
            </button>

            <button
              type="submit"
              disabled={salvando}
              style={{
                flex: 2,
                padding: '11px',
                borderRadius: '8px',
                border: 'none',
                background: 'linear-gradient(135deg, #38bdf8 0%, #3b82f6 100%)',
                color: '#ffffff',
                fontWeight: 800,
                fontSize: '13.5px',
                cursor: salvando ? 'not-allowed' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                boxShadow: '0 4px 15px rgba(56, 189, 248, 0.4)',
              }}
            >
              {salvando ? '⏳ Salvando...' : `💾 Confirmar Todo Dia ${diaSelecionado}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
