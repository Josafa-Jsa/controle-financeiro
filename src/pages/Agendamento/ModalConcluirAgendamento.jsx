// src/components/Modais/ModalConcluirAgendamento.jsx
import React, { useState, useRef, useEffect } from 'react';
import { toast } from 'react-toastify';
import { getUser } from '../../auth/auth';

export default function ModalConcluirAgendamento({
  isOpen,
  onClose,
  agendamento,
  onConfirm,
}) {
  const fileInputAntesRef = useRef(null);
  const fileInputDepoisRef = useRef(null);

  const [relatoResolucao, setRelatoResolucao] = useState('');
  const [fotoAntes, setFotoAntes] = useState('');
  const [fotoDepois, setFotoDepois] = useState('');
  const [tecnicoFinalizador, setTecnicoFinalizador] = useState('');
  const [candidatoApto, setCandidatoApto] = useState(false);
  const [erroValidacao, setErroValidacao] = useState('');

  useEffect(() => {
    if (isOpen && agendamento) {
      const user = getUser();
      setRelatoResolucao(agendamento.relatoResolucao || '');
      setFotoAntes(agendamento.fotoAntes || '');
      setFotoDepois(agendamento.fotoDepois || '');
      setCandidatoApto(Boolean(agendamento.candidatoApto));
      setTecnicoFinalizador(
        agendamento.tecnicoFinalizador ||
        agendamento.tecnicoResponsavel ||
        user?.name ||
        user?.nome ||
        'Técnico Responsável'
      );
      setErroValidacao('');
    }
  }, [isOpen, agendamento]);

  if (!isOpen || !agendamento) return null;

  const handleCarregarFoto = (e, tipo) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast.warning('Por favor, selecione um arquivo de imagem válido (JPG, PNG, WEBP).');
      return;
    }

    // Limite de 10MB
    if (file.size > 10 * 1024 * 1024) {
      toast.warning('A imagem é muito grande. Escolha uma foto de até 10MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (tipo === 'antes') {
        setFotoAntes(reader.result);
        toast.success('Foto do ANTES adicionada com sucesso!');
      } else {
        setFotoDepois(reader.result);
        toast.success('Foto do DEPOIS adicionada com sucesso!');
      }
    };
    reader.onerror = () => {
      toast.error('Erro ao processar imagem.');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleRemoverFoto = (tipo) => {
    if (tipo === 'antes') {
      setFotoAntes('');
    } else {
      setFotoDepois('');
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    const relatoLimpo = relatoResolucao.trim();
    if (!relatoLimpo) {
      setErroValidacao('É obrigatório descrever o serviço executado para concluir este agendamento!');
      toast.error('Não é permitido finalizar sem relatar o serviço executado!');
      return;
    }

    if (relatoLimpo.length < 10) {
      setErroValidacao('Por favor, forneça um relato mais detalhado do serviço executado (mínimo 10 caracteres).');
      toast.warning('Relato muito curto. Descreva melhor a solução aplicada.');
      return;
    }

    setErroValidacao('');

    onConfirm({
      relatoResolucao: relatoLimpo,
      fotoAntes: fotoAntes || null,
      fotoDepois: fotoDepois || null,
      tecnicoFinalizador: tecnicoFinalizador.trim() || 'Técnico JSA',
      concluidoEm: new Date().toISOString(),
      candidatoApto,
      status: 'Concluído',
    });
  };

  return (
    <div className="agd-modal-backdrop" onClick={onClose}>
      <div className="agd-modal-container" style={{ maxWidth: '720px' }} onClick={(e) => e.stopPropagation()}>
        {/* CABEÇALHO */}
        <div className="agd-modal-header" style={{ borderBottomColor: 'rgba(16, 185, 129, 0.25)' }}>
          <div>
            <h2 style={{ color: '#34d399', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span>✔️</span> Concluir Atendimento Técnico
            </h2>
            <div style={{ fontSize: '0.84rem', color: '#94a3b8', marginTop: '4px' }}>
              Protocolo: <strong style={{ color: '#38bdf8' }}>{agendamento.protocolo}</strong> • {agendamento.clienteNome} ({agendamento.filial})
            </div>
          </div>
          <button type="button" className="agd-modal-close" onClick={onClose} title="Fechar">
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="agd-modal-body">
            {/* AVISO DE EXIGÊNCIA */}
            <div
              style={{
                background: 'rgba(16, 185, 129, 0.08)',
                border: '1px solid rgba(16, 185, 129, 0.25)',
                padding: '12px 16px',
                borderRadius: '10px',
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                fontSize: '0.88rem',
                color: '#6ee7b7',
              }}
            >
              <span style={{ fontSize: '1.2rem' }}>ℹ️</span>
              <span>
                Para concluir este agendamento, <strong>é obrigatório relatar detalhadamente o serviço executado</strong> e você pode anexar as fotos comprobatórias do <strong>Antes e Depois</strong>.
              </span>
            </div>

            {/* RELATO DO SERVIÇO EXECUTADO (OBRIGATÓRIO) */}
            <div className="agd-form-group">
              <label className="agd-form-label" style={{ fontSize: '0.92rem' }}>
                Relato do Serviço Executado / Solução Aplicada <span className="req">*</span>
              </label>
              <textarea
                rows="4"
                className="agd-form-textarea"
                style={{
                  borderColor: erroValidacao ? '#ef4444' : 'rgba(255, 255, 255, 0.15)',
                  background: 'rgba(15, 23, 42, 0.95)',
                  fontSize: '0.92rem',
                  lineHeight: '1.45',
                }}
                placeholder="Descreva o que foi feito: Ex.: Realizada a troca da cabeça de impressão do Caixa 04, feita a limpeza dos conectores, lubrificação das engrenagens e testes com emissão de 3 cupons fiscais com sucesso."
                value={relatoResolucao}
                onChange={(e) => {
                  setRelatoResolucao(e.target.value);
                  if (erroValidacao) setErroValidacao('');
                }}
                required
              />
              {erroValidacao && (
                <span style={{ color: '#f87171', fontSize: '0.8rem', fontWeight: 600 }}>
                  ⚠️ {erroValidacao}
                </span>
              )}
            </div>

            {/* SE FOR ENTREVISTA OU SELETIVA: CHECKBOX DE CANDIDATO APTO */}
            {(agendamento.servicoTipo === 'Entrevista de Emprego / Admissão' || agendamento.candidatoApto || (Array.isArray(agendamento.documentosAdmissao) && agendamento.documentosAdmissao.length > 0)) && (
              <div
                style={{
                  background: candidatoApto ? 'rgba(16, 185, 129, 0.16)' : 'rgba(30, 41, 59, 0.5)',
                  border: `1.5px solid ${candidatoApto ? '#10b981' : '#334155'}`,
                  borderRadius: '10px',
                  padding: '12px 14px',
                  marginBottom: '14px',
                }}
              >
                <label style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={candidatoApto}
                    onChange={(e) => setCandidatoApto(e.target.checked)}
                    style={{ width: '18px', height: '18px', marginTop: '2px', accentColor: '#10b981', cursor: 'pointer' }}
                  />
                  <div>
                    <strong style={{ fontSize: '13.5px', color: candidatoApto ? '#34d399' : '#f8fafc', display: 'block' }}>
                      ✅ Candidato Apto para Trabalhar / Contratação
                    </strong>
                    <span style={{ fontSize: '12px', color: '#cbd5e1', lineHeight: '1.4', display: 'block', marginTop: '2px' }}>
                      Ao concluir com o candidato <strong>APTO</strong>, o pré-cadastro será criado/atualizado no Recursos Humanos (Admissão Digital) com status <em>"Aguardando Retorno da Coordenação ou Gestora"</em>.
                    </span>
                  </div>
                </label>
              </div>
            )}

            {/* SEÇÃO DE FOTOS: ANTES E DEPOIS */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <label className="agd-form-label" style={{ fontSize: '0.92rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span>📸</span> Registro Fotográfico do Atendimento (Antes e Depois)
              </label>
              <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
                Adicione fotos do estado inicial do equipamento/local e de como ficou após o serviço realizado.
              </span>

              <div className="agd-fotos-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', marginTop: '6px' }}>
                {/* 1. FOTO DO ANTES */}
                <div
                  className="agd-foto-box"
                  style={{
                    background: 'rgba(30, 41, 59, 0.6)',
                    border: '1px dashed rgba(255, 255, 255, 0.18)',
                    borderRadius: '12px',
                    padding: '14px',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    minHeight: '180px',
                    position: 'relative',
                  }}
                >
                  <span
                    style={{
                      position: 'absolute',
                      top: '8px',
                      left: '8px',
                      background: '#b45309',
                      color: '#fff',
                      fontSize: '0.72rem',
                      fontWeight: 800,
                      padding: '2px 8px',
                      borderRadius: '8px',
                      letterSpacing: '0.5px',
                    }}
                  >
                    ANTES DO SERVIÇO
                  </span>

                  {fotoAntes ? (
                    <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px', marginTop: '16px' }}>
                      <img
                        src={fotoAntes}
                        alt="Foto do Antes"
                        style={{
                          width: '100%',
                          maxHeight: '160px',
                          objectFit: 'cover',
                          borderRadius: '8px',
                          border: '1px solid rgba(255, 255, 255, 0.2)',
                        }}
                      />
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button
                          type="button"
                          className="btn-agd-secondary"
                          style={{ padding: '4px 10px', fontSize: '0.76rem' }}
                          onClick={() => fileInputAntesRef.current?.click()}
                        >
                          🔄 Trocar
                        </button>
                        <button
                          type="button"
                          className="btn-agd-secondary"
                          style={{ padding: '4px 10px', fontSize: '0.76rem', color: '#f87171' }}
                          onClick={() => handleRemoverFoto('antes')}
                        >
                          ✕ Remover
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div style={{ textAlign: 'center', marginTop: '16px' }}>
                      <div style={{ fontSize: '2.2rem', marginBottom: '6px', opacity: 0.7 }}>📷</div>
                      <div style={{ fontSize: '0.82rem', color: '#94a3b8', marginBottom: '10px' }}>
                        Nenhuma foto do ANTES
                      </div>
                      <button
                        type="button"
                        className="btn-agd-secondary"
                        style={{ fontSize: '0.82rem', padding: '6px 14px' }}
                        onClick={() => fileInputAntesRef.current?.click()}
                      >
                        + Adicionar Foto do Antes
                      </button>
                    </div>
                  )}

                  <input
                    ref={fileInputAntesRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    style={{ display: 'none' }}
                    onChange={(e) => handleCarregarFoto(e, 'antes')}
                  />
                </div>

                {/* 2. FOTO DO DEPOIS */}
                <div
                  className="agd-foto-box"
                  style={{
                    background: 'rgba(30, 41, 59, 0.6)',
                    border: '1px dashed rgba(255, 255, 255, 0.18)',
                    borderRadius: '12px',
                    padding: '14px',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    minHeight: '180px',
                    position: 'relative',
                  }}
                >
                  <span
                    style={{
                      position: 'absolute',
                      top: '8px',
                      left: '8px',
                      background: '#047857',
                      color: '#fff',
                      fontSize: '0.72rem',
                      fontWeight: 800,
                      padding: '2px 8px',
                      borderRadius: '8px',
                      letterSpacing: '0.5px',
                    }}
                  >
                    DEPOIS DO SERVIÇO
                  </span>

                  {fotoDepois ? (
                    <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px', marginTop: '16px' }}>
                      <img
                        src={fotoDepois}
                        alt="Foto do Depois"
                        style={{
                          width: '100%',
                          maxHeight: '160px',
                          objectFit: 'cover',
                          borderRadius: '8px',
                          border: '1px solid rgba(255, 255, 255, 0.2)',
                        }}
                      />
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button
                          type="button"
                          className="btn-agd-secondary"
                          style={{ padding: '4px 10px', fontSize: '0.76rem' }}
                          onClick={() => fileInputDepoisRef.current?.click()}
                        >
                          🔄 Trocar
                        </button>
                        <button
                          type="button"
                          className="btn-agd-secondary"
                          style={{ padding: '4px 10px', fontSize: '0.76rem', color: '#f87171' }}
                          onClick={() => handleRemoverFoto('depois')}
                        >
                          ✕ Remover
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div style={{ textAlign: 'center', marginTop: '16px' }}>
                      <div style={{ fontSize: '2.2rem', marginBottom: '6px', opacity: 0.7 }}>📷</div>
                      <div style={{ fontSize: '0.82rem', color: '#94a3b8', marginBottom: '10px' }}>
                        Nenhuma foto do DEPOIS
                      </div>
                      <button
                        type="button"
                        className="btn-agd-secondary"
                        style={{ fontSize: '0.82rem', padding: '6px 14px' }}
                        onClick={() => fileInputDepoisRef.current?.click()}
                      >
                        + Adicionar Foto do Depois
                      </button>
                    </div>
                  )}

                  <input
                    ref={fileInputDepoisRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    style={{ display: 'none' }}
                    onChange={(e) => handleCarregarFoto(e, 'depois')}
                  />
                </div>
              </div>
            </div>

            {/* TÉCNICO RESPONSÁVEL PELA CONCLUSÃO */}
            <div className="agd-form-group" style={{ marginTop: '6px' }}>
              <label className="agd-form-label">Técnico que Executou / Finalizou</label>
              <input
                type="text"
                className="agd-form-input"
                value={tecnicoFinalizador}
                onChange={(e) => setTecnicoFinalizador(e.target.value)}
                placeholder="Nome do profissional que realizou o serviço"
              />
            </div>
          </div>

          {/* RODAPÉ */}
          <div className="agd-modal-footer">
            <button type="button" className="btn-agd-secondary" onClick={onClose}>
              Cancelar
            </button>
            <button
              type="submit"
              className="btn-agd-primary"
              style={{
                background: 'linear-gradient(135deg, #059669 0%, #047857 100%)',
                borderColor: '#10b981',
                boxShadow: '0 4px 14px rgba(5, 150, 105, 0.4)',
              }}
            >
              <span>✔️</span> Finalizar e Concluir Atendimento
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
