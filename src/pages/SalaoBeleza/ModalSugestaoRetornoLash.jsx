// src/pages/SalaoBeleza/ModalSugestaoRetornoLash.jsx
/**
 * MODAL DE SUGESTÃO DE RETORNO AUTOMÁTICO & PÓS-ATENDIMENTO LASH DESIGN
 * Disparado ao finalizar uma aplicação de cílios para sugerir a manutenção de 15 a 21 dias
 * e disparar automaticamente as orientações de cuidados no WhatsApp da cliente.
 * JSA Soluções Tecnológicas © 2026
 */

import React, { useState } from 'react';
import { toast } from 'react-toastify';
import {
  salvarAgendamento,
  gerarMensagemPosAtendimentoLash,
} from '../../services/salaoBelezaService';

export default function ModalSugestaoRetornoLash({
  isOpen,
  onClose,
  agendamento,
  salaoId,
  configSalao,
  onAgendado,
}) {
  if (!isOpen || !agendamento) return null;

  const dataAtendimento = agendamento.data ? new Date(agendamento.data + 'T12:00:00') : new Date();

  // Calcula datas de 15 dias e 21 dias
  const data15Dias = new Date(dataAtendimento);
  data15Dias.setDate(dataAtendimento.getDate() + 15);
  const data15Str = data15Dias.toISOString().slice(0, 10);

  const data21Dias = new Date(dataAtendimento);
  data21Dias.setDate(dataAtendimento.getDate() + 21);
  const data21Str = data21Dias.toISOString().slice(0, 10);

  const [prazoEscolhido, setPrazoEscolhido] = useState(15);
  const [dataRetorno, setDataRetorno] = useState(data15Str);
  const [horarioRetorno, setHorarioRetorno] = useState(agendamento.horario || '10:00');
  const [enviarInstrucoesWpp, setEnviarInstrucoesWpp] = useState(true);
  const [salvando, setSalvando] = useState(false);

  const handleTrocarPrazo = (dias) => {
    setPrazoEscolhido(dias);
    setDataRetorno(dias === 15 ? data15Str : data21Str);
  };

  const handleConfirmar = (e) => {
    e.preventDefault();
    setSalvando(true);

    try {
      // 1. Cria o agendamento de retorno
      const novoAgd = {
        clienteNome: agendamento.clienteNome,
        clienteTelefone: agendamento.clienteTelefone,
        servico: prazoEscolhido === 15 ? 'Manutenção de Cílios (Até 15 Dias)' : 'Manutenção de Cílios (16 a 21 Dias)',
        profissional: agendamento.profissional || 'Lash Designer',
        data: dataRetorno,
        horario: horarioRetorno,
        valor: prazoEscolhido === 15 ? 90.0 : 110.0,
        origem: 'retorno_automatico_lash',
        status: 'agendado',
        observacoes: `Retorno de manutenção pré-agendado após aplicação de ${agendamento.servico}`,
      };

      salvarAgendamento(novoAgd, salaoId);
      toast.success(`📅 Retorno de manutenção agendado para ${dataRetorno.split('-').reverse().join('/')} às ${horarioRetorno}!`);

      // 2. Se marcado, abre o WhatsApp com a mensagem de pós-atendimento
      if (enviarInstrucoesWpp && agendamento.clienteTelefone) {
        const telefoneLimpo = agendamento.clienteTelefone.replace(/\D/g, '');
        if (telefoneLimpo) {
          const msg = gerarMensagemPosAtendimentoLash(
            { clienteNome: agendamento.clienteNome },
            agendamento,
            configSalao
          );
          const url = `https://api.whatsapp.com/send?phone=55${telefoneLimpo}&text=${encodeURIComponent(msg)}`;
          window.open(url, '_blank');
        }
      }

      if (onAgendado) onAgendado();
      onClose();
    } catch (err) {
      console.error('Erro ao agendar retorno:', err);
      toast.error('Erro ao registrar agendamento de retorno.');
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div
      className="modal-overlay"
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(5, 7, 15, 0.88)',
        backdropFilter: 'blur(8px)',
        zIndex: 10000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
      }}
    >
      <div
        className="modal-container dark-neon-card"
        style={{
          width: '100%',
          maxWidth: '520px',
          background: 'linear-gradient(145deg, #0d1222 0%, #151d36 100%)',
          borderRadius: '20px',
          border: '1.5px solid rgba(236, 72, 153, 0.45)',
          boxShadow: '0 25px 60px rgba(0, 0, 0, 0.85), 0 0 25px rgba(236, 72, 153, 0.2)',
          overflow: 'hidden',
          animation: 'fadeInUp 0.25s ease-out',
        }}
      >
        {/* Cabeçalho */}
        <div
          style={{
            padding: '20px 24px',
            borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            background: 'linear-gradient(90deg, rgba(236, 72, 153, 0.2) 0%, transparent 100%)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <span style={{ fontSize: '28px' }}>🔁</span>
            <div>
              <h3 style={{ margin: 0, color: '#f8fafc', fontSize: '1.15rem', fontWeight: 800 }}>
                Gatilho de Manutenção Obrigatória
              </h3>
              <p style={{ margin: 0, color: '#f472b6', fontSize: '0.8rem', fontWeight: 600 }}>
                Aplicação Concluída: {agendamento.clienteNome}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            type="button"
            style={{
              background: 'rgba(255, 255, 255, 0.05)',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              borderRadius: '8px',
              color: '#94a3b8',
              width: '32px',
              height: '32px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '16px',
            }}
          >
            ✕
          </button>
        </div>

        {/* Informações */}
        <div style={{ padding: '20px 24px' }}>
          <p style={{ margin: '0 0 16px 0', fontSize: '0.86rem', color: '#cbd5e1', lineHeight: '1.5' }}>
            Para manter a retenção e evitar que a cliente precise de uma nova aplicação completa, é altamente recomendado pré-agendar a manutenção agora:
          </p>

          {/* Opções de Prazo (15 vs 21 dias) */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '18px' }}>
            <div
              onClick={() => handleTrocarPrazo(15)}
              style={{
                padding: '14px',
                borderRadius: '12px',
                background: prazoEscolhido === 15 ? 'rgba(16, 185, 129, 0.2)' : 'rgba(15, 23, 42, 0.6)',
                border: prazoEscolhido === 15 ? '2px solid #10b981' : '1px solid rgba(255, 255, 255, 0.1)',
                cursor: 'pointer',
                textAlign: 'center',
              }}
            >
              <strong style={{ color: prazoEscolhido === 15 ? '#34d399' : '#fff', fontSize: '0.95rem', display: 'block' }}>
                15 Dias (Ideal)
              </strong>
              <div style={{ fontSize: '0.8rem', color: '#cbd5e1', marginTop: '4px' }}>
                {data15Str.split('-').reverse().join('/')}
              </div>
              <span style={{ fontSize: '0.72rem', color: '#10b981', fontWeight: 700 }}>
                R$ 90,00 (1h15)
              </span>
            </div>

            <div
              onClick={() => handleTrocarPrazo(21)}
              style={{
                padding: '14px',
                borderRadius: '12px',
                background: prazoEscolhido === 21 ? 'rgba(236, 72, 153, 0.2)' : 'rgba(15, 23, 42, 0.6)',
                border: prazoEscolhido === 21 ? '2px solid #ec4899' : '1px solid rgba(255, 255, 255, 0.1)',
                cursor: 'pointer',
                textAlign: 'center',
              }}
            >
              <strong style={{ color: prazoEscolhido === 21 ? '#f472b6' : '#fff', fontSize: '0.95rem', display: 'block' }}>
                21 Dias (Limite)
              </strong>
              <div style={{ fontSize: '0.8rem', color: '#cbd5e1', marginTop: '4px' }}>
                {data21Str.split('-').reverse().join('/')}
              </div>
              <span style={{ fontSize: '0.72rem', color: '#ec4899', fontWeight: 700 }}>
                R$ 110,00 (1h30)
              </span>
            </div>
          </div>

          {/* Ajuste Fino de Data e Hora */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '18px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', color: '#cbd5e1', marginBottom: '4px' }}>
                Data da Manutenção:
              </label>
              <input
                type="date"
                value={dataRetorno}
                onChange={(e) => setDataRetorno(e.target.value)}
                style={{
                  width: '100%',
                  padding: '8px 12px',
                  borderRadius: '8px',
                  background: 'rgba(15, 23, 42, 0.8)',
                  border: '1px solid rgba(255, 255, 255, 0.15)',
                  color: '#fff',
                  fontSize: '0.85rem',
                  boxSizing: 'border-box',
                }}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', color: '#cbd5e1', marginBottom: '4px' }}>
                Horário Sugerido:
              </label>
              <input
                type="time"
                value={horarioRetorno}
                onChange={(e) => setHorarioRetorno(e.target.value)}
                style={{
                  width: '100%',
                  padding: '8px 12px',
                  borderRadius: '8px',
                  background: 'rgba(15, 23, 42, 0.8)',
                  border: '1px solid rgba(255, 255, 255, 0.15)',
                  color: '#fff',
                  fontSize: '0.85rem',
                  boxSizing: 'border-box',
                }}
              />
            </div>
          </div>

          {/* Checkbox Pós-Atendimento WhatsApp */}
          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              padding: '12px 14px',
              borderRadius: '10px',
              background: 'rgba(16, 185, 129, 0.1)',
              border: '1px solid rgba(16, 185, 129, 0.3)',
              cursor: 'pointer',
              marginBottom: '20px',
            }}
          >
            <input
              type="checkbox"
              checked={enviarInstrucoesWpp}
              onChange={(e) => setEnviarInstrucoesWpp(e.target.checked)}
              style={{ width: '18px', height: '18px', accentColor: '#10b981' }}
            />
            <span style={{ fontSize: '0.82rem', color: '#f8fafc', fontWeight: 600 }}>
              📲 Enviar mensagem no WhatsApp com as 5 instruções de cuidados com a extensão e confirmação do retorno
            </span>
          </label>

          {/* Botões */}
          <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
            <button
              type="button"
              onClick={onClose}
              style={{
                padding: '10px 16px',
                borderRadius: '10px',
                background: 'rgba(255, 255, 255, 0.08)',
                border: '1px solid rgba(255, 255, 255, 0.15)',
                color: '#cbd5e1',
                fontSize: '0.85rem',
                cursor: 'pointer',
              }}
            >
              Apenas Concluir
            </button>
            <button
              type="button"
              onClick={handleConfirmar}
              disabled={salvando}
              style={{
                padding: '10px 20px',
                borderRadius: '10px',
                background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                border: 'none',
                color: '#fff',
                fontSize: '0.9rem',
                fontWeight: 800,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                boxShadow: '0 4px 15px rgba(16, 185, 129, 0.4)',
              }}
            >
              {salvando ? 'Processando...' : '✓ Pré-Agendar Retorno & Enviar WhatsApp'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
