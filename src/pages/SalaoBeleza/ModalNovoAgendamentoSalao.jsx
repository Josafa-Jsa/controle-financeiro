// src/pages/SalaoBeleza/ModalNovoAgendamentoSalao.jsx
import React, { useState, useEffect, useMemo } from 'react';
import { toast } from 'react-toastify';
import {
  listarServicos,
  listarProfissionais,
  validarDisponibilidade,
  obterHorariosDisponiveis,
  salvarAgendamento,
  excluirAgendamento,
  formatarMensagemWhatsappConfirmacao,
  obterConfiguracaoSalao,
  filtrarServicosPorRamosLiberados,
} from '../../services/salaoBelezaService';
import { enviarMensagemWhatsAppReal } from '../../services/whatsappWebService';
import ModalConfirmacaoSalao from './ModalConfirmacaoSalao';

export default function ModalNovoAgendamentoSalao({
  isOpen,
  onClose,
  onSucesso,
  agendamentoEdicao = null,
  salaoId = null,
  ramosLiberados = null,
  servicosDisponiveis = null,
}) {
  const configSalao = obterConfiguracaoSalao(salaoId);
  const servicosRaw = servicosDisponiveis || listarServicos(salaoId);
  const servicos = useMemo(() => {
    if (ramosLiberados && Array.isArray(ramosLiberados) && ramosLiberados.length > 0) {
      return filtrarServicosPorRamosLiberados(servicosRaw, ramosLiberados);
    }
    return servicosRaw;
  }, [servicosRaw, ramosLiberados]);

  const profissionais = useMemo(() => {
    return (listarProfissionais(salaoId) || []).filter((p) => p.ativo);
  }, [salaoId]);

  const hojeStr = new Date().toISOString().slice(0, 10);

  // Campos do Formulário
  const [clienteNome, setClienteNome] = useState('');
  const [clienteTelefone, setClienteTelefone] = useState('');
  const [servicoId, setServicoId] = useState(servicos[0]?.id || '');
  const [profissionalId, setProfissionalId] = useState(profissionais[0]?.id || '');
  const [data, setData] = useState(hojeStr);
  const [horario, setHorario] = useState('14:00');
  const [observacoes, setObservacoes] = useState('');
  const [status, setStatus] = useState('confirmado');
  const [enviarWpp, setEnviarWpp] = useState(true);

  // Campos de Edição de Valor e Condição Comercial (Promoção / Combo)
  const [valorEditado, setValorEditado] = useState('');
  const [tipoOferta, setTipoOferta] = useState('normal'); // 'normal' | 'promocao' | 'oferta' | 'combo'
  const [descricaoOferta, setDescricaoOferta] = useState('');

  // Horários disponíveis sugeridos
  const [horariosSugeridos, setHorariosSugeridos] = useState([]);
  const [statusDisponibilidade, setStatusDisponibilidade] = useState({ disponivel: true });

  // Modais de confirmação interna
  const [modalConfirmarCancelamento, setModalConfirmarCancelamento] = useState(false);
  const [modalConfirmarExclusao, setModalConfirmarExclusao] = useState(false);

  const servicoAtual = servicos.find((s) => s.id === servicoId) || servicos[0];
  const profissionalAtual = profissionais.find((p) => p.id === profissionalId) || profissionais[0];

  // Função auxiliar para calcular o valor sugerido de um serviço
  const obterValorSugeridoServico = (srv) => {
    if (!srv) return '0.00';
    if (srv.tipoOferta && srv.tipoOferta !== 'normal' && srv.valorPromocional && Number(srv.valorPromocional) > 0) {
      return Number(srv.valorPromocional).toFixed(2);
    }
    return Number(srv.valor || 0).toFixed(2);
  };

  // Inicializa com dados de edição ou limpos
  useEffect(() => {
    if (isOpen) {
      if (agendamentoEdicao) {
        setClienteNome(agendamentoEdicao.clienteNome || '');
        setClienteTelefone(agendamentoEdicao.clienteTelefone || '');
        setServicoId(agendamentoEdicao.servicoId || servicos[0]?.id || '');
        setProfissionalId(agendamentoEdicao.profissionalId || profissionais[0]?.id || '');
        setData(agendamentoEdicao.data || hojeStr);
        setHorario(agendamentoEdicao.horario || '14:00');
        setObservacoes(agendamentoEdicao.observacoes || '');
        setStatus(agendamentoEdicao.status || 'confirmado');
        setValorEditado(agendamentoEdicao.valor !== undefined ? String(agendamentoEdicao.valor) : '0.00');
        setTipoOferta(agendamentoEdicao.tipoOferta || 'normal');
        setDescricaoOferta(agendamentoEdicao.descricaoOferta || '');
      } else {
        const primeiroServico = servicos[0] || null;
        setClienteNome('');
        setClienteTelefone('');
        setServicoId(primeiroServico?.id || '');
        setProfissionalId(profissionais[0]?.id || '');
        setData(hojeStr);
        setHorario('14:00');
        setObservacoes('');
        setStatus('confirmado');
        setValorEditado(obterValorSugeridoServico(primeiroServico));
        setTipoOferta(primeiroServico?.tipoOferta || 'normal');
        setDescricaoOferta(primeiroServico?.descricaoOferta || '');
      }
    }
  }, [isOpen, agendamentoEdicao]);

  // Handler de mudança de serviço
  const handleSelecionarServico = (novoServicoId) => {
    setServicoId(novoServicoId);
    const srv = servicos.find((s) => s.id === novoServicoId);
    if (srv) {
      setValorEditado(obterValorSugeridoServico(srv));
      setTipoOferta(srv.tipoOferta || 'normal');
      setDescricaoOferta(srv.descricaoOferta || '');
    }
  };

  // Atualiza horários sugeridos e validação ao mudar serviço, profissional, data ou horário
  useEffect(() => {
    if (!isOpen || !data || !servicoAtual) return;

    const livres = obterHorariosDisponiveis(null, data, servicoAtual.duracaoMinutos, profissionalId);
    setHorariosSugeridos(livres);

    if (horario) {
      const checagem = validarDisponibilidade(
        null,
        data,
        horario,
        servicoAtual.duracaoMinutos,
        profissionalId,
        agendamentoEdicao?.id
      );
      setStatusDisponibilidade(checagem);
    }
  }, [isOpen, data, servicoId, profissionalId, horario]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!clienteNome.trim()) {
      toast.warn('⚠️ Informe o nome do cliente.');
      return;
    }
    if (!clienteTelefone.trim()) {
      toast.warn('⚠️ Informe o telefone/WhatsApp do cliente.');
      return;
    }

    if (!statusDisponibilidade.disponivel) {
      toast.error(`❌ Conflito de agenda: ${statusDisponibilidade.motivo}`);
      return;
    }

    const valorFinalNum = Number(String(valorEditado).replace(',', '.')) || 0;

    const payload = {
      ...(agendamentoEdicao || {}),
      clienteNome: clienteNome.trim(),
      clienteTelefone: clienteTelefone.trim(),
      servicoId: servicoAtual.id,
      servicoNome: servicoAtual.nome,
      profissionalId: profissionalAtual.id,
      profissionalNome: profissionalAtual.nome,
      data,
      horario,
      duracaoMinutos: servicoAtual.duracaoMinutos,
      valor: valorFinalNum,
      tipoOferta,
      descricaoOferta: descricaoOferta.trim(),
      status: status || agendamentoEdicao?.status || 'confirmado',
      origem: agendamentoEdicao?.origem || 'manual',
      observacoes: observacoes.trim(),
    };

    try {
      const salvo = salvarAgendamento(payload, salaoId);

      // Dispara confirmação no WhatsApp caso selecionado
      if (enviarWpp && clienteTelefone) {
        const textoMsg = formatarMensagemWhatsappConfirmacao(salvo, configSalao);
        try {
          await enviarMensagemWhatsAppReal(clienteTelefone, textoMsg);
          toast.success(`📲 Confirmação enviada no WhatsApp de ${clienteNome}!`);
        } catch (errWpp) {
          console.warn('Envio direto WhatsApp em fallback manual:', errWpp);
        }
      }

      toast.success(`✨ Agendamento de ${clienteNome} atualizado com sucesso!`);
      if (onSucesso) onSucesso(salvo);
      onClose();
    } catch (err) {
      console.error(err);
      toast.error('❌ Erro ao salvar agendamento.');
    }
  };

  const handleCancelarAgendamento = () => {
    if (!agendamentoEdicao?.id) return;
    setModalConfirmarCancelamento(true);
  };

  const executarCancelamento = () => {
    const salvo = salvarAgendamento({
      ...agendamentoEdicao,
      status: 'cancelado',
      observacoes: (observacoes ? observacoes + ' • ' : '') + `[Cancelado em ${new Date().toLocaleDateString('pt-BR')}]`,
    }, salaoId);
    toast.info(`🚫 Agendamento de ${clienteNome} foi cancelado.`);
    if (onSucesso) onSucesso(salvo);
    setModalConfirmarCancelamento(false);
    onClose();
  };

  const handleExcluirAgendamentoModal = () => {
    if (!agendamentoEdicao?.id) return;
    setModalConfirmarExclusao(true);
  };

  const executarExclusao = () => {
    excluirAgendamento(agendamentoEdicao.id, salaoId);
    toast.success(`🗑️ Agendamento de "${clienteNome}" excluído com sucesso!`);
    if (onSucesso) onSucesso();
    setModalConfirmarExclusao(false);
    onClose();
  };

  return (
    <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true">
      <div
        className="modal-card modal-xl"
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: '820px',
          width: '95%',
          background: '#0d131f',
          border: '1.5px solid rgba(236, 72, 153, 0.4)',
          borderRadius: '16px',
          padding: '24px 28px',
          boxShadow: '0 25px 60px rgba(0, 0, 0, 0.85), 0 0 30px rgba(236, 72, 153, 0.15)',
        }}
      >
        {/* Header do Modal */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: '1px solid #1e293b',
            paddingBottom: '16px',
            marginBottom: '18px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
              style={{
                width: '44px',
                height: '44px',
                borderRadius: '12px',
                background: 'linear-gradient(135deg, #ec4899 0%, #a855f7 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '22px',
              }}
            >
              📅
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800, color: '#ffffff' }}>
                {agendamentoEdicao ? 'Editar Agendamento' : 'Novo Agendamento no Salão'}
              </h2>
              <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: '#94a3b8' }}>
                {configSalao.nomeSalao} • Validação inteligente de disponibilidade em tempo real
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

        {/* Formulário */}
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Linha 1: Dados do Cliente */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '14px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                👤 Nome do Cliente: *
              </label>
              <input
                type="text"
                required
                placeholder="Ex: Mariana Silveira"
                value={clienteNome}
                onChange={(e) => setClienteNome(e.target.value)}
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
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                📱 WhatsApp do Cliente: *
              </label>
              <input
                type="text"
                required
                placeholder="(66) 99999-0000"
                value={clienteTelefone}
                onChange={(e) => setClienteTelefone(e.target.value)}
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
              />
            </div>
          </div>

          {/* Linha 2: Serviço e Profissional */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '14px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                ✂️ Procedimento / Combo / Especialidade: *
              </label>
              <select
                value={servicoId}
                onChange={(e) => handleSelecionarServico(e.target.value)}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  background: '#1e293b',
                  border: '1px solid #334155',
                  borderRadius: '8px',
                  color: '#f8fafc',
                  fontSize: '13px',
                  boxSizing: 'border-box',
                }}
              >
                {servicos.map((s) => {
                  const tagOferta =
                    s.tipoOferta === 'combo'
                      ? '🎁 [COMBO] '
                      : s.tipoOferta === 'promocao'
                      ? '🎉 [PROMO] '
                      : s.tipoOferta === 'oferta'
                      ? '🔥 [OFERTA] '
                      : '';
                  const precoTexto =
                    s.tipoOferta !== 'normal' && s.valorPromocional
                      ? `R$ ${Number(s.valorPromocional).toFixed(2).replace('.', ',')} (De R$ ${Number(s.valor || 0).toFixed(2).replace('.', ',')})`
                      : `R$ ${Number(s.valor || 0).toFixed(2).replace('.', ',')}`;

                  return (
                    <option key={s.id} value={s.id}>
                      {tagOferta}{s.nome} ({s.duracaoMinutos} min) — {precoTexto}
                    </option>
                  );
                })}
              </select>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                👩‍🎨 Profissional Atendente: *
              </label>
              <select
                value={profissionalId}
                onChange={(e) => setProfissionalId(e.target.value)}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  background: '#1e293b',
                  border: '1px solid #334155',
                  borderRadius: '8px',
                  color: '#f8fafc',
                  fontSize: '13px',
                  boxSizing: 'border-box',
                }}
              >
                {profissionais.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.avatar} {p.nome} ({p.especialidade})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Linha 3: CONDIÇÃO COMERCIAL & VALOR DO ATENDIMENTO (TOTALMENTE EDITÁVEL) */}
          <div
            style={{
              background: '#090d16',
              border: '1.5px solid #1e293b',
              borderRadius: '12px',
              padding: '14px 16px',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
              <span style={{ fontSize: '12.5px', fontWeight: 800, color: '#ffffff', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span>💰</span> Condição Comercial & Valor Cobrado:
              </span>

              {/* Botões rápidos de tipo de oferta */}
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                {[
                  { id: 'normal', label: 'Padrão', cor: '#64748b' },
                  { id: 'promocao', label: '🎉 Promoção', cor: '#ec4899' },
                  { id: 'oferta', label: '🔥 Oferta', cor: '#f59e0b' },
                  { id: 'combo', label: '🎁 Combo', cor: '#10b981' },
                ].map((item) => {
                  const sel = tipoOferta === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setTipoOferta(item.id)}
                      style={{
                        background: sel ? item.cor : '#1e293b',
                        color: sel ? '#ffffff' : '#cbd5e1',
                        border: `1px solid ${sel ? item.cor : '#334155'}`,
                        padding: '4px 9px',
                        borderRadius: '6px',
                        fontSize: '11px',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px', alignItems: 'center' }}>
              {/* Campo de Valor Editável */}
              <div>
                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 700, color: '#38bdf8', marginBottom: '4px' }}>
                  💵 Valor Cobrado no Atendimento (R$): *
                </label>
                <div style={{ position: 'relative' }}>
                  <span style={{ position: 'absolute', left: '12px', top: '10px', color: '#94a3b8', fontWeight: 800, fontSize: '13px' }}>
                    R$
                  </span>
                  <input
                    type="number"
                    step="0.01"
                    required
                    placeholder="0,00"
                    value={valorEditado}
                    onChange={(e) => setValorEditado(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '10px 12px 10px 38px',
                      background: '#1e293b',
                      border: '1.5px solid #0284c7',
                      borderRadius: '8px',
                      color: '#38bdf8',
                      fontSize: '16px',
                      fontWeight: 800,
                      boxSizing: 'border-box',
                    }}
                  />
                </div>
              </div>

              {/* Descrição da Oferta ou Desconto */}
              <div>
                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 700, color: '#cbd5e1', marginBottom: '4px' }}>
                  🏷️ Descrição / Motivo do Desconto ou Combo:
                </label>
                <input
                  type="text"
                  placeholder="Ex: Combo Cabelo+Barba / Desconto Fidelidade / Terça Maluca"
                  value={descricaoOferta}
                  onChange={(e) => setDescricaoOferta(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    background: '#1e293b',
                    border: '1px solid #334155',
                    borderRadius: '8px',
                    color: '#f8fafc',
                    fontSize: '12.5px',
                    boxSizing: 'border-box',
                  }}
                />
              </div>
            </div>

            {/* Comparativo de Economia e Valor de Tabela */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', fontSize: '11.5px', color: '#94a3b8' }}>
              <span>
                Preço de tabela original: <strong style={{ color: '#f8fafc' }}>R$ {Number(servicoAtual?.valor || 0).toFixed(2).replace('.', ',')}</strong>
              </span>

              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                {Number(valorEditado) !== Number(servicoAtual?.valor) && (
                  <span
                    style={{
                      background: Number(valorEditado) < Number(servicoAtual?.valor) ? 'rgba(16, 185, 129, 0.15)' : 'rgba(56, 189, 248, 0.15)',
                      color: Number(valorEditado) < Number(servicoAtual?.valor) ? '#34d399' : '#38bdf8',
                      border: '1px solid rgba(16, 185, 129, 0.3)',
                      padding: '2px 8px',
                      borderRadius: '4px',
                      fontWeight: 700,
                    }}
                  >
                    {Number(valorEditado) < Number(servicoAtual?.valor)
                      ? `🎉 Economia de R$ ${(Number(servicoAtual?.valor) - Number(valorEditado)).toFixed(2).replace('.', ',')}`
                      : '✏️ Valor Customizado'}
                  </span>
                )}

                {/* Botão de reset para valor padrão */}
                <button
                  type="button"
                  onClick={() => setValorEditado(Number(servicoAtual?.valor || 0).toFixed(2))}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: '#38bdf8',
                    textDecoration: 'underline',
                    fontSize: '11px',
                    cursor: 'pointer',
                    padding: 0,
                  }}
                >
                  Restaurar valor de tabela
                </button>
              </div>
            </div>
          </div>

          {/* Linha 4: Data e Horário com Validação em Tempo Real */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                📅 Data do Agendamento: *
              </label>
              <input
                type="date"
                required
                value={data}
                onChange={(e) => setData(e.target.value)}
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
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                ⏰ Horário: *
              </label>
              <input
                type="time"
                required
                value={horario}
                onChange={(e) => setHorario(e.target.value)}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  background: '#1e293b',
                  border: `1px solid ${statusDisponibilidade.disponivel ? '#10b981' : '#ef4444'}`,
                  borderRadius: '8px',
                  color: '#f8fafc',
                  fontSize: '13.5px',
                  boxSizing: 'border-box',
                }}
              />
            </div>
          </div>

          {/* Feedback de Disponibilidade */}
          <div
            style={{
              padding: '10px 14px',
              borderRadius: '8px',
              background: statusDisponibilidade.disponivel ? 'rgba(16, 185, 129, 0.12)' : 'rgba(239, 68, 68, 0.12)',
              border: `1px solid ${statusDisponibilidade.disponivel ? 'rgba(16, 185, 129, 0.3)' : 'rgba(239, 68, 68, 0.3)'}`,
              fontSize: '12.5px',
              color: statusDisponibilidade.disponivel ? '#34d399' : '#f87171',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <span>{statusDisponibilidade.disponivel ? '✅' : '⚠️'}</span>
            <span>
              {statusDisponibilidade.disponivel
                ? `Horário disponível! ${profissionalAtual?.nome} está livre das ${horario} até ${(function () {
                    const [h, m] = horario.split(':').map(Number);
                    const total = h * 60 + m + (servicoAtual?.duracaoMinutos || 30);
                    const fH = String(Math.floor(total / 60)).padStart(2, '0');
                    const fM = String(total % 60).padStart(2, '0');
                    return `${fH}:${fM}`;
                  })()}.`
                : statusDisponibilidade.motivo}
            </span>
          </div>

          {/* Sugestões de Horários Livres */}
          {horariosSugeridos.length > 0 && (
            <div>
              <span style={{ fontSize: '11px', color: '#94a3b8', display: 'block', marginBottom: '6px', fontWeight: 600 }}>
                💡 Ou selecione um horário livre na agenda de hoje:
              </span>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                {horariosSugeridos.slice(0, 8).map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => setHorario(h)}
                    style={{
                      background: horario === h ? '#ec4899' : '#1e293b',
                      color: '#ffffff',
                      border: `1px solid ${horario === h ? '#f472b6' : '#334155'}`,
                      borderRadius: '6px',
                      padding: '4px 10px',
                      fontSize: '12px',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    {h}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Observações e Status */}
          <div style={{ display: 'grid', gridTemplateColumns: agendamentoEdicao ? '2fr 1fr' : '1fr', gap: '14px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                📝 Observações ou Preferências do Cliente:
              </label>
              <input
                type="text"
                placeholder="Ex: Cliente tem alergia a esmalte com tolueno / Quer café sem açúcar..."
                value={observacoes}
                onChange={(e) => setObservacoes(e.target.value)}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  background: '#1e293b',
                  border: '1px solid #334155',
                  borderRadius: '8px',
                  color: '#f8fafc',
                  fontSize: '13px',
                  boxSizing: 'border-box',
                }}
              />
            </div>

            {agendamentoEdicao && (
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                  📌 Status do Agendamento:
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    background: '#1e293b',
                    border: '1px solid #334155',
                    borderRadius: '8px',
                    color: '#f8fafc',
                    fontSize: '13px',
                    boxSizing: 'border-box',
                  }}
                >
                  <option value="confirmado">Confirmado</option>
                  <option value="pendente">Pendente</option>
                  <option value="concluido">Concluído</option>
                  <option value="cancelado">Cancelado</option>
                </select>
              </div>
            )}
          </div>

          {/* Opção WhatsApp */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              background: 'rgba(16, 185, 129, 0.08)',
              padding: '10px 14px',
              borderRadius: '8px',
              border: '1px solid rgba(16, 185, 129, 0.25)',
            }}
          >
            <input
              type="checkbox"
              id="chkEnviarWpp"
              checked={enviarWpp}
              onChange={(e) => setEnviarWpp(e.target.checked)}
              style={{ width: '16px', height: '16px', cursor: 'pointer', accentColor: '#10b981' }}
            />
            <label htmlFor="chkEnviarWpp" style={{ fontSize: '12.5px', color: '#e2e8f0', cursor: 'pointer', fontWeight: 600 }}>
              📲 Enviar mensagem de confirmação instantânea no WhatsApp do cliente ao salvar
            </label>
          </div>

          {/* Ações */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '12px',
              borderTop: '1px solid #1e293b',
              paddingTop: '16px',
              marginTop: '4px',
              flexWrap: 'wrap',
            }}
          >
            {agendamentoEdicao ? (
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={handleCancelarAgendamento}
                  style={{
                    background: 'rgba(245, 158, 11, 0.12)',
                    color: '#fbbf24',
                    border: '1px solid rgba(245, 158, 11, 0.35)',
                    padding: '9px 14px',
                    borderRadius: '8px',
                    fontSize: '13px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                  title="Marcar status como cancelado"
                >
                  <span>🚫</span> Cancelar Agendamento
                </button>

                <button
                  type="button"
                  onClick={handleExcluirAgendamentoModal}
                  style={{
                    background: 'rgba(239, 68, 68, 0.15)',
                    color: '#f87171',
                    border: '1px solid rgba(239, 68, 68, 0.35)',
                    padding: '9px 14px',
                    borderRadius: '8px',
                    fontSize: '13px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                  title="Excluir permanentemente da agenda (sem notificar cliente)"
                >
                  <span>🗑️</span> Excluir
                </button>
              </div>
            ) : <div />}

            <div style={{ display: 'flex', gap: '10px' }}>
              <button
                type="button"
                className="btn-salao-secondary"
                onClick={onClose}
                style={{ background: '#334155' }}
              >
                Fechar
              </button>
              <button
                type="submit"
                className="btn-salao-primary"
                disabled={!statusDisponibilidade.disponivel}
                style={{
                  opacity: statusDisponibilidade.disponivel ? 1 : 0.6,
                  cursor: statusDisponibilidade.disponivel ? 'pointer' : 'not-allowed',
                }}
              >
                <span>{agendamentoEdicao ? '💾' : '✨'}</span>
                {agendamentoEdicao ? 'Salvar Alterações' : 'Salvar & Confirmar'}
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* Modal de Confirmação Nativo do Sistema: Cancelamento */}
      <ModalConfirmacaoSalao
        isOpen={modalConfirmarCancelamento}
        onClose={() => setModalConfirmarCancelamento(false)}
        onConfirmar={executarCancelamento}
        titulo="Cancelar Agendamento"
        mensagem={`Deseja realmente CANCELAR o agendamento de "${clienteNome}"? O horário será liberado para novos atendimentos na agenda.`}
        tipo="perigo"
        icone="🚫"
        textoConfirmar="Sim, Cancelar Agendamento"
        textoCancelar="Voltar"
      />

      {/* Modal de Confirmação Nativo do Sistema: Exclusão */}
      <ModalConfirmacaoSalao
        isOpen={modalConfirmarExclusao}
        onClose={() => setModalConfirmarExclusao(false)}
        onConfirmar={executarExclusao}
        titulo="Excluir Agendamento"
        mensagem={`Deseja realmente EXCLUIR o agendamento de "${clienteNome}" permanentemente da agenda? Nenhuma mensagem ou notificação será enviada ao cliente.`}
        tipo="perigo"
        icone="🗑️"
        textoConfirmar="Sim, Excluir"
        textoCancelar="Voltar"
      />
    </div>
  );
}
