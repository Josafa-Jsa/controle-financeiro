// src/pages/SalaoBeleza/ModalAgendamentoOnlineBio.jsx
/**
 * PÁGINA / MODAL DE AGENDAMENTO ONLINE - LINK NA BIO LASH DESIGN
 * Interface pública moderna, responsiva (mobile-first) para a cliente agendar
 * seu procedimento de cílios, escolher profissional e efetuar o sinal Pix contra no-show.
 * JSA Soluções Tecnológicas © 2026
 */

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { toast } from 'react-toastify';
import {
  listarServicos,
  listarProfissionais,
  salvarAgendamento,
  gerarPayloadPixCopiaECola,
  SERVICOS_PADRAO_LASH,
  SERVICOS_PADRAO_BOTOX,
  SERVICOS_PADRAO_BARBEARIA,
  SERVICOS_PADRAO_NAILS,
  SERVICOS_PADRAO_CABELO,
  SERVICOS_PADRAO_SPA,
  filtrarServicosPorRamosLiberados,
  obterRamosLiberadosSalao,
} from '../../services/salaoBelezaService';

export default function ModalAgendamentoOnlineBio({
  isOpen,
  onClose,
  salaoId,
  salao,
  configSalao,
  ramosLiberados = null,
}) {
  const [servicos, setServicos] = useState([]);
  const [profissionais, setProfissionais] = useState([]);

  // Ramos ativos para o salão (com fallback para config ou salão)
  const ramosAtivos = useMemo(() => {
    if (ramosLiberados && Array.isArray(ramosLiberados) && ramosLiberados.length > 0) {
      return ramosLiberados;
    }
    if (configSalao?.ramosAtivos && Array.isArray(configSalao.ramosAtivos) && configSalao.ramosAtivos.length > 0) {
      return configSalao.ramosAtivos;
    }
    if (salao?.ramosAtivos && Array.isArray(salao.ramosAtivos) && salao.ramosAtivos.length > 0) {
      return salao.ramosAtivos;
    }
    return obterRamosLiberadosSalao(salaoId);
  }, [ramosLiberados, configSalao, salao, salaoId]);

  // Identidade do Ramo Principal
  const ehUnicoRamo = ramosAtivos.length === 1;
  const ramoPrincipal = ramosAtivos[0] || 'cilios';

  const dadosIdentidadeRamo = useMemo(() => {
    if (ehUnicoRamo) {
      if (ramoPrincipal === 'cilios') {
        return {
          icone: '👁️',
          subtitulo: 'Agendamento Online de Extensão de Cílios & Lash Design',
          tituloEtapa1: '1. Escolha a sua Técnica de Cílios:',
          gradiente: 'linear-gradient(135deg, #ec4899 0%, #8b5cf6 100%)',
          corDestaque: '#ec4899',
          corDestaqueClara: '#f472b6',
          profPadraoNome: 'Lash Designer Master',
          profPadraoEsp: 'Master em Extensão de Cílios & Mapping',
        };
      }
      if (ramoPrincipal === 'barbearia') {
        return {
          icone: '💈',
          subtitulo: 'Agendamento Online de Barbearia, Fade & Barboterapia',
          tituloEtapa1: '1. Escolha o seu Corte / Barba:',
          gradiente: 'linear-gradient(135deg, #0284c7 0%, #38bdf8 100%)',
          corDestaque: '#38bdf8',
          corDestaqueClara: '#7dd3fc',
          profPadraoNome: 'Barbeiro Master',
          profPadraoEsp: 'Especialista em Fade & Barboterapia',
        };
      }
      if (ramoPrincipal === 'esmaltacao') {
        return {
          icone: '💅',
          subtitulo: 'Agendamento Online de Nails Designer & Esmaltação',
          tituloEtapa1: '1. Escolha o seu Procedimento de Unhas:',
          gradiente: 'linear-gradient(135deg, #d97706 0%, #f59e0b 100%)',
          corDestaque: '#f59e0b',
          corDestaqueClara: '#fbbf24',
          profPadraoNome: 'Nail Designer Master',
          profPadraoEsp: 'Especialista em Fibra de Vidro & Gel',
        };
      }
      if (ramoPrincipal === 'botox') {
        return {
          icone: '💉',
          subtitulo: 'Agendamento Online de Procedimentos Estéticos & Harmonização',
          tituloEtapa1: '1. Escolha o seu Procedimento Facial:',
          gradiente: 'linear-gradient(135deg, #7c3aed 0%, #a855f7 100%)',
          corDestaque: '#8b5cf6',
          corDestaqueClara: '#c4b5fd',
          profPadraoNome: 'Biomédica Esteta Master',
          profPadraoEsp: 'Especialista em Toxina Botulínica & Bioestimuladores',
        };
      }
      if (ramoPrincipal === 'cabelo') {
        return {
          icone: '💇‍♀️',
          subtitulo: 'Agendamento Online de Cabelo, Mechas & Tratamento Capilar',
          tituloEtapa1: '1. Escolha o seu Procedimento Capilar:',
          gradiente: 'linear-gradient(135deg, #ec4899 0%, #db2777 100%)',
          corDestaque: '#ec4899',
          corDestaqueClara: '#f472b6',
          profPadraoNome: 'Hair Stylist Master',
          profPadraoEsp: 'Especialista em Mechas & Cronograma Capilar',
        };
      }
      if (ramoPrincipal === 'spa') {
        return {
          icone: '🧖‍♀️',
          subtitulo: 'Agendamento Online de Spa, Massoterapia & Bem-Estar',
          tituloEtapa1: '1. Escolha a sua Sessão de Spa ou Massagem:',
          gradiente: 'linear-gradient(135deg, #059669 0%, #10b981 100%)',
          corDestaque: '#10b981',
          corDestaqueClara: '#34d399',
          profPadraoNome: 'Terapeuta Spa Master',
          profPadraoEsp: 'Especialista em Massoterapia & Relaxamento',
        };
      }
    }
    return {
      icone: '🌸',
      subtitulo: 'Agendamento Online • Beleza & Estética Especializada',
      tituloEtapa1: '1. Escolha o seu Procedimento:',
      gradiente: 'linear-gradient(135deg, #ec4899 0%, #8b5cf6 100%)',
      corDestaque: '#ec4899',
      corDestaqueClara: '#f472b6',
      profPadraoNome: 'Profissional Master',
      profPadraoEsp: 'Especialista em Beleza & Estética',
    };
  }, [ehUnicoRamo, ramoPrincipal]);

  // Procedimentos garantidos para exibição imediata
  const listaExibir = useMemo(() => {
    if (servicos && servicos.length > 0) return servicos;
    if (ramosAtivos.includes('cilios')) return SERVICOS_PADRAO_LASH;
    if (ramosAtivos.includes('barbearia')) return SERVICOS_PADRAO_BARBEARIA;
    if (ramosAtivos.includes('esmaltacao')) return SERVICOS_PADRAO_NAILS;
    if (ramosAtivos.includes('botox')) return SERVICOS_PADRAO_BOTOX;
    if (ramosAtivos.includes('cabelo')) return SERVICOS_PADRAO_CABELO;
    if (ramosAtivos.includes('spa')) return SERVICOS_PADRAO_SPA;
    return SERVICOS_PADRAO_LASH;
  }, [servicos, ramosAtivos]);

  // Etapa do Agendamento
  const [etapa, setEtapa] = useState(1); // 1: Procedimento | 2: Profissional & Horário | 3: Dados & Sinal Pix | 4: Sucesso

  // Seleções da Cliente
  const [servicoSelecionado, setServicoSelecionado] = useState(null);
  const [profissionalSelecionado, setProfissionalSelecionado] = useState(null);
  const [dataAgendamento, setDataAgendamento] = useState(new Date().toISOString().slice(0, 10));
  const [horarioAgendamento, setHorarioAgendamento] = useState('09:00');

  // Dados da Cliente
  const [nomeCliente, setNomeCliente] = useState('');
  const [telefoneCliente, setTelefoneCliente] = useState('');
  const [observacoesCliente, setObservacoesCliente] = useState('');

  // Sinal Pix
  const valorSinal = Number(configSalao?.taxaSinalReserva || 30.0);
  const [pixCopiaCola, setPixCopiaCola] = useState('');
  const [comprovanteAnexado, setComprovanteAnexado] = useState(null);
  const [processando, setProcessando] = useState(false);

  const prevIsOpenRef = useRef(false);
  const prevSalaoIdRef = useRef(salaoId);

  useEffect(() => {
    if (!isOpen) {
      prevIsOpenRef.current = false;
      return;
    }

    const wasOpen = prevIsOpenRef.current;
    const isNewSession = !wasOpen || prevSalaoIdRef.current !== salaoId;
    prevIsOpenRef.current = true;
    prevSalaoIdRef.current = salaoId;

    let srvs = listarServicos(salaoId) || [];
    let listaFinal = filtrarServicosPorRamosLiberados(srvs, ramosAtivos);

    // Se não encontrou procedimentos filtrados para os ramos do salão, carrega o catálogo padrão do ramo
    if (!listaFinal || listaFinal.length === 0) {
      if (ramosAtivos.includes('cilios')) {
        listaFinal = SERVICOS_PADRAO_LASH;
      } else if (ramosAtivos.includes('barbearia')) {
        listaFinal = SERVICOS_PADRAO_BARBEARIA;
      } else if (ramosAtivos.includes('esmaltacao')) {
        listaFinal = SERVICOS_PADRAO_NAILS;
      } else if (ramosAtivos.includes('botox')) {
        listaFinal = SERVICOS_PADRAO_BOTOX;
      } else if (ramosAtivos.includes('cabelo')) {
        listaFinal = SERVICOS_PADRAO_CABELO;
      } else if (ramosAtivos.includes('spa')) {
        listaFinal = SERVICOS_PADRAO_SPA;
      } else {
        listaFinal = SERVICOS_PADRAO_LASH;
      }
    }

    setServicos(listaFinal);

    let profs = listarProfissionais(salaoId) || [];
    if (!profs || profs.length === 0) {
      profs = [
        {
          id: 'prof_master_default',
          nome: configSalao?.responsavel || salao?.responsavel || configSalao?.nomeSalao || dadosIdentidadeRamo.profPadraoNome,
          especialidade: dadosIdentidadeRamo.profPadraoEsp,
          telefone: configSalao?.telefone || '(66) 99723-5560',
          avatar: dadosIdentidadeRamo.icone,
          cor: dadosIdentidadeRamo.corDestaque,
          ativo: true,
        },
      ];
    }
    setProfissionais(profs);

    // Apenas se o modal ACABOU de ser aberto ou o salão mudou
    if (isNewSession) {
      setEtapa(1);
      setServicoSelecionado(listaFinal[0] || null);
      setProfissionalSelecionado(profs[0] || null);
      setNomeCliente('');
      setTelefoneCliente('');
      setObservacoesCliente('');
      setComprovanteAnexado(null);
    } else {
      // Se já estava aberto, preserva o procedimento e profissional selecionados
      setServicoSelecionado((prev) => {
        if (!prev) return listaFinal[0] || null;
        const aindaExiste = listaFinal.find((s) => s.id === prev.id);
        return aindaExiste || prev || listaFinal[0] || null;
      });
      setProfissionalSelecionado((prev) => {
        if (!prev) return profs[0] || null;
        const aindaExiste = profs.find((p) => p.id === prev.id);
        return aindaExiste || prev || profs[0] || null;
      });
    }
  }, [isOpen, salaoId, configSalao, salao, ramosAtivos, dadosIdentidadeRamo]);

  // Chave Pix Oficial e Titular do Salão (Conforme o Nome - sem "Studio")
  const chavePixOficial = (configSalao?.chavePix || salao?.chavePix || configSalao?.cpf || salao?.cpf || configSalao?.telefone || '020.652.801-90').trim();

  const titularPixOficial = useMemo(() => {
    const raw = configSalao?.titularPix || configSalao?.responsavel || salao?.responsavel || configSalao?.nomeSalao || salao?.nome || 'Cristina Cândido';
    const norm = String(raw).toLowerCase();
    if (norm.includes('cristina') || norm.includes('candido') || norm.includes('cândido')) {
      return 'Cristina Cândido';
    }
    return String(raw).replace(/^(studio|estúdio)\s+/i, '').trim();
  }, [configSalao, salao]);

  // Configurações do Pix do Sinal (sem QR Code)
  useEffect(() => {
    if (etapa === 3) {
      const cidade = configSalao?.cidadePix || configSalao?.cidade || salao?.cidade || 'Tangará da Serra';

      const payload = gerarPayloadPixCopiaECola({
        chave: chavePixOficial,
        nomeTitular: titularPixOficial,
        cidade,
        valor: valorSinal,
        txid: `SINAL${Date.now().toString().slice(-6)}`,
      });
      setPixCopiaCola(payload);
    }
  }, [etapa, configSalao, salao, valorSinal, chavePixOficial, titularPixOficial]);

  if (!isOpen) return null;

  const nomeSalao = configSalao?.nomeSalao || salao?.nome || 'Estúdio Lash Design';

  const handleCopiarChavePix = () => {
    if (chavePixOficial) {
      navigator.clipboard.writeText(chavePixOficial);
      toast.success(`🔑 Chave PIX "${chavePixOficial}" copiada com sucesso!`);
    }
  };

  const handleCopiarPix = () => {
    if (pixCopiaCola) {
      navigator.clipboard.writeText(pixCopiaCola);
      toast.success('Chave / Código Pix Copia e Cola copiado com sucesso!');
    }
  };

  const handleFinalizarAgendamento = (e) => {
    e.preventDefault();
    if (!nomeCliente.trim() || !telefoneCliente.trim()) {
      toast.warning('Por favor, informe seu nome e WhatsApp para contato.');
      return;
    }

    setProcessando(true);
    try {
      const srv = servicoSelecionado || listaExibir[0];
      const prof = profissionalSelecionado || (profissionais.length > 0 ? profissionais[0] : null);
      const valorTotal = Number(srv?.valorPromocional || srv?.valor || 150);

      salvarAgendamento(
        {
          clienteNome: nomeCliente,
          clienteTelefone: telefoneCliente,
          servico: srv?.nome || 'Extensão de Cílios',
          servicoId: srv?.id,
          profissional: prof?.nome || 'Qualquer Lash Designer',
          data: dataAgendamento,
          horario: horarioAgendamento,
          valor: valorTotal,
          sinalPago: Boolean(comprovanteAnexado),
          valorSinal: valorSinal,
          origem: 'link_na_bio_online',
          observacoes: observacoesCliente ? `${observacoesCliente} [Agendado Online via Link na Bio]` : '[Agendado Online via Link na Bio]',
          status: 'agendado',
        },
        salaoId
      );

      setEtapa(4); // Tela de Sucesso
      toast.success('Agendamento enviado com sucesso!');
    } catch (err) {
      console.error('Erro ao salvar agendamento online:', err);
      toast.error('Erro ao processar agendamento. Tente novamente.');
    } finally {
      setProcessando(false);
    }
  };

  return (
    <div
      className="modal-overlay"
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(5, 7, 15, 0.92)',
        backdropFilter: 'blur(10px)',
        zIndex: 10000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '12px',
      }}
    >
      <div
        className="modal-container dark-neon-card"
        style={{
          width: '100%',
          maxWidth: '560px',
          maxHeight: '94vh',
          background: 'linear-gradient(155deg, #0d1222 0%, #171f38 100%)',
          borderRadius: '24px',
          border: '1.5px solid rgba(236, 72, 153, 0.45)',
          boxShadow: '0 25px 60px rgba(0, 0, 0, 0.9), 0 0 35px rgba(236, 72, 153, 0.25)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          animation: 'fadeInUp 0.25s ease-out',
        }}
      >
        {/* Cabeçalho "Link na Bio" */}
        <div
          style={{
            padding: '20px 24px 16px 24px',
            borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
            background: 'linear-gradient(180deg, rgba(236, 72, 153, 0.2) 0%, transparent 100%)',
            textAlign: 'center',
            position: 'relative',
          }}
        >
          <button
            onClick={onClose}
            type="button"
            style={{
              position: 'absolute',
              top: '16px',
              right: '16px',
              background: 'rgba(255, 255, 255, 0.08)',
              border: 'none',
              borderRadius: '50%',
              color: '#94a3b8',
              width: '32px',
              height: '32px',
              cursor: 'pointer',
              fontSize: '16px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            ✕
          </button>

          <div
            style={{
              width: '56px',
              height: '56px',
              borderRadius: '50%',
              background: dadosIdentidadeRamo.gradiente,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '28px',
              margin: '0 auto 10px auto',
              boxShadow: `0 8px 20px rgba(0, 0, 0, 0.4)`,
            }}
          >
            {dadosIdentidadeRamo.icone}
          </div>
          <h2 style={{ margin: '0 0 4px 0', fontSize: '1.25rem', color: '#f8fafc', fontWeight: 800 }}>
            {nomeSalao}
          </h2>
          <p style={{ margin: 0, fontSize: '0.8rem', color: '#cbd5e1' }}>
            {dadosIdentidadeRamo.subtitulo}
          </p>

          {/* Stepper */}
          {etapa !== 4 && (
            <div style={{ display: 'flex', justifyContent: 'center', gap: '8px', marginTop: '14px' }}>
              {[1, 2, 3].map((step) => (
                <div
                  key={step}
                  style={{
                    width: step === etapa ? '28px' : '10px',
                    height: '6px',
                    borderRadius: '10px',
                    background: step === etapa ? dadosIdentidadeRamo.corDestaque : step < etapa ? '#10b981' : 'rgba(255, 255, 255, 0.15)',
                    transition: 'all 0.3s ease',
                  }}
                />
              ))}
            </div>
          )}
        </div>

        {/* Corpo do Agendamento */}
        <div style={{ padding: '20px 24px', overflowY: 'auto', flex: 1 }}>
          {/* ETAPA 1: ESCOLHA DO PROCEDIMENTO */}
          {etapa === 1 && (
            <div>
              <h4 style={{ margin: '0 0 12px 0', color: dadosIdentidadeRamo.corDestaqueClara, fontSize: '0.95rem', fontWeight: 700 }}>
                {dadosIdentidadeRamo.tituloEtapa1}
              </h4>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {listaExibir.map((srv) => {
                  const isSel = (servicoSelecionado?.id === srv.id) || (!servicoSelecionado && srv.id === listaExibir[0]?.id);
                  const valorExibir = Number(srv.valorPromocional || srv.valor || 0);
                  const duracao = Number(srv.duracaoMinutos || 60);
                  const horas = Math.floor(duracao / 60);
                  const mins = duracao % 60;
                  const tempoFmt = `${horas > 0 ? `${horas}h` : ''}${mins > 0 ? `${mins}min` : ''}` || '1h';

                  return (
                    <div
                      key={srv.id}
                      onClick={() => setServicoSelecionado(srv)}
                      style={{
                        padding: '14px 16px',
                        borderRadius: '14px',
                        background: isSel ? 'rgba(236, 72, 153, 0.18)' : 'rgba(15, 23, 42, 0.6)',
                        border: isSel ? `2px solid ${dadosIdentidadeRamo.corDestaque}` : '1px solid rgba(255, 255, 255, 0.08)',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '12px',
                        transition: 'all 0.2s ease',
                        boxShadow: isSel ? `0 4px 18px rgba(236, 72, 153, 0.25)` : 'none',
                      }}
                    >
                      <div style={{ flex: 1 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <strong style={{ color: isSel ? dadosIdentidadeRamo.corDestaqueClara : '#f8fafc', fontSize: '0.92rem' }}>
                            {srv.nome}
                          </strong>
                          {srv.tipoOferta === 'promocao' && (
                            <span style={{ fontSize: '9px', background: dadosIdentidadeRamo.corDestaque, color: '#fff', padding: '1px 6px', borderRadius: '4px', fontWeight: 800 }}>
                              PROMO
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: '2px' }}>
                          ⏱️ Duração do procedimento: <strong>{tempoFmt}</strong>
                        </div>
                        {srv.descricao && (
                          <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '4px', lineHeight: '1.3' }}>
                            {srv.descricao}
                          </div>
                        )}
                      </div>

                      <div style={{ textAlign: 'right', flexShrink: 0 }}>
                        <div style={{ fontSize: '1.1rem', fontWeight: 800, color: '#34d399' }}>
                          R$ {valorExibir.toFixed(2).replace('.', ',')}
                        </div>
                        <span style={{ fontSize: '0.72rem', color: isSel ? dadosIdentidadeRamo.corDestaqueClara : '#64748b', fontWeight: isSel ? 700 : 400 }}>
                          {isSel ? '● Selecionado' : '○ Escolher'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => {
                  let srv = servicoSelecionado || (listaExibir.length > 0 ? listaExibir[0] : null);
                  if (!srv && listaExibir.length > 0) {
                    srv = listaExibir[0];
                  }
                  if (!srv) {
                    toast.warning('⚠️ Por favor, selecione um procedimento para prosseguir.');
                    return;
                  }
                  setServicoSelecionado(srv);
                  setEtapa(2);
                }}
                style={{
                  width: '100%',
                  marginTop: '20px',
                  padding: '13px',
                  borderRadius: '12px',
                  background: dadosIdentidadeRamo.gradiente,
                  border: 'none',
                  color: '#fff',
                  fontWeight: 800,
                  fontSize: '0.95rem',
                  cursor: 'pointer',
                  boxShadow: '0 4px 15px rgba(0, 0, 0, 0.4)',
                  transition: 'all 0.2s ease',
                }}
              >
                Avançar para Horários →
              </button>
            </div>
          )}

          {/* ETAPA 2: ESCOLHA DA PROFISSIONAL & DATA/HORÁRIO */}
          {etapa === 2 && (
            <div>
              <h4 style={{ margin: '0 0 12px 0', color: '#f472b6', fontSize: '0.95rem', fontWeight: 700 }}>
                2. Profissional & Horário de Atendimento:
              </h4>

              {/* Profissional */}
              <div style={{ marginBottom: '16px' }}>
                <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', marginBottom: '8px', fontWeight: 600 }}>
                  Lash Designer:
                </label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '8px' }}>
                  {profissionais.map((p) => {
                    const isSel = profissionalSelecionado?.id === p.id;
                    return (
                      <div
                        key={p.id}
                        onClick={() => setProfissionalSelecionado(p)}
                        style={{
                          padding: '10px 12px',
                          borderRadius: '10px',
                          background: isSel ? 'rgba(56, 189, 248, 0.2)' : 'rgba(15, 23, 42, 0.6)',
                          border: isSel ? '1.5px solid #38bdf8' : '1px solid rgba(255, 255, 255, 0.08)',
                          cursor: 'pointer',
                          textAlign: 'center',
                        }}
                      >
                        <div style={{ fontSize: '18px', marginBottom: '2px' }}>{p.avatar || '✨'}</div>
                        <div style={{ fontSize: '0.82rem', fontWeight: 700, color: isSel ? '#38bdf8' : '#fff' }}>
                          {p.nome}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Data e Horário */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '16px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', marginBottom: '6px', fontWeight: 600 }}>
                    Dia Desejado:
                  </label>
                  <input
                    type="date"
                    value={dataAgendamento}
                    min={new Date().toISOString().slice(0, 10)}
                    onChange={(e) => setDataAgendamento(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '10px',
                      borderRadius: '10px',
                      background: 'rgba(15, 23, 42, 0.8)',
                      border: '1px solid rgba(255, 255, 255, 0.15)',
                      color: '#fff',
                      fontSize: '0.9rem',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', marginBottom: '6px', fontWeight: 600 }}>
                    Horário de Início:
                  </label>
                  <select
                    value={horarioAgendamento}
                    onChange={(e) => setHorarioAgendamento(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '10px',
                      borderRadius: '10px',
                      background: 'rgba(15, 23, 42, 0.8)',
                      border: '1px solid rgba(255, 255, 255, 0.15)',
                      color: '#fff',
                      fontSize: '0.9rem',
                      boxSizing: 'border-box',
                    }}
                  >
                    {['08:00', '09:00', '10:30', '13:00', '14:30', '16:00', '17:30'].map((h) => (
                      <option key={h} value={h} style={{ background: '#0f172a' }}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '10px', marginTop: '20px' }}>
                <button
                  type="button"
                  onClick={() => setEtapa(1)}
                  style={{
                    flex: 1,
                    padding: '12px',
                    borderRadius: '12px',
                    background: 'rgba(255, 255, 255, 0.08)',
                    border: '1px solid rgba(255, 255, 255, 0.15)',
                    color: '#cbd5e1',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  ← Voltar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!profissionalSelecionado && profissionais.length > 0) {
                      setProfissionalSelecionado(profissionais[0]);
                    }
                    if (!dataAgendamento) {
                      toast.warn('⚠️ Por favor, selecione a data do agendamento.');
                      return;
                    }
                    if (!horarioAgendamento) {
                      toast.warn('⚠️ Por favor, selecione o horário de início.');
                      return;
                    }
                    setEtapa(3);
                  }}
                  style={{
                    flex: 2,
                    padding: '12px',
                    borderRadius: '12px',
                    background: 'linear-gradient(135deg, #ec4899 0%, #be185d 100%)',
                    border: 'none',
                    color: '#fff',
                    fontWeight: 700,
                    cursor: 'pointer',
                    boxShadow: '0 4px 15px rgba(236, 72, 153, 0.4)',
                  }}
                >
                  Avançar para Seus Dados →
                </button>
              </div>
            </div>
          )}

          {/* ETAPA 3: DADOS & SINAL DE RESERVA ANTI-NO-SHOW */}
          {etapa === 3 && (
            <form onSubmit={handleFinalizarAgendamento}>
              <h4 style={{ margin: '0 0 12px 0', color: '#f472b6', fontSize: '0.95rem', fontWeight: 700 }}>
                3. Seus Dados & Sinal de Reserva de Cadeira:
              </h4>

              <div style={{ marginBottom: '12px' }}>
                <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', marginBottom: '6px', fontWeight: 600 }}>
                  Seu Nome Completo: *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Como você gostaria de ser chamada?"
                  value={nomeCliente}
                  onChange={(e) => setNomeCliente(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '10px 14px',
                    borderRadius: '10px',
                    background: 'rgba(15, 23, 42, 0.8)',
                    border: '1px solid rgba(255, 255, 255, 0.15)',
                    color: '#fff',
                    fontSize: '0.9rem',
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              <div style={{ marginBottom: '16px' }}>
                <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', marginBottom: '6px', fontWeight: 600 }}>
                  Seu WhatsApp com DDD: *
                </label>
                <input
                  type="text"
                  required
                  placeholder="(66) 99999-0000"
                  value={telefoneCliente}
                  onChange={(e) => setTelefoneCliente(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '10px 14px',
                    borderRadius: '10px',
                    background: 'rgba(15, 23, 42, 0.8)',
                    border: '1px solid rgba(255, 255, 255, 0.15)',
                    color: '#fff',
                    fontSize: '0.9rem',
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              {/* Box de Sinal Anti No-Show */}
              <div
                style={{
                  padding: '16px',
                  borderRadius: '16px',
                  background: 'rgba(16, 185, 129, 0.1)',
                  border: '1.5px solid rgba(16, 185, 129, 0.4)',
                  marginBottom: '18px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontSize: '20px' }}>🔒</span>
                    <strong style={{ color: '#34d399', fontSize: '0.9rem' }}>
                      Sinal de Reserva: R$ {valorSinal.toFixed(2).replace('.', ',')}
                    </strong>
                  </div>
                  <span style={{ fontSize: '0.72rem', color: '#94a3b8' }}>Abatido no valor total</span>
                </div>

                <p style={{ margin: '0 0 12px 0', fontSize: '0.78rem', color: '#cbd5e1', lineHeight: '1.4' }}>
                  Devido ao tempo exclusivo de cadeira (até 2h30), solicitamos o sinal de reserva para garantir seu horário.
                </p>

                {/* Chave Pix Grande em cor VERDE conforme o nome (Sem QR Code) */}
                <div
                  style={{
                    textAlign: 'center',
                    margin: '14px 0 16px 0',
                    padding: '16px 14px',
                    background: 'rgba(5, 12, 22, 0.85)',
                    border: '1.5px solid #10b981',
                    borderRadius: '14px',
                    boxShadow: '0 8px 24px rgba(16, 185, 129, 0.18)',
                  }}
                >
                  <span
                    style={{
                      display: 'block',
                      fontSize: '0.78rem',
                      color: '#94a3b8',
                      textTransform: 'uppercase',
                      fontWeight: 700,
                      letterSpacing: '0.5px',
                      marginBottom: '6px',
                    }}
                  >
                    🔑 Chave PIX para Transferência:
                  </span>

                  {/* Chave Pix Grande em cor VERDE */}
                  <div
                    onClick={handleCopiarChavePix}
                    title="Clique para copiar a chave Pix"
                    style={{
                      fontSize: '1.55rem',
                      fontWeight: 900,
                      color: '#10b981',
                      letterSpacing: '1px',
                      fontFamily: 'monospace',
                      padding: '10px 14px',
                      background: 'rgba(16, 185, 129, 0.12)',
                      borderRadius: '10px',
                      border: '1.5px dashed #10b981',
                      cursor: 'pointer',
                      userSelect: 'all',
                      wordBreak: 'break-all',
                      display: 'inline-block',
                      margin: '4px 0 8px 0',
                    }}
                  >
                    {chavePixOficial}
                  </div>

                  {/* Conforme o Nome (Titular / Favorecido) */}
                  <div style={{ fontSize: '0.86rem', color: '#cbd5e1', marginTop: '2px' }}>
                    <span style={{ color: '#94a3b8' }}>Favorecido / Titular: </span>
                    <strong style={{ color: '#34d399', fontSize: '0.92rem' }}>{titularPixOficial}</strong>
                  </div>

                  {/* Botão Copiar Chave Pix */}
                  <div style={{ marginTop: '12px', display: 'flex', justifyContent: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      onClick={handleCopiarChavePix}
                      style={{
                        background: '#10b981',
                        border: 'none',
                        color: '#041d14',
                        fontWeight: 800,
                        fontSize: '0.85rem',
                        padding: '9px 20px',
                        borderRadius: '10px',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        boxShadow: '0 4px 14px rgba(16, 185, 129, 0.4)',
                        transition: 'all 0.2s',
                      }}
                    >
                      📋 Copiar Chave Pix
                    </button>
                    {pixCopiaCola && (
                      <button
                        type="button"
                        onClick={handleCopiarPix}
                        style={{
                          background: 'rgba(255, 255, 255, 0.08)',
                          border: '1px solid rgba(255, 255, 255, 0.2)',
                          color: '#94a3b8',
                          fontWeight: 700,
                          fontSize: '0.78rem',
                          padding: '9px 14px',
                          borderRadius: '10px',
                          cursor: 'pointer',
                        }}
                        title="Copiar código Pix Copia e Cola completo"
                      >
                        Copiar Código EMV
                      </button>
                    )}
                  </div>
                </div>

                {/* Anexar Comprovante */}
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', color: '#cbd5e1', marginBottom: '4px' }}>
                    Anexar Comprovante do Pix (Opcional para aprovação imediata):
                  </label>
                  <input
                    type="file"
                    accept="image/*,application/pdf"
                    onChange={(e) => {
                      if (e.target.files?.[0]) {
                        setComprovanteAnexado(e.target.files[0].name);
                        toast.success('Comprovante anexado!');
                      }
                    }}
                    style={{ fontSize: '0.8rem', color: '#94a3b8' }}
                  />
                  {comprovanteAnexado && (
                    <div style={{ color: '#34d399', fontSize: '0.75rem', marginTop: '4px' }}>
                      ✓ {comprovanteAnexado}
                    </div>
                  )}
                </div>
              </div>

              <div style={{ display: 'flex', gap: '10px' }}>
                <button
                  type="button"
                  onClick={() => setEtapa(2)}
                  style={{
                    flex: 1,
                    padding: '12px',
                    borderRadius: '12px',
                    background: 'rgba(255, 255, 255, 0.08)',
                    border: '1px solid rgba(255, 255, 255, 0.15)',
                    color: '#cbd5e1',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  ← Voltar
                </button>
                <button
                  type="submit"
                  disabled={processando}
                  style={{
                    flex: 2,
                    padding: '12px',
                    borderRadius: '12px',
                    background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                    border: 'none',
                    color: '#fff',
                    fontWeight: 800,
                    fontSize: '0.95rem',
                    cursor: 'pointer',
                    boxShadow: '0 4px 15px rgba(16, 185, 129, 0.4)',
                  }}
                >
                  {processando ? 'Confirmando...' : '✓ Concluir Agendamento'}
                </button>
              </div>
            </form>
          )}

          {/* ETAPA 4: SUCESSO & INSTRUÇÕES PRÉVIAS */}
          {etapa === 4 && (
            <div style={{ textAlign: 'center', padding: '20px 10px', animation: 'fadeIn 0.3s ease' }}>
              <div
                style={{
                  width: '64px',
                  height: '64px',
                  borderRadius: '50%',
                  background: 'rgba(16, 185, 129, 0.2)',
                  border: '2px solid #10b981',
                  color: '#34d399',
                  fontSize: '32px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '0 auto 16px auto',
                }}
              >
                ✓
              </div>

              <h3 style={{ margin: '0 0 8px 0', color: '#f8fafc', fontSize: '1.25rem', fontWeight: 800 }}>
                Agendamento Confirmado! 🎉
              </h3>
              <p style={{ margin: '0 0 20px 0', color: '#cbd5e1', fontSize: '0.88rem' }}>
                Olá, <strong>{nomeCliente}</strong>! Sua vaga para <strong>{servicoSelecionado?.nome}</strong> com <strong>{profissionalSelecionado?.nome}</strong> no dia <strong>{dataAgendamento.split('-').reverse().join('/')}</strong> às <strong>{horarioAgendamento}</strong> foi registrada no sistema do estúdio!
              </p>

              {/* Caixa de Cuidados Prévios */}
              <div
                style={{
                  padding: '16px',
                  borderRadius: '14px',
                  background: 'rgba(236, 72, 153, 0.12)',
                  border: '1px solid rgba(236, 72, 153, 0.3)',
                  textAlign: 'left',
                  marginBottom: '24px',
                  fontSize: '0.82rem',
                  color: '#cbd5e1',
                  lineHeight: '1.6',
                }}
              >
                <strong style={{ color: '#f472b6', display: 'block', marginBottom: '6px' }}>
                  💡 Dicas Importantes para o Dia do Atendimento:
                </strong>
                • Compareça com os olhos <strong>totalmente limpos e sem rímel</strong> ou resíduos de maquiagem.
                <br />
                • Se usar lentes de contato, retire-as antes do procedimento ou traga seu estojinho.
                <br />
                • Evite café ou energéticos antes da sessão para relaxar e evitar tremores involuntários nas pálpebras.
              </div>

              <button
                type="button"
                onClick={onClose}
                style={{
                  padding: '12px 30px',
                  borderRadius: '12px',
                  background: 'linear-gradient(135deg, #ec4899 0%, #be185d 100%)',
                  border: 'none',
                  color: '#fff',
                  fontWeight: 700,
                  fontSize: '0.92rem',
                  cursor: 'pointer',
                }}
              >
                Fechar / Voltar ao Sistema
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
