// src/pages/ControleNotas/ModalSelecionarDataRelatorio.jsx
import React, { useEffect, useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import {
  sincronizarControleNotasDoServidor,
  listarControleNotas,
  listarControleNotasExcluidas,
} from '../../services/controleNotasService';
import { getUser, isAdmin, listUsers } from '../../auth/auth';
import { api } from '../../api/client';
import { normalizarNomeFilial, isTodasFiliais } from '../../utils/filialUtils';
import '../../components/Visual Geral do Sistema/modal.css';

const MESES_LISTA = [
  { num: 1, nome: 'Janeiro' },
  { num: 2, nome: 'Fevereiro' },
  { num: 3, nome: 'Março' },
  { num: 4, nome: 'Abril' },
  { num: 5, nome: 'Maio' },
  { num: 6, nome: 'Junho' },
  { num: 7, nome: 'Julho' },
  { num: 8, nome: 'Agosto' },
  { num: 9, nome: 'Setembro' },
  { num: 10, nome: 'Outubro' },
  { num: 11, nome: 'Novembro' },
  { num: 12, nome: 'Dezembro' },
];

const FILIAIS_OPCOES = [
  'Todas',
  'Filial 1',
  'Filial 2',
  'Filial 3',
  'Filial 4',
  'Filial 5',
  'Filial 6',
  'Filial 7',
  'Filial Particular',
];

function getHojeIso() {
  const agora = new Date();
  const tzOffset = agora.getTimezoneOffset() * 60000;
  return new Date(agora.getTime() - tzOffset).toISOString().slice(0, 10);
}

function formatBR(isoDate) {
  if (!isoDate) return '';
  const [y, m, d] = String(isoDate).slice(0, 10).split('-');
  return d && m && y ? `${d}/${m}/${y}` : isoDate;
}

function calcularIntervaloSemana(dataBaseIso) {
  const [y, m, d] = String(dataBaseIso || getHojeIso()).split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  const diaSemana = dt.getDay(); // 0=Dom .. 6=Sáb
  const diffSeg = diaSemana === 0 ? -6 : 1 - diaSemana; // Segunda-feira
  const inicio = new Date(dt);
  inicio.setDate(dt.getDate() + diffSeg);
  const fim = new Date(inicio);
  fim.setDate(inicio.getDate() + 6); // Domingo

  const toIso = (x) =>
    `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
  return { inicio: toIso(inicio), fim: toIso(fim) };
}

export default function ModalSelecionarDataRelatorio({
  isOpen = false,
  onClose = () => {},
  onConfirm = () => {}, // (notasFiltradas, dataOuResumo, metaRelatorio)
}) {
  const usuarioLogado = getUser();
  const isUserAdmin = isAdmin(usuarioLogado) || isTodasFiliais(usuarioLogado);
  const filialUsuario = normalizarNomeFilial(
    usuarioLogado?.filial ||
      usuarioLogado?.user_filial ||
      localStorage.getItem('usuario_filial') ||
      'Filial 1'
  );

  const [tipoRelatorio, setTipoRelatorio] = useState('dia'); // 'dia' | 'semanal' | 'mensal' | 'anual'
  const [dataSelecionada, setDataSelecionada] = useState(getHojeIso());
  const [mesSelecionado, setMesSelecionado] = useState(() => new Date().getMonth() + 1);
  const [anoSelecionado, setAnoSelecionado] = useState(() => new Date().getFullYear());
  const [filialAdmin, setFilialAdmin] = useState('Todas');
  const [carregando, setCarregando] = useState(false);

  useEffect(() => {
    if (isOpen) {
      const hoje = new Date();
      setTipoRelatorio('dia');
      setDataSelecionada(getHojeIso());
      setMesSelecionado(hoje.getMonth() + 1);
      setAnoSelecionado(hoje.getFullYear());
      setFilialAdmin(isUserAdmin ? 'Todas' : filialUsuario);
      setCarregando(false);
    }
  }, [isOpen, isUserAdmin, filialUsuario]);

  useEffect(() => {
    const onEsc = (e) => e.key === 'Escape' && isOpen && !carregando && onClose();
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [isOpen, carregando, onClose]);

  const intervaloSemana = useMemo(
    () => calcularIntervaloSemana(dataSelecionada),
    [dataSelecionada]
  );

  if (!isOpen) return null;

  const handleSelecionarAtalhoDia = (diasAtras = 0) => {
    const d = new Date();
    d.setDate(d.getDate() - diasAtras);
    const tzOffset = d.getTimezoneOffset() * 60000;
    setDataSelecionada(new Date(d.getTime() - tzOffset).toISOString().slice(0, 10));
  };

  const handleGerar = async (e) => {
    e?.preventDefault();
    setCarregando(true);
    try {
      // 1. Puxa TODAS as notas de TODOS os usuários da filial (ou de todas as filiais se Admin escolher Todas)
      const [notasServidor, listaUsersLocal] = await Promise.all([
        sincronizarControleNotasDoServidor(usuarioLogado).catch(() => listarControleNotas(usuarioLogado)),
        Promise.resolve(listUsers()).catch(() => []),
      ]);

      let listaUsers = Array.isArray(listaUsersLocal) ? listaUsersLocal : [];
      if (listaUsers.length === 0) {
        try {
          const rU = await api.get('/users');
          if (Array.isArray(rU.data)) listaUsers = rU.data;
        } catch {}
      }

      const mapaUsersEmail = {};
      const mapaUsersId = {};
      listaUsers.forEach((u) => {
        const nome = String(u?.name || u?.nome || u?.username || '').trim();
        if (!nome) return;
        const em = String(u?.email || '').trim().toLowerCase();
        const uid = String(u?.id || '').trim();
        if (em) mapaUsersEmail[em] = nome;
        if (uid) mapaUsersId[uid] = nome;
      });

      // Combina notas ativas + notas excluídas (auditoria completa no relatório)
      const notasAtivas = Array.isArray(notasServidor) ? notasServidor : [];
      const notasExcluidas = listarControleNotasExcluidas(usuarioLogado);
      const idsAtivas = new Set(notasAtivas.map((n) => String(n.id)));
      const baseNotas = [
        ...notasAtivas,
        ...notasExcluidas.filter((e) => !idsAtivas.has(String(e.id))),
      ];
      const filialFiltro = isUserAdmin ? filialAdmin : filialUsuario;
      const filialFiltroNorm = normalizarNomeFilial(filialFiltro || '').toLowerCase();

      // 2. Filtra por Filial (todos os usuários cadastrados da filial)
      const notasDaFilial = baseNotas.filter((n) => {
        if (isUserAdmin && (!filialFiltro || filialFiltro === 'Todas')) return true;
        const nf = normalizarNomeFilial(n.filial || '').toLowerCase();
        return nf === filialFiltroNorm;
      });

      // 3. Filtra pelo Período escolhido (Dia / Semanal / Mensal / Anual)
      let labelPeriodo = '';
      let tituloTipo = '';
      let dataRefOut = '';

      const casaPeriodo = (dtIso) => {
        if (!dtIso) return false;
        if (tipoRelatorio === 'dia') return dtIso === dataSelecionada;
        if (tipoRelatorio === 'semanal') return dtIso >= intervaloSemana.inicio && dtIso <= intervaloSemana.fim;
        if (tipoRelatorio === 'mensal') {
          const ym = `${anoSelecionado}-${String(mesSelecionado).padStart(2, '0')}`;
          return dtIso.slice(0, 7) === ym;
        }
        if (tipoRelatorio === 'anual') return dtIso.slice(0, 4) === String(anoSelecionado);
        return true;
      };

      const notasNoPeriodo = notasDaFilial.filter((n) => {
        const dtIso = String(n.dataHoraEntrega || n.createdAt || n.dataEmissao || '').slice(0, 10);
        const dtExclIso = n.excluidaEm ? String(n.excluidaEm).slice(0, 10) : '';
        return casaPeriodo(dtIso) || (dtExclIso && casaPeriodo(dtExclIso));
      });

      if (tipoRelatorio === 'dia') {
        tituloTipo = 'Relatório do Dia';
        labelPeriodo = `Dia ${formatBR(dataSelecionada)}`;
        dataRefOut = dataSelecionada;
      } else if (tipoRelatorio === 'semanal') {
        tituloTipo = 'Relatório Semanal';
        labelPeriodo = `Semana de ${formatBR(intervaloSemana.inicio)} a ${formatBR(intervaloSemana.fim)}`;
        dataRefOut = `${intervaloSemana.inicio}_a_${intervaloSemana.fim}`;
      } else if (tipoRelatorio === 'mensal') {
        const nomeMes = MESES_LISTA.find((m) => m.num === Number(mesSelecionado))?.nome || mesSelecionado;
        tituloTipo = 'Relatório Mensal';
        labelPeriodo = `${nomeMes} / ${anoSelecionado}`;
        dataRefOut = `${anoSelecionado}-${String(mesSelecionado).padStart(2, '0')}`;
      } else {
        tituloTipo = 'Relatório Anual';
        labelPeriodo = `Ano ${anoSelecionado}`;
        dataRefOut = String(anoSelecionado);
      }

      // 4. Enriquece cada nota com o nome do usuário que a inseriu
      const notasEnriquecidas = notasNoPeriodo.map((n) => {
        const em = String(n.userEmail || n.user_email || n.criadoPorEmail || '').trim().toLowerCase();
        const uid = String(n.userId || n.user_id || '').trim();
        const nomeInseriu =
          n.usuarioInseriu ||
          n.usuarioNome ||
          n.operador ||
          n.criadoPor ||
          (em && mapaUsersEmail[em]) ||
          (uid && mapaUsersId[uid]) ||
          n.quemRecebeu ||
          em ||
          'Usuário não identificado';

        return {
          ...n,
          usuarioInseriu: nomeInseriu,
        };
      });

      if (notasEnriquecidas.length === 0) {
        toast.info(`Nenhuma nota encontrada para ${tituloTipo} (${labelPeriodo}). Abrindo relatório.`);
      } else {
        toast.success(`✅ ${notasEnriquecidas.length} nota(s) carregada(s) para ${tituloTipo} (${labelPeriodo})!`);
      }

      onConfirm(notasEnriquecidas, dataRefOut, {
        tipo: tipoRelatorio,
        tituloTipo,
        labelPeriodo,
        filial: filialFiltro || filialUsuario,
      });
    } catch (err) {
      console.error('Erro ao gerar relatório de notas:', err);
      toast.error('Falha ao consultar notas para o relatório.');
    } finally {
      setCarregando(false);
    }
  };

  const tiposCards = [
    { id: 'dia', icone: '📅', titulo: 'Relatório do Dia', desc: 'Notas de uma data específica' },
    { id: 'semanal', icone: '📆', titulo: 'Relatório Semanal', desc: 'Segunda a Domingo da semana' },
    { id: 'mensal', icone: '🗓️', titulo: 'Relatório Mensal', desc: 'Todas as notas do mês' },
    { id: 'anual', icone: '📊', titulo: 'Relatório Anual', desc: 'Consolidado do ano inteiro' },
  ];

  return (
    <div
      className="modal-overlay"
      onClick={() => !carregando && onClose()}
      role="dialog"
      aria-modal="true"
      style={{
        alignItems: 'center',
        padding: '16px',
        zIndex: 999999,
        backgroundColor: 'rgba(0, 0, 0, 0.85)',
      }}
    >
      <div
        className="modal-card"
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: '560px',
          width: '95%',
          backgroundColor: '#18181c',
          border: '1px solid #27272a',
          borderRadius: '16px',
          padding: '22px',
          boxShadow: '0 20px 50px rgba(0, 0, 0, 0.7)',
        }}
      >
        {/* Cabeçalho */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: '16px',
            borderBottom: '1px solid #27272a',
            paddingBottom: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '10px',
                backgroundColor: 'rgba(16, 185, 129, 0.15)',
                border: '1px solid rgba(16, 185, 129, 0.35)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '1.25rem',
              }}
            >
              📑
            </div>
            <div>
              <h3 style={{ margin: 0, color: '#f8fafc', fontSize: '1.12rem', fontWeight: 800 }}>
                Gerar Relatório de Notas
              </h3>
              <span style={{ fontSize: '0.76rem', color: '#94a3b8' }}>
                Puxa todas as notas de todos os usuários da filial com identificação de quem inseriu
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={carregando}
            style={{
              background: 'transparent',
              border: 'none',
              color: '#94a3b8',
              fontSize: '1.25rem',
              cursor: 'pointer',
              padding: '4px 8px',
            }}
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleGerar} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {/* Escolha do Tipo de Relatório */}
          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '8px' }}>
              Selecione o Tipo de Relatório:
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '8px' }}>
              {tiposCards.map((item) => {
                const ativo = tipoRelatorio === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTipoRelatorio(item.id)}
                    style={{
                      padding: '10px 12px',
                      borderRadius: '10px',
                      textAlign: 'left',
                      cursor: 'pointer',
                      border: ativo ? '1.5px solid #10b981' : '1px solid #27272a',
                      background: ativo ? 'rgba(16, 185, 129, 0.16)' : '#0f172a',
                      color: ativo ? '#ecfdf5' : '#cbd5e1',
                      transition: 'all 0.2s',
                    }}
                  >
                    <div style={{ fontSize: '13px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span>{item.icone}</span>
                      <span>{item.titulo}</span>
                    </div>
                    <div style={{ fontSize: '11px', color: ativo ? '#a7f3d0' : '#94a3b8', marginTop: '2px' }}>
                      {item.desc}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Controles do Período */}
          {tipoRelatorio === 'dia' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <label style={{ fontSize: '12px', fontWeight: 700, color: '#cbd5e1' }}>
                Data do Relatório:
              </label>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <input
                  type="date"
                  value={dataSelecionada}
                  onChange={(e) => setDataSelecionada(e.target.value)}
                  required
                  style={{
                    flex: 1,
                    padding: '9px 12px',
                    borderRadius: '8px',
                    border: '1px solid #334155',
                    background: '#0f172a',
                    color: '#f8fafc',
                    fontSize: '13px',
                  }}
                />
                <button
                  type="button"
                  onClick={() => handleSelecionarAtalhoDia(0)}
                  style={{ padding: '8px 10px', borderRadius: '8px', border: '1px solid #334155', background: '#1e293b', color: '#e2e8f0', cursor: 'pointer', fontSize: '12px', fontWeight: 600 }}
                >
                  Hoje
                </button>
                <button
                  type="button"
                  onClick={() => handleSelecionarAtalhoDia(1)}
                  style={{ padding: '8px 10px', borderRadius: '8px', border: '1px solid #334155', background: '#1e293b', color: '#e2e8f0', cursor: 'pointer', fontSize: '12px', fontWeight: 600 }}
                >
                  Ontem
                </button>
              </div>
            </div>
          )}

          {tipoRelatorio === 'semanal' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <label style={{ fontSize: '12px', fontWeight: 700, color: '#cbd5e1' }}>
                Selecione qualquer dia da semana desejada:
              </label>
              <input
                type="date"
                value={dataSelecionada}
                onChange={(e) => setDataSelecionada(e.target.value)}
                required
                style={{
                  padding: '9px 12px',
                  borderRadius: '8px',
                  border: '1px solid #334155',
                  background: '#0f172a',
                  color: '#f8fafc',
                  fontSize: '13px',
                }}
              />
              <div style={{ fontSize: '12px', color: '#38bdf8', fontWeight: 600 }}>
                📆 Período da semana: {formatBR(intervaloSemana.inicio)} até {formatBR(intervaloSemana.fim)}
              </div>
            </div>
          )}

          {tipoRelatorio === 'mensal' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr', gap: '10px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '4px' }}>
                  Mês de Referência:
                </label>
                <select
                  value={mesSelecionado}
                  onChange={(e) => setMesSelecionado(Number(e.target.value))}
                  style={{
                    width: '100%',
                    padding: '9px 10px',
                    borderRadius: '8px',
                    border: '1px solid #334155',
                    background: '#0f172a',
                    color: '#f8fafc',
                    fontSize: '13px',
                  }}
                >
                  {MESES_LISTA.map((m) => (
                    <option key={m.num} value={m.num}>
                      {m.nome}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '4px' }}>
                  Ano:
                </label>
                <input
                  type="number"
                  min={2020}
                  max={2035}
                  value={anoSelecionado}
                  onChange={(e) => setAnoSelecionado(Number(e.target.value))}
                  style={{
                    width: '100%',
                    padding: '9px 10px',
                    borderRadius: '8px',
                    border: '1px solid #334155',
                    background: '#0f172a',
                    color: '#f8fafc',
                    fontSize: '13px',
                    boxSizing: 'border-box',
                  }}
                />
              </div>
            </div>
          )}

          {tipoRelatorio === 'anual' && (
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '4px' }}>
                Ano de Referência:
              </label>
              <input
                type="number"
                min={2020}
                max={2035}
                value={anoSelecionado}
                onChange={(e) => setAnoSelecionado(Number(e.target.value))}
                style={{
                  width: '100%',
                  padding: '9px 12px',
                  borderRadius: '8px',
                  border: '1px solid #334155',
                  background: '#0f172a',
                  color: '#f8fafc',
                  fontSize: '14px',
                  fontWeight: 700,
                  boxSizing: 'border-box',
                }}
              />
            </div>
          )}

          {/* Filial abrangida */}
          <div
            style={{
              padding: '10px 12px',
              borderRadius: '10px',
              background: 'rgba(56, 189, 248, 0.08)',
              border: '1px solid rgba(56, 189, 248, 0.28)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '10px',
              flexWrap: 'wrap',
            }}
          >
            <span style={{ fontSize: '12px', color: '#bae6fd', fontWeight: 600 }}>
              {isUserAdmin
                ? '🏢 Filial do Relatório (Seleção exclusiva ADMIN):'
                : '🏢 Filial do Relatório (todos os usuários da sua filial):'}
            </span>
            {isUserAdmin ? (
              <select
                value={filialAdmin}
                onChange={(e) => setFilialAdmin(e.target.value)}
                style={{
                  padding: '6px 10px',
                  borderRadius: '7px',
                  border: '1px solid rgba(56, 189, 248, 0.45)',
                  background: '#0f172a',
                  color: '#38bdf8',
                  fontSize: '12.5px',
                  fontWeight: 700,
                }}
              >
                {FILIAIS_OPCOES.map((f) => (
                  <option key={f} value={f}>
                    {f === 'Todas' ? 'Todas as Filiais' : f}
                  </option>
                ))}
              </select>
            ) : (
              <span
                style={{
                  padding: '5px 10px',
                  borderRadius: '7px',
                  border: '1px solid rgba(56, 189, 248, 0.35)',
                  background: 'rgba(15, 23, 42, 0.85)',
                  color: '#38bdf8',
                  fontSize: '12.5px',
                  fontWeight: 700,
                }}
                title="Somente o Administrador pode selecionar outras filiais"
              >
                🔒 {filialUsuario}
              </span>
            )}
          </div>

          {/* Botões */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '4px' }}>
            <button
              type="button"
              onClick={onClose}
              disabled={carregando}
              style={{
                padding: '9px 16px',
                borderRadius: '8px',
                border: '1px solid #334155',
                background: 'transparent',
                color: '#cbd5e1',
                cursor: 'pointer',
                fontWeight: 600,
                fontSize: '13px',
              }}
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={carregando}
              style={{
                padding: '9px 18px',
                borderRadius: '8px',
                border: 'none',
                background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                color: '#ffffff',
                cursor: 'pointer',
                fontWeight: 700,
                fontSize: '13px',
                boxShadow: '0 4px 14px rgba(16, 185, 129, 0.35)',
              }}
            >
              {carregando ? '⏳ Buscando Notas...' : '📑 Gerar Relatório'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
