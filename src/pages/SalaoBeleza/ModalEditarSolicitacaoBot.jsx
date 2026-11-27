// src/pages/SalaoBeleza/ModalEditarSolicitacaoBot.jsx
import React, { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import {
  obterConfiguracaoSalao,
  obterHorariosDisponiveis,
  aprovarSolicitacaoBot,
  formatarMensagemWhatsappConfirmacaoAprovacao,
} from '../../services/salaoBelezaService';
import { enviarMensagemWhatsAppReal } from '../../services/whatsappWebService';

export default function ModalEditarSolicitacaoBot({
  isOpen,
  onClose,
  solicitacao,
  onAprovado,
  configSalao,
}) {
  if (!isOpen || !solicitacao) return null;

  const cfg = configSalao || obterConfiguracaoSalao();

  const [dataSelecionada, setDataSelecionada] = useState(solicitacao.data || '');
  const [horarioSelecionado, setHorarioSelecionado] = useState(solicitacao.horario || '14:00');
  const [horariosDisponiveis, setHorariosDisponiveis] = useState([]);
  const [enviandoWpp, setEnviandoWpp] = useState(false);

  // Carrega horários livres do profissional naquela data
  useEffect(() => {
    if (solicitacao && dataSelecionada) {
      const livres = obterHorariosDisponiveis(
        solicitacao.salaoId,
        dataSelecionada,
        solicitacao.duracaoMinutos || 30,
        solicitacao.profissionalId
      );
      setHorariosDisponiveis(livres);
    }
  }, [solicitacao, dataSelecionada]);

  // Checa se profissional alterou a data ou horário em relação ao que o cliente pediu no WhatsApp
  const houveMudanca =
    dataSelecionada !== solicitacao.data || horarioSelecionado !== solicitacao.horario;

  const handleConfirmar = async () => {
    if (!dataSelecionada || !horarioSelecionado) {
      toast.warn('⚠️ Selecione a data e o horário para o agendamento.');
      return;
    }

    try {
      setEnviandoWpp(true);
      const resultado = aprovarSolicitacaoBot(solicitacao.id, dataSelecionada, horarioSelecionado);

      if (resultado && resultado.agendamento) {
        // Dispara ou gera link no WhatsApp com a configuração mais recente do salão
        const cfgAtual = configSalao || obterConfiguracaoSalao();
        const textoMsg = formatarMensagemWhatsappConfirmacaoAprovacao(
          resultado.agendamento,
          cfgAtual,
          resultado.houveAlteracao
        );

        try {
          await enviarMensagemWhatsAppReal(solicitacao.clienteTelefone, textoMsg);
          toast.success(
            resultado.houveAlteracao
              ? `✅ Horário ajustado para ${dataSelecionada} às ${horarioSelecionado} e notificado no WhatsApp de ${solicitacao.clienteNome}!`
              : `✅ Solicitação de ${solicitacao.clienteNome} aprovada com sucesso!`
          );
        } catch (e) {
          const telDigitos = (solicitacao.clienteTelefone || '').replace(/\D/g, '');
          const link = `https://wa.me/55${telDigitos}?text=${encodeURIComponent(textoMsg)}`;
          window.open(link, '_blank');
          toast.info('📱 Abrindo WhatsApp para enviar a confirmação oficial ao cliente...');
        }

        if (onAprovado) onAprovado(resultado.agendamento);
        onClose();
      }
    } catch (err) {
      console.error(err);
      toast.error('Erro ao aprovar solicitação.');
    } finally {
      setEnviandoWpp(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true">
      <div
        className="modal-card"
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: '620px',
          width: '95%',
          background: '#0d131f',
          border: '1.5px solid rgba(168, 85, 247, 0.45)',
          borderRadius: '16px',
          padding: '24px 26px',
          boxShadow: '0 25px 60px rgba(0, 0, 0, 0.85)',
        }}
      >
        {/* Cabeçalho */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: '1px solid #1e293b',
            paddingBottom: '14px',
            marginBottom: '16px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
              style={{
                width: '42px',
                height: '42px',
                borderRadius: '12px',
                background: 'linear-gradient(135deg, #a855f7 0%, #ec4899 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '20px',
              }}
            >
              🤖
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 800, color: '#ffffff' }}>
                Validar / Editar Horário do Cliente
              </h2>
              <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: '#94a3b8' }}>
                Solicitação recebida via Robô WhatsApp de Agendamento Autônomo
              </p>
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
              padding: '4px 8px',
            }}
          >
            ✕
          </button>
        </div>

        {/* Card Informativo com a Solicitação do Cliente */}
        <div
          style={{
            background: 'rgba(168, 85, 247, 0.1)',
            border: '1px solid rgba(168, 85, 247, 0.3)',
            borderRadius: '12px',
            padding: '14px 16px',
            marginBottom: '18px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <span style={{ fontSize: '11px', textTransform: 'uppercase', color: '#c084fc', fontWeight: 800 }}>
                Cliente em Atendimento com o Bot
              </span>
              <h3 style={{ margin: '2px 0', fontSize: '16px', color: '#f8fafc', fontWeight: 800 }}>
                {solicitacao.clienteNome}
              </h3>
              <span style={{ fontSize: '12.5px', color: '#94a3b8' }}>
                📱 {solicitacao.clienteTelefone} • ✂️ {solicitacao.servicoNome} • 👩‍🎨 {solicitacao.profissionalNome}
              </span>
            </div>
            <div style={{ textAlign: 'right' }}>
              <span style={{ fontSize: '11px', color: '#64748b', display: 'block' }}>Valor Solicitado</span>
              <strong style={{ fontSize: '16px', color: '#34d399' }}>
                R$ {Number(solicitacao.valor || 0).toFixed(2).replace('.', ',')}
              </strong>
            </div>
          </div>

          <div
            style={{
              marginTop: '10px',
              padding: '8px 12px',
              background: '#0f172a',
              borderRadius: '8px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              fontSize: '12px',
            }}
          >
            <span style={{ color: '#cbd5e1' }}>
              Horário pedido pelo cliente: <strong>{solicitacao.data} às {solicitacao.horario}</strong>
            </span>
            <span style={{ color: '#f59e0b', fontWeight: 700 }}>Aguardando Sua Validação</span>
          </div>
        </div>

        {/* Formulário de Ajuste de Data e Horário */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                📅 Data do Agendamento:
              </label>
              <input
                type="date"
                value={dataSelecionada}
                onChange={(e) => setDataSelecionada(e.target.value)}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  background: '#1e293b',
                  border: '1px solid #334155',
                  borderRadius: '8px',
                  color: '#f8fafc',
                  fontSize: '13px',
                  fontWeight: 700,
                  boxSizing: 'border-box',
                }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                ⏰ Horário Definido:
              </label>
              <input
                type="time"
                value={horarioSelecionado}
                onChange={(e) => setHorarioSelecionado(e.target.value)}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  background: '#1e293b',
                  border: '1px solid #334155',
                  borderRadius: '8px',
                  color: '#f8fafc',
                  fontSize: '13px',
                  fontWeight: 700,
                  boxSizing: 'border-box',
                }}
              />
            </div>
          </div>

          {/* Sugestões de Horários Livres na Agenda */}
          <div>
            <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 700, color: '#94a3b8', marginBottom: '6px' }}>
              ⚡ Horários livres na agenda do profissional nesta data:
            </label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {horariosDisponiveis.length === 0 ? (
                <span style={{ fontSize: '11px', color: '#64748b' }}>Nenhum horário livre listado ou dia fora do expediente.</span>
              ) : (
                horariosDisponiveis.map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => setHorarioSelecionado(h)}
                    style={{
                      background: horarioSelecionado === h ? 'linear-gradient(135deg, #a855f7 0%, #ec4899 100%)' : '#1e293b',
                      color: '#ffffff',
                      border: horarioSelecionado === h ? '1px solid #c084fc' : '1px solid #334155',
                      borderRadius: '6px',
                      padding: '5px 10px',
                      fontSize: '12px',
                      fontWeight: 700,
                      cursor: 'pointer',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    {h}
                  </button>
                ))
              )}
            </div>
          </div>

          {/* Feedback Visual de Alteração */}
          {houveMudanca && (
            <div
              style={{
                background: 'rgba(245, 158, 11, 0.12)',
                border: '1px solid rgba(245, 158, 11, 0.35)',
                borderRadius: '8px',
                padding: '10px 14px',
                fontSize: '12px',
                color: '#fbbf24',
              }}
            >
              ✏️ <strong>Horário Modificado:</strong> Ao confirmar, o sistema enviará uma mensagem automática ao WhatsApp do cliente informando o novo dia e horário ajustado pela sua equipe.
            </div>
          )}

          {/* Botões de Ação */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'flex-end',
              gap: '10px',
              borderTop: '1px solid #1e293b',
              paddingTop: '16px',
              marginTop: '6px',
            }}
          >
            <button
              type="button"
              className="btn-salao-secondary"
              onClick={onClose}
              disabled={enviandoWpp}
              style={{ background: '#334155' }}
            >
              Cancelar
            </button>

            <button
              type="button"
              className="btn-salao-primary"
              onClick={handleConfirmar}
              disabled={enviandoWpp}
              style={{
                background: houveMudanca
                  ? 'linear-gradient(135deg, #f59e0b 0%, #ea580c 100%)'
                  : 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
              }}
            >
              <span>{enviandoWpp ? '⏳' : '✅'}</span>
              {houveMudanca ? 'Salvar Novo Horário & Confirmar' : 'Aceitar Horário & Confirmar'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
