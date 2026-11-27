// src/pages/Agendamento/ContainerFeriadosPontosFacultativos.jsx
import React, { useState, useMemo, useEffect } from 'react';
import { toast } from 'react-toastify';
import {
  listarTodosFeriadosAno,
  detectarFeriadoHoje,
  TEMAS_FERIADOS_INFO,
  obterDetalhesHistoricosFeriado,
} from '../../utils/calendarioFeriados';
import {
  aplicarTemaFeriado,
  removerTemaFeriado,
  obterTemaFeriadoAtivo,
} from '../../services/themeService';
import { isAdmin, getUser } from '../../auth/auth';
import { api } from '../../api/client';
import ModalPortal from '../../components/Visual Geral do Sistema/ModalPortal';
import './ContainerFeriados.css';

export default function ContainerFeriadosPontosFacultativos({ onSelectData }) {
  const [usuarioLogado] = useState(() => getUser());
  const ehAdmin = useMemo(() => isAdmin(usuarioLogado), [usuarioLogado]);

  const anoAtual = new Date().getFullYear();
  const [ano, setAno] = useState(anoAtual);
  const [filtroTipo, setFiltroTipo] = useState('todos'); // 'todos', 'nacional', 'facultativo', 'municipal', 'comemorativa'
  const [busca, setBusca] = useState('');
  const [isColapsado, setIsColapsado] = useState(false);
  const [temaAtivo, setTemaAtivo] = useState(obterTemaFeriadoAtivo());
  const [totalContatos, setTotalContatos] = useState(0);

  // Modal de Disparo WhatsApp do Feriado
  const [modalDisparo, setModalDisparo] = useState({
    isOpen: false,
    evento: null,
    enviando: false,
  });

  // Feriado de hoje
  const feriadoHoje = useMemo(() => detectarFeriadoHoje(new Date()), []);

  // Lista dinâmica de feriados para o ano selecionado (calculado matematicamente para qualquer ano)
  const todosFeriados = useMemo(() => {
    return listarTodosFeriadosAno(ano);
  }, [ano]);

  // Lista filtrada
  const feriadosFiltrados = useMemo(() => {
    return todosFeriados.filter((f) => {
      if (filtroTipo !== 'todos' && f.tipo !== filtroTipo) {
        return false;
      }
      if (busca.trim()) {
        const termo = busca.trim().toLowerCase();
        const nomeMatch = String(f.nome || '').toLowerCase().includes(termo);
        const mesMatch = String(f.mesNome || '').toLowerCase().includes(termo);
        const descMatch = String(f.descricao || '').toLowerCase().includes(termo);
        const diaMatch = String(f.dia || '') === termo;
        if (!nomeMatch && !mesMatch && !descMatch && !diaMatch) return false;
      }
      return true;
    });
  }, [todosFeriados, filtroTipo, busca]);

  // Estatísticas do ano
  const contadores = useMemo(() => {
    const nacionais = todosFeriados.filter((f) => f.tipo === 'nacional').length;
    const facultativos = todosFeriados.filter((f) => f.tipo === 'facultativo').length;
    const municipais = todosFeriados.filter((f) => f.tipo === 'municipal').length;
    const comemorativas = todosFeriados.filter((f) => f.tipo === 'comemorativa').length;
    return { nacionais, facultativos, municipais, comemorativas, total: todosFeriados.length };
  }, [todosFeriados]);

  // Carrega status de contatos cadastrados para o disparo do bot
  const carregarStatusContatos = async () => {
    try {
      const res = await api.get('/feriados/status-disparos');
      if (res.data && res.data.totalContatosCadastrados) {
        setTotalContatos(res.data.totalContatosCadastrados);
      }
    } catch (_) { }
  };

  useEffect(() => {
    carregarStatusContatos();
  }, []);

  // Sincroniza tema ativo ouvindo eventos globais de tema
  useEffect(() => {
    const handleThemeChange = (e) => {
      if (e.detail?.isHoliday) {
        setTemaAtivo(e.detail.theme);
      } else {
        setTemaAtivo(null);
      }
    };
    window.addEventListener('jsa_theme_change', handleThemeChange);
    return () => window.removeEventListener('jsa_theme_change', handleThemeChange);
  }, []);

  const handleTestarTema = (temaId) => {
    aplicarTemaFeriado(temaId, true);
    setTemaAtivo(temaId);
    toast.info('Tema festivo do feriado ativado em todo o sistema!');
  };

  const handleRestaurarTema = () => {
    removerTemaFeriado();
    setTemaAtivo(null);
    toast.success('Tema padrão do sistema restaurado!');
  };

  // Abre o modal de disparo para um evento (Exclusivo Administrador)
  const handleAbrirModalDisparo = (evento) => {
    if (!ehAdmin) {
      toast.warn('Acesso restrito: Somente o Administrador pode disparar mensagens educativas de datas comemorativas.');
      return;
    }
    setModalDisparo({
      isOpen: true,
      evento,
      enviando: false,
    });
    carregarStatusContatos();
  };

  // Disparo de teste no WhatsApp do Admin (Exclusivo Administrador)
  const handleTestarAdmin = async () => {
    if (!ehAdmin) {
      toast.error('Apenas o Administrador pode disparar mensagens de teste.');
      return;
    }
    if (!modalDisparo.evento) return;
    setModalDisparo((prev) => ({ ...prev, enviando: true }));
    toast.info(`Enviando mensagem explicativa de teste para o WhatsApp do Admin...`);

    try {
      const res = await api.post('/feriados/testar-admin', {
        eventoNome: modalDisparo.evento.nome,
        dataIso: modalDisparo.evento.dataIso,
      });

      if (res.data?.ok) {
        toast.success(`Mensagem de teste enviada com sucesso para o WhatsApp do Admin!`);
      } else {
        toast.warn(res.data?.error || 'Aviso no envio de teste.');
      }
    } catch (err) {
      toast.error(`Falha no envio para o Admin: ${err.response?.data?.error || err.message}`);
    } finally {
      setModalDisparo((prev) => ({ ...prev, enviando: false }));
    }
  };

  // Disparo em massa para todos os contatos cadastrados (Exclusivo Administrador)
  const handleDispararTodosContatos = async () => {
    if (!ehAdmin) {
      toast.error('Apenas o Administrador pode autorizar o disparo em massa.');
      return;
    }
    if (!modalDisparo.evento) return;
    setModalDisparo((prev) => ({ ...prev, enviando: true }));
    toast.info(`Iniciando disparos do feriado "${modalDisparo.evento.nome}" para todos os contatos...`);

    try {
      const res = await api.post('/feriados/disparar-evento', {
        eventoNome: modalDisparo.evento.nome,
        dataIso: modalDisparo.evento.dataIso,
        testarApenasAdmin: false,
      });

      if (res.data?.ok) {
        toast.success(`Disparo concluído! ${res.data.enviados || 0} mensagens enviadas com sucesso.`);
        setModalDisparo({ isOpen: false, evento: null, enviando: false });
      } else {
        toast.warn(res.data?.error || 'Aviso no disparo.');
      }
    } catch (err) {
      toast.error(`Falha no disparo para os contatos: ${err.response?.data?.error || err.message}`);
    } finally {
      setModalDisparo((prev) => ({ ...prev, enviando: false }));
    }
  };

  // Anos disponíveis para seleção rápida
  const anosDisponiveis = [
    anoAtual - 3,
    anoAtual - 2,
    anoAtual - 1,
    anoAtual,
    anoAtual + 1,
    anoAtual + 2,
    anoAtual + 3,
    anoAtual + 4,
    anoAtual + 5,
  ];

  return (
    <div className="container-feriados-wrapper">
      {/* Cabeçalho */}
      <div className="container-feriados-header">
        <div className="container-feriados-titulo">
          <h3>
            <span>🗓️</span> Feriados Decorrentes & Pontos Facultativos
          </h3>
          <span className="badge-ano-destaque">{ano}</span>
          {ehAdmin && (
            <span
              style={{
                fontSize: '11px',
                background: 'rgba(56, 189, 248, 0.12)',
                color: '#38bdf8',
                border: '1px solid rgba(56, 189, 248, 0.3)',
                padding: '2px 8px',
                borderRadius: '12px',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
              }}
              title="Acesso Administrativo: você tem permissão exclusiva para disparar mensagens educativas via WhatsApp"
            >
              👑 Disparos WhatsApp (Admin)
            </span>
          )}
        </div>

        {/* Controles de Navegação de Anos */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <div className="feriados-nav-anos">
            <button
              type="button"
              className="btn-nav-ano"
              onClick={() => setAno((prev) => prev - 1)}
              title="Ano Anterior"
            >
              ◀ {ano - 1}
            </button>

            <select
              className="select-ano-feriados"
              value={ano}
              onChange={(e) => setAno(Number(e.target.value))}
            >
              {anosDisponiveis.map((a) => (
                <option key={a} value={a}>
                  Ano {a}
                </option>
              ))}
            </select>

            <button
              type="button"
              className="btn-nav-ano"
              onClick={() => setAno((prev) => prev + 1)}
              title="Ano Seguinte"
            >
              {ano + 1} ▶
            </button>
          </div>

          {ano !== anoAtual && (
            <button
              type="button"
              className="btn-ano-atual"
              onClick={() => setAno(anoAtual)}
              title="Retornar ao Ano Vigente"
            >
              ⭐ Ano Atual ({anoAtual})
            </button>
          )}

          {temaAtivo && (
            <button
              type="button"
              className="btn-restaurar-tema-padrao"
              onClick={handleRestaurarTema}
              title="Restaurar o tema padrão do sistema"
            >
              🔄 Restaurar Tema Padrão
            </button>
          )}

          <button
            type="button"
            onClick={() => setIsColapsado((prev) => !prev)}
            style={{
              background: 'transparent',
              border: 'none',
              color: '#94a3b8',
              cursor: 'pointer',
              fontSize: '14px',
              padding: '4px 8px',
            }}
            title={isColapsado ? 'Expandir painel de feriados' : 'Recolher painel de feriados'}
          >
            {isColapsado ? '🔽 Expandir' : '🔼 Ocultar'}
          </button>
        </div>
      </div>

      {/* Banner se Hoje For Feriado */}
      {Boolean(feriadoHoje?.isFeriado && feriadoHoje?.nome) && (
        <div className="banner-feriado-hoje">
          <div className="banner-feriado-info">
            <span className="banner-feriado-icone">{feriadoHoje.icone || '🎉'}</span>
            <div className="banner-feriado-texto">
              <h4>
                HOJE É FERIADO: {String(feriadoHoje.nome || '').toUpperCase()}!
              </h4>
              <p>
                {feriadoHoje.tipoRotulo} • {feriadoHoje.descricao || 'Data especial no calendário brasileiro.'}
              </p>
            </div>
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {ehAdmin && (
              <button
                type="button"
                className="salve"
                onClick={() => handleAbrirModalDisparo(feriadoHoje)}
                style={{ padding: '6px 14px', fontSize: '12px', background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)', color: '#fff', border: 'none', display: 'flex', alignItems: 'center', gap: '6px' }}
                title="Disparar mensagem educativa deste feriado para todos os contatos cadastrados (Exclusivo Administrador)"
              >
                <span>📢</span> Disparar via Bot WhatsApp
              </button>
            )}

            {feriadoHoje.temaId && (
              <button
                type="button"
                className="salve"
                onClick={() => handleTestarTema(feriadoHoje.temaId)}
                style={{ padding: '6px 12px', fontSize: '12px' }}
              >
                🎨 Ativar Tema Festivo
              </button>
            )}
          </div>
        </div>
      )}

      {/* Conteúdo Expansível */}
      {!isColapsado && (
        <>
          {/* Barra de Filtros e Busca */}
          <div className="feriados-filtros-bar">
            <div className="feriados-tags-filtro">
              <button
                type="button"
                className={`btn-filtro-categoria ${filtroTipo === 'todos' ? 'ativo' : ''}`}
                onClick={() => setFiltroTipo('todos')}
              >
                Todos ({contadores.total})
              </button>
              <button
                type="button"
                className={`btn-filtro-categoria ${filtroTipo === 'nacional' ? 'ativo' : ''}`}
                onClick={() => setFiltroTipo('nacional')}
              >
                🔴 Feriados Nacionais ({contadores.nacionais})
              </button>
              <button
                type="button"
                className={`btn-filtro-categoria ${filtroTipo === 'facultativo' ? 'ativo' : ''}`}
                onClick={() => setFiltroTipo('facultativo')}
              >
                🟠 Pontos Facultativos ({contadores.facultativos})
              </button>
              <button
                type="button"
                className={`btn-filtro-categoria ${filtroTipo === 'municipal' ? 'ativo' : ''}`}
                onClick={() => setFiltroTipo('municipal')}
              >
                🟣 Municipal Tangará ({contadores.municipais})
              </button>
              <button
                type="button"
                className={`btn-filtro-categoria ${filtroTipo === 'comemorativa' ? 'ativo' : ''}`}
                onClick={() => setFiltroTipo('comemorativa')}
              >
                🔵 Comemorativas ({contadores.comemorativas})
              </button>
            </div>

            <input
              type="text"
              className="feriados-input-busca"
              placeholder="🔍 Buscar feriado ou mês..."
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
            />
          </div>

          {/* Grid de Cards com todos os feriados */}
          <div className="feriados-cards-grid">
            {feriadosFiltrados.length === 0 ? (
              <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '30px', color: '#64748b' }}>
                Nenhum feriado encontrado com os filtros atuais para o ano de {ano}.
              </div>
            ) : (
              feriadosFiltrados.map((item) => {
                const temaInfo = TEMAS_FERIADOS_INFO[item.temaId];
                const isTemaAtivoDesteFeriado = temaAtivo === item.temaId;

                return (
                  <div
                    key={`${item.dataIso}-${item.nome}`}
                    className={`card-feriado-item ${item.isHoje ? 'is-hoje' : ''}`}
                    style={
                      isTemaAtivoDesteFeriado
                        ? { borderColor: temaInfo?.corPrimaria || '#38bdf8', boxShadow: `0 0 12px ${temaInfo?.corPrimaria || '#38bdf8'}40` }
                        : {}
                    }
                  >
                    <div className="card-feriado-topo">
                      <div className="card-feriado-data-box">
                        <span className="card-feriado-dia">{String(item.dia).padStart(2, '0')}</span>
                        <span className="card-feriado-mes">{item.mesNome.slice(0, 3)}</span>
                        <span className="card-feriado-dia-semana">{item.diaSemana}</span>
                      </div>

                      <div className="card-feriado-corpo">
                        <h4 className="card-feriado-nome">
                          <span>{item.icone}</span> {item.nome}
                        </h4>
                        <span className={`card-feriado-tipo-badge tipo-${item.tipo}`}>
                          {item.tipoRotulo}
                        </span>
                        <div className="card-feriado-descricao">
                          {item.descricao}
                        </div>
                      </div>
                    </div>

                    <div className="card-feriado-rodape">
                      <div>
                        {item.isHoje ? (
                          <span className="badge-contagem-dias contagem-hoje">⭐ É HOJE!</span>
                        ) : item.diasAte > 0 ? (
                          <span className="badge-contagem-dias contagem-futura">
                            ⏳ Em {item.diasAte} {item.diasAte === 1 ? 'dia' : 'dias'}
                          </span>
                        ) : item.diasAte < 0 ? (
                          <span className="badge-contagem-dias contagem-passada">
                            ✔️ Ocorrido há {Math.abs(item.diasAte)} dias
                          </span>
                        ) : null}
                      </div>

                      <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                        {/* Botão de Disparo do Bot WhatsApp (Exclusivo Administrador) */}
                        {ehAdmin && (
                          <button
                            type="button"
                            className="btn-testar-tema"
                            onClick={() => handleAbrirModalDisparo(item)}
                            title="Disparar mensagem educativa deste feriado pelo bot WhatsApp (Exclusivo Administrador)"
                            style={{ background: 'rgba(37, 211, 102, 0.15)', color: '#25d366', borderColor: 'rgba(37, 211, 102, 0.4)' }}
                          >
                            📢 Bot Zap
                          </button>
                        )}

                        {item.temaId && (
                          <button
                            type="button"
                            className="btn-testar-tema"
                            onClick={() => handleTestarTema(item.temaId)}
                            title={`Ativar tema visual de ${item.nome} no sistema`}
                            style={isTemaAtivoDesteFeriado ? { background: '#10b981', color: '#fff', borderColor: '#10b981' } : {}}
                          >
                            {isTemaAtivoDesteFeriado ? '✓ Tema Ativo' : '🎨 Testar Tema'}
                          </button>
                        )}

                        {typeof onSelectData === 'function' && (
                          <button
                            type="button"
                            className="btn-testar-tema"
                            onClick={() => onSelectData(item.dataIso)}
                            title={`Visualizar agendamentos deste dia`}
                            style={{ background: 'rgba(56, 189, 248, 0.1)', color: '#38bdf8' }}
                          >
                            📅 Ver Data
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </>
      )}

      {/* Modal de Confirmação & Disparo via Bot WhatsApp (Exclusivo Administrador) */}
      {ehAdmin && modalDisparo.isOpen && modalDisparo.evento && (() => {
        const info = obterDetalhesHistoricosFeriado(modalDisparo.evento);
        const nomeUpper = String(info.nome || '').toUpperCase();
        return (
          <ModalPortal>
            <div className="modal-overlay" onClick={() => !modalDisparo.enviando && setModalDisparo({ isOpen: false, evento: null, enviando: false })}>
              <div
                className="modal-box modal-md"
                onClick={(e) => e.stopPropagation()}
                style={{ maxWidth: '640px', background: '#131923', border: '1px solid #334155', borderRadius: '14px', padding: '20px' }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', borderBottom: '1px solid #232d3d', paddingBottom: '10px' }}>
                  <h3 style={{ margin: 0, fontSize: '16px', color: '#38bdf8', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span>📢</span> Disparo Educativo via WhatsApp — {info.nome}
                  </h3>
                  <button
                    type="button"
                    disabled={modalDisparo.enviando}
                    onClick={() => setModalDisparo({ isOpen: false, evento: null, enviando: false })}
                    style={{ background: 'transparent', border: 'none', color: '#94a3b8', fontSize: '18px', cursor: 'pointer' }}
                  >
                    ✕
                  </button>
                </div>

                {/* Informações dos Destinatários */}
                <div style={{ background: 'rgba(56, 189, 248, 0.08)', border: '1px solid rgba(56, 189, 248, 0.25)', borderRadius: '8px', padding: '10px 14px', marginBottom: '14px', fontSize: '12.5px', color: '#cbd5e1' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span>
                      👥 <strong>Público-Alvo:</strong> Todos os contatos cadastrados no sistema
                    </span>
                    <span style={{ background: '#0284c7', color: '#fff', padding: '2px 8px', borderRadius: '12px', fontWeight: 800, fontSize: '11.5px' }}>
                      {totalContatos > 0 ? `${totalContatos} contatos` : 'Todos cadastrados'}
                    </span>
                  </div>
                  <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '4px' }}>
                    ✓ Usuários do sistema (conectados ou desconectados) • Candidatos • Técnicos • ADMIN
                  </div>
                </div>

                {/* Pré-visualização da Mensagem */}
                <div style={{ marginBottom: '16px' }}>
                  <label style={{ fontSize: '11.5px', color: '#94a3b8', display: 'block', marginBottom: '6px', fontWeight: 700 }}>
                    💬 Prévia da Mensagem que o Bot enviará:
                  </label>
                  <div style={{ background: '#0a0d14', border: '1px solid #1e293b', borderRadius: '8px', padding: '12px 14px', fontSize: '12px', color: '#e2e8f0', lineHeight: 1.5, maxHeight: '240px', overflowY: 'auto', fontFamily: 'sans-serif' }}>
                    <div style={{ fontWeight: 800, color: '#38bdf8', marginBottom: '6px' }}>
                      {info.icone} {nomeUpper} {info.icone}
                    </div>
                    <p style={{ margin: '0 0 6px 0' }}>
                      Olá, [Nome do Contato]! Tudo bem? Esperamos que sim!
                    </p>
                    <p style={{ margin: '0 0 6px 0' }}>
                      Hoje o calendário da <strong>JSA Soluções Tecnológicas</strong> destaca uma data muito especial: <strong>{info.nome}</strong>.
                    </p>
                    <p style={{ margin: '0 0 4px 0' }}>
                      📌 <strong>Natureza do Dia:</strong> {info.natureza}
                    </p>
                    <p style={{ margin: '0 0 4px 0' }}>
                      📜 <strong>Ano em que foi firmado / Marco Histórico:</strong> {info.anoFirmado}
                    </p>
                    <p style={{ margin: '0 0 6px 0' }}>
                      💡 <strong>Por que é comemorado:</strong> {info.motivoHistorico}
                    </p>
                    <div style={{ borderTop: '1px dashed #334155', paddingTop: '6px', marginTop: '6px', color: '#34d399', fontWeight: 700 }}>
                      ✨ {info.desejoJSA}
                    </div>
                  </div>
                </div>

                {/* Botões de Ação */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    disabled={modalDisparo.enviando}
                    onClick={handleTestarAdmin}
                    style={{
                      background: 'rgba(56, 189, 248, 0.15)',
                      color: '#38bdf8',
                      border: '1px solid rgba(56, 189, 248, 0.4)',
                      borderRadius: '6px',
                      padding: '8px 14px',
                      fontSize: '12px',
                      fontWeight: 700,
                      cursor: modalDisparo.enviando ? 'not-allowed' : 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                    }}
                    title="Envia a mensagem de teste apenas para o WhatsApp oficial do Admin para validação prévia"
                  >
                    <span>📲</span> Testar no WhatsApp do Admin
                  </button>

                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button
                      type="button"
                      disabled={modalDisparo.enviando}
                      onClick={() => setModalDisparo({ isOpen: false, evento: null, enviando: false })}
                      className="cancela"
                      style={{ height: '36px', padding: '0 14px', fontSize: '12px' }}
                    >
                      Cancelar
                    </button>

                    <button
                      type="button"
                      disabled={modalDisparo.enviando}
                      onClick={handleDispararTodosContatos}
                      className="salve"
                      style={{
                        height: '36px',
                        padding: '0 16px',
                        fontSize: '12px',
                        background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        fontWeight: 800,
                        cursor: modalDisparo.enviando ? 'not-allowed' : 'pointer',
                      }}
                    >
                      <span>🚀</span> {modalDisparo.enviando ? 'Disparando...' : `Disparar para Todos (${totalContatos || 'Contatos'})`}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </ModalPortal>
        );
      })()}
    </div>
  );
}
