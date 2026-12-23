// src/pages/Pecuaria/PecuariaPage.jsx
// Tela do PEÃO (Campo / Curral) — Gestão de Pecuária com suporte Offline/Online
import React, { useEffect, useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import {
  carregarDadosPecuaria,
  salvarRegistroPecuaria,
  excluirRegistroPecuaria,
  sincronizarPendentesPecuaria,
  comprimirFotoCampo,
} from '../../services/pecuariaService';
import { getUser, isAdmin } from '../../auth/auth';
import api from '../../api/client';
import PecuariaGestorDashboard from './PecuariaGestorDashboard';
import './pecuaria.css';

const VACINAS_PRESETS = [
  'Febre Aftosa',
  'Brucelose',
  'Raiva Bovina',
  'Clostridiose (Carbúnculo)',
  'Vermífugo / Ivermectina',
  'Carrapaticida / Mosquicida',
  'Antibiótico (Oxitetraciclina)',
  'Anti-inflamatório',
  'Vitamina ADE / Mineral',
  'Outro Medicamento',
];

const MOTIVOS_MORTE = [
  'Doença / Infecção',
  'Acidente / Fratura',
  'Picada de Cobra',
  'Descarga Elétrica (Raio)',
  'Complicação no Parto',
  'Intoxicação / Planta Tóxica',
  'Ataque de Predador',
  'Causa Desconhecida',
  'Outro',
];

const TIPOS_LESAO = [
  'Pata / Casco Quebrado',
  'Ferimento / Corte',
  'Bicheira / Miíase',
  'Problema Ocular (Ceratoconjuntivite)',
  'Parto Difícil / Pós-parto',
  'Fraqueza / Desnutrição',
  'Diarreia / Febre',
  'Outro',
];

export default function PecuariaPage() {
  const [registros, setRegistros] = useState([]);
  const [online, setOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine !== false : true);
  const [pendentes, setPendentes] = useState(0);
  const [sincronizando, setSincronizando] = useState(false);
  const [abaAtiva, setAbaAtiva] = useState('pastos');
  const [buscaBrinco, setBuscaBrinco] = useState('');
  const [modalAberto, setModalAberto] = useState(null); // 'pasto' | 'contagem' | 'transferencia' | 'pesagem' | 'vacina' | 'morte' | 'enfermaria'
  const [fotoLightbox, setFotoLightbox] = useState(null);
  const [vacinaDetalhePeao, setVacinaDetalhePeao] = useState(null);
  const [idParaExcluirPeao, setIdParaExcluirPeao] = useState(null);
  const [alertaNovoAgendamento, setAlertaNovoAgendamento] = useState(null);
  const [modoTelaManual, setModoTelaManual] = useState(null); // null (auto) | 'gestor' | 'peao'
  const [perfilRemotoUsuario, setPerfilRemotoUsuario] = useState(null); // 'GESTOR' | 'PEAO' | null

  const usuarioAtual = useMemo(() => getUser() || {}, []);
  const ehAdminPecuaria = useMemo(
    () => isAdmin(usuarioAtual) || String(usuarioAtual?.role || '').toUpperCase() === 'ADMIN',
    [usuarioAtual]
  );

  // Busca as permissões mais recentes do usuário no MySQL (GET /users) para refletir troca PEÃO <-> GESTOR em tempo real
  const verificarPerfilNoServidor = async () => {
    const email = String(usuarioAtual?.email || '').trim().toLowerCase();
    if (!email || ehAdminPecuaria) return;
    try {
      const resp = await api.get('/users', { timeout: 6000 });
      const lista = Array.isArray(resp.data) ? resp.data : (Array.isArray(resp.data?.users) ? resp.data.users : []);
      const meu = lista.find((u) => String(u?.email || '').trim().toLowerCase() === email);
      if (meu) {
        const perms = Array.isArray(meu.permissions) ? meu.permissions.map((p) => String(p || '').toLowerCase()) : [];
        if (perms.includes('pecuaria-gestor')) {
          setPerfilRemotoUsuario('GESTOR');
        } else if (perms.includes('pecuaria-peao')) {
          setPerfilRemotoUsuario('PEAO');
        }
      }
    } catch {}
  };

  const ehGestorPecuaria = useMemo(() => {
    if (ehAdminPecuaria) return true;
    if (perfilRemotoUsuario) return perfilRemotoUsuario === 'GESTOR';
    const permsUsuario = Array.isArray(usuarioAtual?.permissions)
      ? usuarioAtual.permissions.map((p) => String(p || '').toLowerCase())
      : [];
    if (permsUsuario.includes('pecuaria-gestor')) return true;
    if (permsUsuario.includes('pecuaria-peao')) return false;
    const role = String(usuarioAtual?.role || '').toUpperCase();
    const email = String(usuarioAtual?.email || '').toLowerCase().trim();
    const cargo = String(usuarioAtual?.cargo || usuarioAtual?.funcao || usuarioAtual?.perfil || '').toLowerCase();
    const perfilCad = registros.find(
      (r) => r.tipo === 'usuario_perfil' && String(r.email || '').toLowerCase().trim() === email
    );
    if (perfilCad) return String(perfilCad.perfil || '').toUpperCase() === 'GESTOR';
    try {
      const mapaLocal = JSON.parse(localStorage.getItem('jsa_pecuaria_perfis_map_v1') || '{}');
      if (mapaLocal && mapaLocal[email]?.perfil) {
        return String(mapaLocal[email].perfil).toUpperCase() === 'GESTOR';
      }
    } catch {}
    if (usuarioAtual?.pecuariaPerfil) {
      return String(usuarioAtual.pecuariaPerfil).toUpperCase() === 'GESTOR';
    }
    if (role === 'GESTOR') return true;
    if (cargo.includes('gestor') || cargo.includes('gerente') || cargo.includes('diretor')) return true;
    return false;
  }, [usuarioAtual, registros, ehAdminPecuaria, perfilRemotoUsuario]);

  // Somente o ADMIN pode alternar entre as duas visões; GESTOR vê só Gestor e PEÃO vê só Peão
  const modoTelaAtivo = ehAdminPecuaria
    ? (modoTelaManual || 'gestor')
    : (ehGestorPecuaria ? 'gestor' : 'peao');

  // Estados dos formulários
  const [formPasto, setFormPasto] = useState({ nome: '', lote: '', quantidadeAtual: '0', capacidade: '100', areaHa: '' });
  const [formContagem, setFormContagem] = useState({ pastoId: '', quantidadeContada: '0', observacoes: '' });
  const [formTransf, setFormTransf] = useState({
    modo: 'lote',
    origemId: '',
    destinoId: '',
    quantidade: '1',
    brinco: '',
    motivo: 'Rotação de Pastagem',
    observacoes: '',
  });
  const [formPesagem, setFormPesagem] = useState({
    brinco: '',
    rfid: '',
    pesoKg: '',
    pastoId: '',
    categoria: 'Boi Gordo',
    observacoes: '',
  });
  const [formVacina, setFormVacina] = useState({
    modo: 'lote',
    pastoId: '',
    brinco: '',
    quantidadeCabecas: '1',
    medicamento: VACINAS_PRESETS[0],
    medicamentoOutro: '',
    doseMl: '',
    via: 'Subcutânea',
    loteFrasco: '',
    proximaDose: '',
    observacoes: '',
  });
  const [formMorte, setFormMorte] = useState({
    brinco: '',
    pastoId: '',
    motivo: MOTIVOS_MORTE[0],
    fotoBase64: '',
    observacoes: '',
  });
  const [formEnfermaria, setFormEnfermaria] = useState({
    brinco: '',
    pastoOrigemId: '',
    lesao: TIPOS_LESAO[0],
    gravidade: 'Moderada',
    tratamento: '',
    moverParaEnfermaria: true,
    fotoBase64: '',
    observacoes: '',
  });
  const [formEntrada, setFormEntrada] = useState({
    modo: 'individual', // 'individual' | 'lote'
    brinco: '',
    rfid: '',
    sisbov: '',
    origem: 'Compra / Chegada Externa',
    gta: '',
    raca: 'Nelore',
    sexo: 'Macho',
    categoria: 'Garrote',
    pesoChegadaKg: '',
    distribuicaoPastos: [{ pastoId: '', quantidade: '1' }],
    observacoes: '',
  });

  const recarregar = async () => {
    const res = await carregarDadosPecuaria();
    setRegistros(res.registros || []);
    setOnline(res.online);
    setPendentes(res.pendentes || 0);
  };

  useEffect(() => {
    recarregar();
    verificarPerfilNoServidor();
    const onOnline = () => {
      setOnline(true);
      verificarPerfilNoServidor();
      handleSincronizar(true);
    };
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    const timer = setInterval(() => {
      if (navigator.onLine !== false && document.visibilityState === 'visible') {
        verificarPerfilNoServidor();
        handleSincronizar(true);
        recarregar();
      }
    }, 5000);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      clearInterval(timer);
    };
  }, []);

  const handleSincronizar = async (silencioso = false) => {
    if (sincronizando) return;
    setSincronizando(true);
    try {
      const res = await sincronizarPendentesPecuaria();
      setOnline(res.online);
      setPendentes(res.remaining);
      if (res.synced > 0) {
        if (!silencioso) toast.success(`☁️ ${res.synced} registro(s) sincronizado(s) com o servidor!`);
        await recarregar();
      } else if (!silencioso) {
        if (res.online) {
          toast.info('✅ Tudo sincronizado! Nenhuma pendência na fila.');
          await recarregar();
        } else {
          toast.warn('📴 Sem conexão com o servidor. Os dados continuam salvos no aparelho.');
        }
      }
    } finally {
      setSincronizando(false);
    }
  };

  // Listas derivadas por tipo
  const pastos = useMemo(
    () => registros.filter((r) => r.tipo === 'pasto').sort((a, b) => String(a.nome || '').localeCompare(String(b.nome || ''))),
    [registros]
  );
  const animais = useMemo(() => registros.filter((r) => r.tipo === 'animal'), [registros]);
  const contagens = useMemo(() => registros.filter((r) => r.tipo === 'contagem'), [registros]);
  const transferencias = useMemo(() => registros.filter((r) => r.tipo === 'transferencia'), [registros]);
  const pesagens = useMemo(() => registros.filter((r) => r.tipo === 'pesagem'), [registros]);
  const vacinas = useMemo(() => registros.filter((r) => r.tipo === 'vacina'), [registros]);
  const mortes = useMemo(() => registros.filter((r) => r.tipo === 'morte'), [registros]);
  const enfermaria = useMemo(() => registros.filter((r) => r.tipo === 'enfermaria'), [registros]);
  const entradas = useMemo(() => registros.filter((r) => r.tipo === 'entrada'), [registros]);
  const campanhas = useMemo(() => registros.filter((r) => r.tipo === 'campanha_sanitaria'), [registros]);
  const abates = useMemo(() => registros.filter((r) => r.tipo === 'abate'), [registros]);

  // Consolida todos os agendamentos criados pelo Gestor (Campanhas Sanitárias + Embarques / Abates)
  const agendamentosGestor = useMemo(() => {
    const listaCamp = campanhas.map((c) => ({
      ...c,
      _tipoAgendamento: 'campanha',
      _chaveAlerta: `${c.id}_${c.updatedAt || c.createdAt || ''}`,
      _titulo: c.nome || 'Campanha Sanitária',
      _data: c.dataPrevista || '',
      _pasto: c.pastoNome || 'Todos os Pastos',
      _detalhe: `💉 ${c.medicamento || 'Vacina'}${c.carenciaDias ? ` • Carência: ${c.carenciaDias}d` : ''}`,
    }));
    const listaAbate = abates.map((ab) => ({
      ...ab,
      _tipoAgendamento: 'abate',
      _chaveAlerta: `${ab.id}_${ab.updatedAt || ab.createdAt || ''}`,
      _titulo: `Abate / Embarque — ${ab.frigorifico || 'Frigorífico'} (Romaneio ${ab.romaneio || '—'})`,
      _data: ab.dataEmbarque || '',
      _pasto: `${ab.pastoNome || '—'} (${ab.quantidadeCabecas || 0} cab.)`,
      _detalhe: `🚛 ${ab.quantidadeCabecas || 0} cab. • Peso Vivo: ${ab.pesoVivoTotalKg || 0} kg • Carcaça: ${ab.pesoCarcacaKg || 0} kg (${ab.arrobasTotais || 0} @)`,
    }));
    return [...listaAbate, ...listaCamp].sort(
      (a, b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0)
    );
  }, [campanhas, abates]);

  const fmtDataBR = (isoDate) => {
    if (!isoDate) return '—';
    const s = String(isoDate).slice(0, 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
      const [y, m, d] = s.split('-');
      return `${d}/${m}/${y}`;
    }
    return s;
  };

  // Detecta novos agendamentos (Campanhas ou Abates) criados/editados pelo Gestor e exibe alerta em destaque na tela do Peão
  useEffect(() => {
    if (modoTelaAtivo !== 'peao' || agendamentosGestor.length === 0) return;
    try {
      const vistas = JSON.parse(localStorage.getItem('jsa_pecuaria_alertas_gestor_vistos_v1') || '[]');
      const setVistas = new Set(Array.isArray(vistas) ? vistas : []);
      const novo = agendamentosGestor.find((ag) => ag?._chaveAlerta && !setVistas.has(ag._chaveAlerta));
      if (novo) {
        setAlertaNovoAgendamento(novo);
      }
    } catch {}
  }, [agendamentosGestor, modoTelaAtivo]);

  const marcarAlertaAgendamentoVisto = (agendamento) => {
    if (agendamento?._chaveAlerta) {
      try {
        const vistas = JSON.parse(localStorage.getItem('jsa_pecuaria_alertas_gestor_vistos_v1') || '[]');
        const next = Array.from(new Set([...(Array.isArray(vistas) ? vistas : []), agendamento._chaveAlerta]));
        localStorage.setItem('jsa_pecuaria_alertas_gestor_vistos_v1', JSON.stringify(next));
      } catch {}
    }
    setAlertaNovoAgendamento(null);
  };

  const confirmarEmbarquePeao = async (ab) => {
    await salvarRegistroPecuaria({
      ...ab,
      statusEmbarque: 'Embarcado / Conferido pelo Peão',
      embarcadoEm: new Date().toISOString(),
      compartilhado: true,
    });
    toast.success(`🚛 Embarque ${ab.romaneio} confirmado pelo Peão!`);
    await recarregar();
  };
  const vacinasOpcoes = useMemo(() => {
    const customMeds = registros
      .filter((r) => r.tipo === 'cadastro_medicamento' && r.nome)
      .map((r) => String(r.nome).trim());
    return Array.from(new Set([...customMeds, ...VACINAS_PRESETS]));
  }, [registros]);

  const totalCabecasAtivas = useMemo(
    () => pastos.reduce((acc, p) => acc + Math.max(0, Number(p.quantidadeAtual) || 0), 0),
    [pastos]
  );
  const enfermariaAtivos = useMemo(
    () => enfermaria.filter((e) => e.status !== 'Alta'),
    [enfermaria]
  );
  const pesagensHoje = useMemo(() => {
    const hoje = new Date().toISOString().slice(0, 10);
    return pesagens.filter((p) => String(p.createdAt || '').slice(0, 10) === hoje).length;
  }, [pesagens]);

  // Busca rápida por Brinco ou RFID
  const resultadoBuscaBrinco = useMemo(() => {
    const q = buscaBrinco.trim().toLowerCase();
    if (!q) return null;
    const matchText = (val) => String(val || '').toLowerCase().includes(q);
    const animal = animais.find((a) => matchText(a.brinco) || matchText(a.rfid));
    const histPesagens = pesagens.filter((p) => matchText(p.brinco) || matchText(p.rfid));
    const histVacinas = vacinas.filter((v) => matchText(v.brinco));
    const histEnferm = enfermaria.filter((e) => matchText(e.brinco));
    const histMortes = mortes.filter((m) => matchText(m.brinco));
    const histTransf = transferencias.filter((t) => matchText(t.brinco));

    if (!animal && !histPesagens.length && !histVacinas.length && !histEnferm.length && !histMortes.length && !histTransf.length) {
      return { notFound: true, query: buscaBrinco.trim() };
    }
    const brincoExib = animal?.brinco || histPesagens[0]?.brinco || histEnferm[0]?.brinco || histMortes[0]?.brinco || buscaBrinco.trim();
    const pastoObj = pastos.find((p) => p.id === animal?.pastoId);
    return {
      notFound: false,
      brinco: brincoExib,
      rfid: animal?.rfid || histPesagens[0]?.rfid || '—',
      pastoNome: pastoObj?.nome || animal?.pastoNome || 'Não informado',
      pastoId: animal?.pastoId || '',
      categoria: animal?.categoria || histPesagens[0]?.categoria || '—',
      ultimoPeso: animal?.ultimoPesoKg ?? histPesagens[0]?.pesoKg ?? null,
      status: histMortes.length > 0 ? 'Óbito' : enfermariaAtivos.some((e) => matchText(e.brinco)) ? 'Em Enfermaria' : (animal?.status || 'Ativo'),
      histPesagens,
      histVacinas,
      histEnferm,
      histMortes,
      histTransf,
    };
  }, [buscaBrinco, animais, pesagens, vacinas, enfermaria, mortes, transferencias, pastos, enfermariaAtivos]);

  // Helpers para abrir modais já pré-preenchidos
  const abrirModal = (tipo, extras = {}) => {
    const primeiroPastoId = pastos[0]?.id || '';
    const segundoPastoId = pastos[1]?.id || primeiroPastoId;
    if (tipo === 'contagem') {
      const pId = extras.pastoId || primeiroPastoId;
      const pObj = pastos.find((p) => p.id === pId);
      setFormContagem({ pastoId: pId, quantidadeContada: String(pObj?.quantidadeAtual ?? 0), observacoes: '' });
    } else if (tipo === 'transferencia') {
      setFormTransf({
        modo: extras.brinco ? 'individual' : 'lote',
        origemId: extras.pastoId || primeiroPastoId,
        destinoId: segundoPastoId,
        quantidade: '1',
        brinco: extras.brinco || '',
        motivo: 'Rotação de Pastagem',
        observacoes: '',
      });
    } else if (tipo === 'pesagem') {
      setFormPesagem({
        brinco: extras.brinco || '',
        rfid: extras.rfid && extras.rfid !== '—' ? extras.rfid : '',
        pesoKg: '',
        pastoId: extras.pastoId || primeiroPastoId,
        categoria: extras.categoria && extras.categoria !== '—' ? extras.categoria : 'Boi Gordo',
        observacoes: '',
      });
    } else if (tipo === 'vacina') {
      const targetPastoId = extras.pastoId && extras.pastoId !== 'todos' ? extras.pastoId : primeiroPastoId;
      const medPreset = extras.medicamento && vacinasOpcoes.includes(extras.medicamento) ? extras.medicamento : (extras.medicamento ? 'Outro Medicamento' : VACINAS_PRESETS[0]);
      setFormVacina({
        modo: extras.brinco ? 'individual' : 'lote',
        pastoId: targetPastoId,
        brinco: extras.brinco || '',
        quantidadeCabecas: String(pastos.find((p) => p.id === targetPastoId)?.quantidadeAtual || 1),
        medicamento: medPreset,
        medicamentoOutro: extras.medicamento && !vacinasOpcoes.includes(extras.medicamento) ? extras.medicamento : '',
        doseMl: '',
        via: 'Subcutânea',
        loteFrasco: '',
        proximaDose: '',
        observacoes: extras.campanhaNome ? `Campanha: ${extras.campanhaNome}` : '',
      });
    } else if (tipo === 'morte') {
      setFormMorte({
        brinco: extras.brinco || '',
        pastoId: extras.pastoId || primeiroPastoId,
        motivo: MOTIVOS_MORTE[0],
        fotoBase64: '',
        observacoes: '',
      });
    } else if (tipo === 'enfermaria') {
      setFormEnfermaria({
        brinco: extras.brinco || '',
        pastoOrigemId: extras.pastoId || primeiroPastoId,
        lesao: TIPOS_LESAO[0],
        gravidade: 'Moderada',
        tratamento: '',
        moverParaEnfermaria: true,
        fotoBase64: '',
        observacoes: '',
      });
    } else if (tipo === 'pasto') {
      setFormPasto({ nome: '', lote: '', quantidadeAtual: '0', capacidade: '120', areaHa: '' });
    } else if (tipo === 'entrada') {
      setFormEntrada({
        modo: 'individual',
        brinco: extras.brinco || '',
        rfid: '',
        sisbov: '',
        origem: 'Compra / Chegada Externa',
        gta: '',
        raca: 'Nelore',
        sexo: 'Macho',
        categoria: 'Garrote',
        pesoChegadaKg: '',
        distribuicaoPastos: [{ pastoId: primeiroPastoId, quantidade: '1' }],
        observacoes: '',
      });
    }
    setModalAberto(tipo);
  };

  const atualizarOuCriarAnimal = async ({ brinco, rfid, pastoId, pastoNome, ultimoPesoKg, categoria, status }) => {
    const bClean = String(brinco || '').trim();
    if (!bClean) return;
    const existente = animais.find((a) => String(a.brinco || '').toLowerCase() === bClean.toLowerCase());
    await salvarRegistroPecuaria({
      ...(existente || {}),
      id: existente?.id || `pec_animal_${bClean.replace(/[^a-zA-Z0-9]/g, '_')}`,
      tipo: 'animal',
      brinco: bClean,
      rfid: rfid !== undefined ? rfid : (existente?.rfid || ''),
      pastoId: pastoId !== undefined ? pastoId : (existente?.pastoId || ''),
      pastoNome: pastoNome !== undefined ? pastoNome : (existente?.pastoNome || ''),
      ultimoPesoKg: ultimoPesoKg !== undefined ? ultimoPesoKg : existente?.ultimoPesoKg,
      categoria: categoria !== undefined ? categoria : (existente?.categoria || ''),
      status: status !== undefined ? status : (existente?.status || 'Ativo'),
    });
  };

  const salvarEntradaAnimal = async (e) => {
    e.preventDefault();
    const distValidas = (formEntrada.distribuicaoPastos || [])
      .map((d) => ({
        pastoId: d.pastoId,
        quantidade: formEntrada.modo === 'individual' ? 1 : Math.max(1, Number(d.quantidade) || 0),
      }))
      .filter((d) => d.pastoId && d.quantidade > 0);

    if (distValidas.length === 0) {
      return toast.warn('Selecione ao menos um pasto de destino e quantidade válida.');
    }
    if (formEntrada.modo === 'individual' && !formEntrada.brinco.trim()) {
      return toast.warn('Informe o número do Brinco para entrada individual.');
    }

    const totalCabecasEntrada =
      formEntrada.modo === 'individual'
        ? 1
        : distValidas.reduce((acc, d) => acc + d.quantidade, 0);

    const pesoNum = formEntrada.pesoChegadaKg
      ? Number(String(formEntrada.pesoChegadaKg).replace(',', '.'))
      : undefined;

    // 1. Atualiza a contagem de cada pasto designado
    const resumoDestinos = [];
    for (const d of distValidas) {
      const pastoObj = pastos.find((p) => p.id === d.pastoId);
      if (pastoObj) {
        const qtdAlocar = formEntrada.modo === 'individual' ? 1 : d.quantidade;
        await salvarRegistroPecuaria({
          ...pastoObj,
          quantidadeAtual: (Number(pastoObj.quantidadeAtual) || 0) + qtdAlocar,
          compartilhado: true,
        });
        resumoDestinos.push({
          pastoId: pastoObj.id,
          pastoNome: pastoObj.nome,
          quantidade: qtdAlocar,
        });
      }
      if (formEntrada.modo === 'individual') break;
    }

    // 2. Registra a ficha de rastreabilidade (animal individual ou identificação do lote)
    const destinoPrincipal = resumoDestinos[0] || { pastoId: '', pastoNome: '—' };
    if (formEntrada.modo === 'individual' || formEntrada.brinco.trim()) {
      await salvarRegistroPecuaria({
        id: `pec_animal_${formEntrada.brinco.trim().replace(/[^a-zA-Z0-9]/g, '_')}_${Date.now().toString().slice(-4)}`,
        tipo: 'animal',
        brinco: formEntrada.brinco.trim(),
        rfid: formEntrada.rfid.trim(),
        sisbov: formEntrada.sisbov.trim(),
        origem: formEntrada.origem.trim() || 'Chegada / Entrada',
        gta: formEntrada.gta.trim(),
        raca: formEntrada.raca,
        sexo: formEntrada.sexo,
        categoria: formEntrada.categoria,
        pastoId: destinoPrincipal.pastoId,
        pastoNome: destinoPrincipal.pastoNome,
        ultimoPesoKg: Number.isFinite(pesoNum) && pesoNum > 0 ? pesoNum : undefined,
        status: 'Ativo',
        compartilhado: true,
      });
    }

    // 3. Registra o evento de entrada / chegada para histórico e auditoria do Gestor
    const res = await salvarRegistroPecuaria({
      tipo: 'entrada',
      modo: formEntrada.modo,
      brinco: formEntrada.brinco.trim() || `Lote (${totalCabecasEntrada} cab.)`,
      rfid: formEntrada.rfid.trim(),
      sisbov: formEntrada.sisbov.trim(),
      origem: formEntrada.origem.trim() || 'Chegada / Entrada',
      gta: formEntrada.gta.trim(),
      raca: formEntrada.raca,
      sexo: formEntrada.sexo,
      categoria: formEntrada.categoria,
      pesoChegadaKg: Number.isFinite(pesoNum) && pesoNum > 0 ? pesoNum : null,
      quantidadeTotal: totalCabecasEntrada,
      destinos: resumoDestinos,
      pastoNome: resumoDestinos.map((x) => `${x.pastoNome} (${x.quantidade})`).join(', '),
      observacoes: formEntrada.observacoes.trim(),
      compartilhado: true,
    });

    toast.success(
      `📥 Entrada de ${totalCabecasEntrada} cabeça(s) registrada e designada aos pastos${res.synced ? '!' : ' (Offline)!'}`
    );
    setModalAberto(null);
    await recarregar();
  };

  const salvarNovoPasto = async (e) => {
    e.preventDefault();
    if (!formPasto.nome.trim()) return toast.warn('Informe o nome do pasto.');
    const res = await salvarRegistroPecuaria({
      tipo: 'pasto',
      nome: formPasto.nome.trim(),
      lote: formPasto.lote.trim() || 'Lote Geral',
      quantidadeAtual: Math.max(0, Number(formPasto.quantidadeAtual) || 0),
      capacidade: Math.max(1, Number(formPasto.capacidade) || 100),
      areaHa: formPasto.areaHa ? Number(formPasto.areaHa) : null,
    });
    toast.success(res.synced ? '🌿 Pasto cadastrado e sincronizado!' : '🌿 Pasto salvo offline!');
    setModalAberto(null);
    await recarregar();
  };

  const salvarContagem = async (e) => {
    e.preventDefault();
    const pasto = pastos.find((p) => p.id === formContagem.pastoId);
    if (!pasto) return toast.warn('Selecione o pasto.');
    const qtdContada = Math.max(0, Number(formContagem.quantidadeContada) || 0);
    const qtdAnterior = Number(pasto.quantidadeAtual) || 0;
    const diferenca = qtdContada - qtdAnterior;

    await salvarRegistroPecuaria({
      ...pasto,
      quantidadeAtual: qtdContada,
      ultimaContagemEm: new Date().toISOString(),
    });
    const res = await salvarRegistroPecuaria({
      tipo: 'contagem',
      pastoId: pasto.id,
      pastoNome: pasto.nome,
      lote: pasto.lote || '',
      quantidadeAnterior: qtdAnterior,
      quantidadeContada: qtdContada,
      diferenca,
      observacoes: formContagem.observacoes.trim(),
    });
    toast.success(res.synced ? '🐄 Contagem salva e sincronizada!' : '🐄 Contagem salva offline!');
    setModalAberto(null);
    await recarregar();
  };

  const salvarTransferencia = async (e) => {
    e.preventDefault();
    const origem = pastos.find((p) => p.id === formTransf.origemId);
    const destino = pastos.find((p) => p.id === formTransf.destinoId);
    if (!origem || !destino) return toast.warn('Selecione o pasto de origem e destino.');
    if (origem.id === destino.id) return toast.warn('Origem e destino devem ser pastos diferentes.');
    if (formTransf.modo === 'individual' && !formTransf.brinco.trim()) {
      return toast.warn('Informe o número do Brinco / RFID.');
    }
    const qtd = formTransf.modo === 'individual' ? 1 : Math.max(1, Number(formTransf.quantidade) || 1);

    await salvarRegistroPecuaria({
      ...origem,
      quantidadeAtual: Math.max(0, (Number(origem.quantidadeAtual) || 0) - qtd),
    });
    await salvarRegistroPecuaria({
      ...destino,
      quantidadeAtual: (Number(destino.quantidadeAtual) || 0) + qtd,
    });
    if (formTransf.modo === 'individual') {
      await atualizarOuCriarAnimal({
        brinco: formTransf.brinco,
        pastoId: destino.id,
        pastoNome: destino.nome,
      });
    }
    const res = await salvarRegistroPecuaria({
      tipo: 'transferencia',
      modo: formTransf.modo,
      origemId: origem.id,
      origemNome: origem.nome,
      destinoId: destino.id,
      destinoNome: destino.nome,
      quantidade: qtd,
      brinco: formTransf.brinco.trim(),
      motivo: formTransf.motivo,
      observacoes: formTransf.observacoes.trim(),
    });
    toast.success(res.synced ? '🚚 Transferência registrada e sincronizada!' : '🚚 Transferência salva offline!');
    setModalAberto(null);
    await recarregar();
  };

  const salvarPesagem = async (e, continuarProximo = false) => {
    e.preventDefault();
    const brinco = formPesagem.brinco.trim();
    const pesoKg = Number(String(formPesagem.pesoKg).replace(',', '.'));
    if (!brinco && !formPesagem.rfid.trim()) return toast.warn('Informe o Brinco ou RFID.');
    if (!Number.isFinite(pesoKg) || pesoKg <= 0) return toast.warn('Informe um peso válido (kg).');

    const pasto = pastos.find((p) => p.id === formPesagem.pastoId);
    const chaveBusca = (brinco || formPesagem.rfid).toLowerCase();
    const pesoAnteriorObj = pesagens.find(
      (p) => String(p.brinco || '').toLowerCase() === chaveBusca || String(p.rfid || '').toLowerCase() === chaveBusca
    );
    const pesoAnteriorKg = pesoAnteriorObj ? Number(pesoAnteriorObj.pesoKg) : null;
    const ganhoKg = pesoAnteriorKg !== null ? Number((pesoKg - pesoAnteriorKg).toFixed(2)) : null;

    await atualizarOuCriarAnimal({
      brinco: brinco || formPesagem.rfid.trim(),
      rfid: formPesagem.rfid.trim(),
      pastoId: pasto?.id || '',
      pastoNome: pasto?.nome || '',
      ultimoPesoKg: pesoKg,
      categoria: formPesagem.categoria,
      status: 'Ativo',
    });

    const res = await salvarRegistroPecuaria({
      tipo: 'pesagem',
      brinco: brinco || formPesagem.rfid.trim(),
      rfid: formPesagem.rfid.trim(),
      pesoKg,
      pesoAnteriorKg,
      ganhoKg,
      pastoId: pasto?.id || '',
      pastoNome: pasto?.nome || '',
      categoria: formPesagem.categoria,
      observacoes: formPesagem.observacoes.trim(),
    });

    toast.success(
      `⚖️ Pesagem ${pesoKg} kg registrada${ganhoKg !== null ? ` (${ganhoKg >= 0 ? '+' : ''}${ganhoKg} kg)` : ''}${res.synced ? '' : ' (Offline)'}!`
    );
    await recarregar();
    if (continuarProximo) {
      setFormPesagem((prev) => ({ ...prev, brinco: '', rfid: '', pesoKg: '', observacoes: '' }));
    } else {
      setModalAberto(null);
    }
  };

  const salvarVacina = async (e) => {
    e.preventDefault();
    const medNome =
      formVacina.medicamento === 'Outro Medicamento'
        ? formVacina.medicamentoOutro.trim()
        : formVacina.medicamento;
    if (!medNome) return toast.warn('Informe o nome da vacina ou medicamento.');
    if (formVacina.modo === 'individual' && !formVacina.brinco.trim()) {
      return toast.warn('Informe o Brinco / RFID do animal.');
    }
    const pasto = pastos.find((p) => p.id === formVacina.pastoId);
    const res = await salvarRegistroPecuaria({
      tipo: 'vacina',
      modo: formVacina.modo,
      pastoId: pasto?.id || '',
      pastoNome: pasto?.nome || '',
      brinco: formVacina.modo === 'individual' ? formVacina.brinco.trim() : '',
      quantidadeCabecas: formVacina.modo === 'individual' ? 1 : Math.max(1, Number(formVacina.quantidadeCabecas) || 1),
      medicamento: medNome,
      doseMl: formVacina.doseMl.trim(),
      via: formVacina.via,
      loteFrasco: formVacina.loteFrasco.trim(),
      proximaDose: formVacina.proximaDose,
      observacoes: formVacina.observacoes.trim(),
    });
    toast.success(res.synced ? '💉 Aplicação registrada e sincronizada!' : '💉 Aplicação salva offline!');
    setModalAberto(null);
    await recarregar();
  };

  const handleFotoUpload = async (file, target) => {
    if (!file) return;
    try {
      const b64 = await comprimirFotoCampo(file);
      if (target === 'morte') setFormMorte((p) => ({ ...p, fotoBase64: b64 }));
      if (target === 'enfermaria') setFormEnfermaria((p) => ({ ...p, fotoBase64: b64 }));
    } catch {
      toast.error('Não foi possível processar a foto.');
    }
  };

  const salvarMorte = async (e) => {
    e.preventDefault();
    const pasto = pastos.find((p) => p.id === formMorte.pastoId);
    if (!pasto) return toast.warn('Selecione o pasto.');
    if (!formMorte.motivo) return toast.warn('Selecione o motivo da morte.');

    await salvarRegistroPecuaria({
      ...pasto,
      quantidadeAtual: Math.max(0, (Number(pasto.quantidadeAtual) || 0) - 1),
    });
    if (formMorte.brinco.trim()) {
      await atualizarOuCriarAnimal({
        brinco: formMorte.brinco,
        pastoId: pasto.id,
        pastoNome: pasto.nome,
        status: 'Óbito',
      });
    }
    const res = await salvarRegistroPecuaria({
      tipo: 'morte',
      brinco: formMorte.brinco.trim() || 'Sem brinco',
      pastoId: pasto.id,
      pastoNome: pasto.nome,
      motivo: formMorte.motivo,
      fotoBase64: formMorte.fotoBase64,
      observacoes: formMorte.observacoes.trim(),
    });
    toast.success(res.synced ? '☠️ Baixa por morte registrada e sincronizada!' : '☠️ Baixa por morte salva offline!');
    setModalAberto(null);
    await recarregar();
  };

  const salvarEnfermaria = async (e) => {
    e.preventDefault();
    if (!formEnfermaria.brinco.trim()) return toast.warn('Informe o Brinco / RFID do animal.');
    const pastoOrigem = pastos.find((p) => p.id === formEnfermaria.pastoOrigemId);
    const pastoEnf = pastos.find((p) => String(p.nome || '').toLowerCase().includes('enfermaria'));

    if (formEnfermaria.moverParaEnfermaria && pastoOrigem && pastoEnf && pastoOrigem.id !== pastoEnf.id) {
      await salvarRegistroPecuaria({
        ...pastoOrigem,
        quantidadeAtual: Math.max(0, (Number(pastoOrigem.quantidadeAtual) || 0) - 1),
      });
      await salvarRegistroPecuaria({
        ...pastoEnf,
        quantidadeAtual: (Number(pastoEnf.quantidadeAtual) || 0) + 1,
      });
    }

    await atualizarOuCriarAnimal({
      brinco: formEnfermaria.brinco,
      pastoId: formEnfermaria.moverParaEnfermaria && pastoEnf ? pastoEnf.id : (pastoOrigem?.id || ''),
      pastoNome: formEnfermaria.moverParaEnfermaria && pastoEnf ? pastoEnf.nome : (pastoOrigem?.nome || ''),
      status: 'Em Enfermaria',
    });

    const res = await salvarRegistroPecuaria({
      tipo: 'enfermaria',
      brinco: formEnfermaria.brinco.trim(),
      pastoOrigemId: pastoOrigem?.id || '',
      pastoOrigemNome: pastoOrigem?.nome || '',
      lesao: formEnfermaria.lesao,
      gravidade: formEnfermaria.gravidade,
      tratamento: formEnfermaria.tratamento.trim(),
      moverParaEnfermaria: formEnfermaria.moverParaEnfermaria,
      fotoBase64: formEnfermaria.fotoBase64,
      observacoes: formEnfermaria.observacoes.trim(),
      status: 'Em Tratamento',
    });
    toast.success(res.synced ? '🩹 Animal registrado na Enfermaria!' : '🩹 Registro de Enfermaria salvo offline!');
    setModalAberto(null);
    await recarregar();
  };

  const darAltaEnfermaria = async (reg) => {
    await salvarRegistroPecuaria({
      ...reg,
      status: 'Alta',
      altaEm: new Date().toISOString(),
    });
    if (reg.brinco) {
      await atualizarOuCriarAnimal({
        brinco: reg.brinco,
        pastoId: reg.pastoOrigemId || '',
        pastoNome: reg.pastoOrigemNome || '',
        status: 'Ativo',
      });
    }
    toast.success(`✅ Alta registrada para o brinco ${reg.brinco}!`);
    await recarregar();
  };

  const handleExcluir = (id) => {
    setIdParaExcluirPeao(id);
  };

  const confirmarExcluirPeao = async () => {
    if (!idParaExcluirPeao) return;
    await excluirRegistroPecuaria(idParaExcluirPeao);
    setIdParaExcluirPeao(null);
    toast.info('🗑️ Registro removido.');
    await recarregar();
  };

  return (
    <div className="pecuaria-page">
      {/* Cabeçalho + Status de Sincronização (Offline / Online) */}
      <div className="pecuaria-header">
        <div className="pecuaria-header-title">
          <h1>
            {modoTelaAtivo === 'gestor'
              ? '🐄 Pecuária — Painel do GESTOR (Escritório / Dashboard)'
              : '🐄 Pecuária — Campo / Curral (Tela do Peão)'}
          </h1>
          <p>
            {modoTelaAtivo === 'gestor'
              ? 'Resumo do rebanho, ocupação de pastos (UA/ha), SISBOV, carência sanitária, GMD, abate, inventário e auditoria.'
              : 'Manejo rápido de gado, pastos, pesagem, vacinação, enfermaria e baixas com funcionamento offline.'}
          </p>
        </div>

        <div className="pecuaria-sync-bar">
          {ehAdminPecuaria && (
            <div style={{ display: 'inline-flex', gap: '4px', background: '#090d16', padding: '4px', borderRadius: '10px', border: '1px solid #334155' }}>
              <button
                type="button"
                className={modoTelaAtivo === 'gestor' ? 'pecuaria-btn-primary' : 'pecuaria-btn-secondary'}
                style={{ padding: '6px 10px', fontSize: '0.76rem' }}
                onClick={() => setModoTelaManual('gestor')}
              >
                📊 Gestor (Escritório)
              </button>
              <button
                type="button"
                className={modoTelaAtivo === 'peao' ? 'pecuaria-btn-primary' : 'pecuaria-btn-secondary'}
                style={{ padding: '6px 10px', fontSize: '0.76rem' }}
                onClick={() => setModoTelaManual('peao')}
              >
                🤠 Peão (Campo)
              </button>
            </div>
          )}
          <span className={`pecuaria-sync-pill ${online ? 'online' : 'offline'}`}>
            {online ? '🟢 Online • Servidor Conectado' : '🔴 Offline • Salvando no Aparelho'}
            {pendentes > 0 ? ` • ${pendentes} pendente(s)` : ''}
          </span>
          <button
            type="button"
            className="pecuaria-btn-sync"
            onClick={() => handleSincronizar(false)}
            disabled={sincronizando}
          >
            {sincronizando ? '🔄 Sincronizando...' : `☁️ Sincronizar${pendentes > 0 ? ` (${pendentes})` : ''}`}
          </button>
        </div>
      </div>

      {modoTelaAtivo === 'gestor' ? (
        <PecuariaGestorDashboard
          registros={registros}
          pastos={pastos}
          animais={animais}
          contagens={contagens}
          transferencias={transferencias}
          pesagens={pesagens}
          vacinas={vacinas}
          mortes={mortes}
          enfermaria={enfermaria}
          recarregar={recarregar}
          onAbrirFoto={(src) => setFotoLightbox(src)}
        />
      ) : (
        <>

      {/* Busca Rápida por Brinco / RFID */}
      <div className="pecuaria-search-box">
        <div className="pecuaria-search-row">
          <input
            type="text"
            className="pecuaria-search-input"
            placeholder="🔎 Busca Rápida por Brinco ou RFID (ex: 1042, BR-558, RFID...)"
            value={buscaBrinco}
            onChange={(e) => setBuscaBrinco(e.target.value)}
          />
          {buscaBrinco && (
            <button type="button" className="pecuaria-btn-secondary" onClick={() => setBuscaBrinco('')}>
              ✕ Limpar
            </button>
          )}
        </div>

        {resultadoBuscaBrinco && (
          <div className="pecuaria-animal-card">
            {resultadoBuscaBrinco.notFound ? (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <span style={{ color: '#fbbf24', fontWeight: 700, fontSize: '0.88rem' }}>
                  ⚠️ Nenhum histórico encontrado para o brinco "{resultadoBuscaBrinco.query}".
                </span>
                <button
                  type="button"
                  className="pecuaria-btn-primary"
                  onClick={() => abrirModal('pesagem', { brinco: resultadoBuscaBrinco.query })}
                >
                  ⚖️ Cadastrar / Pesar Agora
                </button>
              </div>
            ) : (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '10px' }}>
                  <div>
                    <strong style={{ fontSize: '1.1rem', color: '#4ade80' }}>🏷️ Brinco: {resultadoBuscaBrinco.brinco}</strong>
                    <span style={{ marginLeft: '10px', fontSize: '0.8rem', color: '#94a3b8' }}>RFID: {resultadoBuscaBrinco.rfid}</span>
                  </div>
                  <span
                    className="pecuaria-badge"
                    style={{
                      background: resultadoBuscaBrinco.status === 'Óbito' ? 'rgba(239,68,68,0.2)' : resultadoBuscaBrinco.status === 'Em Enfermaria' ? 'rgba(245,158,11,0.2)' : 'rgba(34,197,94,0.2)',
                      color: resultadoBuscaBrinco.status === 'Óbito' ? '#f87171' : resultadoBuscaBrinco.status === 'Em Enfermaria' ? '#fbbf24' : '#4ade80',
                    }}
                  >
                    ● {resultadoBuscaBrinco.status}
                  </span>
                </div>

                <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', fontSize: '0.84rem', color: '#cbd5e1', marginBottom: '10px' }}>
                  <span>🌿 Pasto: <strong>{resultadoBuscaBrinco.pastoNome}</strong></span>
                  <span>🐮 Categoria: <strong>{resultadoBuscaBrinco.categoria}</strong></span>
                  <span>⚖️ Último Peso: <strong>{resultadoBuscaBrinco.ultimoPeso ? `${resultadoBuscaBrinco.ultimoPeso} kg` : '—'}</strong></span>
                  <span>💉 Vacinas: <strong>{resultadoBuscaBrinco.histVacinas.length}</strong></span>
                  <span>🩹 Enfermaria: <strong>{resultadoBuscaBrinco.histEnferm.length}</strong></span>
                </div>

                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <button type="button" className="pecuaria-btn-primary" onClick={() => abrirModal('pesagem', resultadoBuscaBrinco)}>⚖️ Pesar</button>
                  <button type="button" className="pecuaria-btn-secondary" onClick={() => abrirModal('transferencia', resultadoBuscaBrinco)}>🚚 Trocar Pasto</button>
                  <button type="button" className="pecuaria-btn-secondary" onClick={() => abrirModal('vacina', resultadoBuscaBrinco)}>💉 Vacinar</button>
                  <button type="button" className="pecuaria-btn-secondary" onClick={() => abrirModal('enfermaria', resultadoBuscaBrinco)}>🩹 Enfermaria</button>
                  <button type="button" className="pecuaria-btn-secondary" style={{ color: '#fca5a5' }} onClick={() => abrirModal('morte', resultadoBuscaBrinco)}>☠️ Morte</button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* KPIs */}
      <div className="pecuaria-kpis">
        <div className="pecuaria-kpi">
          <span className="pecuaria-kpi-label">Cabeças Ativas</span>
          <span className="pecuaria-kpi-val" style={{ color: '#4ade80' }}>{totalCabecasAtivas}</span>
        </div>
        <div className="pecuaria-kpi">
          <span className="pecuaria-kpi-label">Pastos / Lotes</span>
          <span className="pecuaria-kpi-val" style={{ color: '#38bdf8' }}>{pastos.length}</span>
        </div>
        <div className="pecuaria-kpi">
          <span className="pecuaria-kpi-label">Pesagens Hoje</span>
          <span className="pecuaria-kpi-val" style={{ color: '#c084fc' }}>{pesagensHoje}</span>
        </div>
        <div className="pecuaria-kpi">
          <span className="pecuaria-kpi-label">Vacinações</span>
          <span className="pecuaria-kpi-val" style={{ color: '#2dd4bf' }}>{vacinas.length}</span>
        </div>
        <div className="pecuaria-kpi">
          <span className="pecuaria-kpi-label">Na Enfermaria</span>
          <span className="pecuaria-kpi-val" style={{ color: '#fbbf24' }}>{enfermariaAtivos.length}</span>
        </div>
        <div className="pecuaria-kpi">
          <span className="pecuaria-kpi-label">Mortes / Baixas</span>
          <span className="pecuaria-kpi-val" style={{ color: '#f87171' }}>{mortes.length}</span>
        </div>
      </div>

      {/* Alerta Consolidado de Agendamentos do Gestor (Campanhas Sanitárias + Embarques / Abates) */}
      {agendamentosGestor.length > 0 && (
        <div
          className="pecuaria-alerta-agendamento"
          style={{
            background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.16) 0%, rgba(15, 23, 42, 0.96) 100%)',
            border: '1.5px solid rgba(250, 204, 21, 0.7)',
            borderRadius: '12px',
            padding: '12px 14px',
            marginBottom: '14px',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
          }}
        >
          <div style={{ fontWeight: 900, color: '#facc15', fontSize: '0.92rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span>🔔 ALERTAS E AGENDAMENTOS DO GESTOR ({agendamentosGestor.length})</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {agendamentosGestor.map((ag) => (
              <div
                key={ag.id}
                style={{
                  background: '#090d16',
                  border: '1px solid #1e293b',
                  borderLeft: `4px solid ${ag._tipoAgendamento === 'abate' ? '#facc15' : '#2dd4bf'}`,
                  borderRadius: '9px',
                  padding: '9px 11px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '10px',
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ fontSize: '0.82rem', color: '#e2e8f0' }}>
                  <div>
                    <strong style={{ color: ag._tipoAgendamento === 'abate' ? '#facc15' : '#2dd4bf', fontSize: '0.9rem' }}>
                      {ag._tipoAgendamento === 'abate' ? '🚛' : '📌'} {ag._titulo}
                    </strong>
                    <span style={{ marginLeft: '10px', color: '#38bdf8', fontWeight: 800 }}>
                      📅 Data: {fmtDataBR(ag._data)}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.76rem', color: '#cbd5e1', marginTop: '2px' }}>
                    {ag._detalhe} • 🌿 <strong>{ag._pasto}</strong>
                  </div>
                </div>
                {ag._tipoAgendamento === 'abate' ? (
                  <button
                    type="button"
                    className="pecuaria-btn-primary"
                    style={{ padding: '6px 12px', fontSize: '0.76rem', background: 'linear-gradient(135deg, #ca8a04 0%, #a16207 100%)' }}
                    onClick={() => setAbaAtiva('abate')}
                  >
                    🚛 Ver Abate
                  </button>
                ) : (
                  <button
                    type="button"
                    className="pecuaria-btn-primary"
                    style={{ padding: '6px 12px', fontSize: '0.76rem', background: 'linear-gradient(135deg, #0d9488 0%, #0f766e 100%)' }}
                    onClick={() =>
                      abrirModal('vacina', {
                        pastoId: ag.pastoId,
                        medicamento: ag.medicamento,
                        campanhaNome: ag.nome,
                      })
                    }
                  >
                    💉 Aplicar Agendamento
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Ações Rápidas do Peão (Campo / Curral) */}
      <div className="pecuaria-actions-grid">
        <button type="button" className="pecuaria-action-btn act-entrada" onClick={() => abrirModal('entrada')}>
          <span className="act-ico">📥</span>
          <div>
            <div className="act-title">Entrada / Chegada de Animal</div>
            <div className="act-sub">Rastreabilidade, contagem e pasto</div>
          </div>
        </button>

        <button type="button" className="pecuaria-action-btn act-contagem" onClick={() => abrirModal('contagem')}>
          <span className="act-ico">🐄</span>
          <div>
            <div className="act-title">Contagem de Gado</div>
            <div className="act-sub">Conferência rápida por pasto</div>
          </div>
        </button>

        <button type="button" className="pecuaria-action-btn act-transfer" onClick={() => abrirModal('transferencia')}>
          <span className="act-ico">🚚</span>
          <div>
            <div className="act-title">Transferência / Troca de Pasto</div>
            <div className="act-sub">Mover lote ou animal individual</div>
          </div>
        </button>

        <button type="button" className="pecuaria-action-btn act-pesagem" onClick={() => abrirModal('pesagem')}>
          <span className="act-ico">⚖️</span>
          <div>
            <div className="act-title">Pesagem Rápida</div>
            <div className="act-sub">Brinco / RFID + Peso (kg)</div>
          </div>
        </button>

        <button type="button" className="pecuaria-action-btn act-vacina" onClick={() => abrirModal('vacina')}>
          <span className="act-ico">💉</span>
          <div>
            <div className="act-title">Vacina / Medicamento</div>
            <div className="act-sub">Aplicação em lote ou individual</div>
          </div>
        </button>

        <button type="button" className="pecuaria-action-btn act-enferm" onClick={() => abrirModal('enfermaria')}>
          <span className="act-ico">🩹</span>
          <div>
            <div className="act-title">Quebrado / Machucado</div>
            <div className="act-sub">Enfermaria e tratamento</div>
          </div>
        </button>

        <button type="button" className="pecuaria-action-btn act-morte" onClick={() => abrirModal('morte')}>
          <span className="act-ico">☠️</span>
          <div>
            <div className="act-title">Registro de Morte</div>
            <div className="act-sub">Baixa com motivo e foto</div>
          </div>
        </button>
      </div>

      {/* Abas de Histórico & Pastos */}
      <div className="pecuaria-tabs">
        <button type="button" className={`pecuaria-tab ${abaAtiva === 'pastos' ? 'active' : ''}`} onClick={() => setAbaAtiva('pastos')}>
          🌿 Pastos ({pastos.length})
        </button>
        <button type="button" className={`pecuaria-tab ${abaAtiva === 'animais' ? 'active' : ''}`} onClick={() => setAbaAtiva('animais')}>
          🏷️ Animais ({animais.length})
        </button>
        <button type="button" className={`pecuaria-tab ${abaAtiva === 'entradas' ? 'active' : ''}`} onClick={() => setAbaAtiva('entradas')}>
          📥 Entradas ({entradas.length})
        </button>
        <button type="button" className={`pecuaria-tab ${abaAtiva === 'contagens' ? 'active' : ''}`} onClick={() => setAbaAtiva('contagens')}>
          📋 Contagens ({contagens.length})
        </button>
        <button type="button" className={`pecuaria-tab ${abaAtiva === 'pesagens' ? 'active' : ''}`} onClick={() => setAbaAtiva('pesagens')}>
          ⚖️ Pesagens ({pesagens.length})
        </button>
        <button type="button" className={`pecuaria-tab ${abaAtiva === 'transferencias' ? 'active' : ''}`} onClick={() => setAbaAtiva('transferencias')}>
          🚚 Transferências ({transferencias.length})
        </button>
        <button type="button" className={`pecuaria-tab ${abaAtiva === 'vacinas' ? 'active' : ''}`} onClick={() => setAbaAtiva('vacinas')}>
          💉 Vacinas ({vacinas.length})
        </button>
        <button type="button" className={`pecuaria-tab ${abaAtiva === 'campanhas' ? 'active' : ''}`} onClick={() => setAbaAtiva('campanhas')}>
          📅 Campanhas ({campanhas.length})
        </button>
        <button type="button" className={`pecuaria-tab ${abaAtiva === 'abate' ? 'active' : ''}`} onClick={() => setAbaAtiva('abate')}>
          🚛 Abate / Embarque ({abates.length})
        </button>
        <button type="button" className={`pecuaria-tab ${abaAtiva === 'enfermaria' ? 'active' : ''}`} onClick={() => setAbaAtiva('enfermaria')}>
          🩹 Enfermaria ({enfermariaAtivos.length}/{enfermaria.length})
        </button>
        <button type="button" className={`pecuaria-tab ${abaAtiva === 'mortes' ? 'active' : ''}`} onClick={() => setAbaAtiva('mortes')}>
          ☠️ Mortes ({mortes.length})
        </button>
        <button
          type="button"
          className="pecuaria-tab"
          style={{ marginLeft: 'auto', borderColor: '#22c55e', color: '#4ade80' }}
          onClick={() => abrirModal('pasto')}
        >
          ➕ Novo Pasto
        </button>
      </div>

      {/* Conteúdo das Abas */}
      {abaAtiva === 'pastos' && (
        <div className="pecuaria-cards-grid">
          {pastos.map((p) => (
            <div key={p.id} className="pecuaria-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                <div>
                  <strong style={{ fontSize: '0.96rem', color: '#4ade80' }}>{p.nome}</strong>
                  <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                    {p.lote || 'Lote Geral'}{p.areaHa ? ` • ${p.areaHa} ha` : ''}
                  </div>
                </div>
                <span style={{ fontSize: '1.35rem', fontWeight: 900, color: '#f8fafc' }}>
                  {Number(p.quantidadeAtual) || 0} <span style={{ fontSize: '0.7rem', color: '#94a3b8' }}>cab.</span>
                </span>
              </div>
              <div style={{ fontSize: '0.73rem', color: '#94a3b8' }}>
                Capacidade: {p.capacidade || 100} cab.
                {p.ultimaContagemEm ? ` • Contado em ${new Date(p.ultimaContagemEm).toLocaleString('pt-BR')}` : ''}
              </div>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '4px' }}>
                <button type="button" className="pecuaria-btn-primary" style={{ padding: '6px 10px', fontSize: '0.75rem' }} onClick={() => abrirModal('contagem', { pastoId: p.id })}>
                  🐄 Contar
                </button>
                <button type="button" className="pecuaria-btn-secondary" style={{ padding: '6px 10px', fontSize: '0.75rem' }} onClick={() => abrirModal('transferencia', { pastoId: p.id })}>
                  🚚 Transferir
                </button>
                <button type="button" className="pecuaria-btn-secondary" style={{ padding: '6px 10px', fontSize: '0.75rem' }} onClick={() => abrirModal('vacina', { pastoId: p.id })}>
                  💉 Vacinar
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {abaAtiva === 'animais' && (
        <div className="pecuaria-list">
          {animais.length === 0 ? (
            <div className="pecuaria-card" style={{ textAlign: 'center', color: '#94a3b8' }}>
              Nenhum animal cadastrado ainda. Os animais cadastrados pelo Gestor ou nas pesagens aparecem aqui automaticamente.
            </div>
          ) : (
            animais.map((a) => (
              <div
                key={a.id}
                className="pecuaria-row-card"
                style={{ borderLeftColor: a.status === 'Óbito' ? '#ef4444' : a.status === 'Em Enfermaria' ? '#f59e0b' : '#22c55e' }}
              >
                <div>
                  <strong style={{ color: '#4ade80', fontSize: '0.96rem' }}>🏷️ Brinco {a.brinco}</strong>
                  {a.sisbov && (
                    <span className="pecuaria-badge" style={{ marginLeft: '8px', background: 'rgba(56,189,248,0.18)', color: '#38bdf8' }}>
                      SISBOV: {a.sisbov}
                    </span>
                  )}
                  {a.rfid && <span style={{ marginLeft: '8px', fontSize: '0.76rem', color: '#94a3b8' }}>RFID: {a.rfid}</span>}
                  <div style={{ fontSize: '0.82rem', marginTop: '3px', color: '#e2e8f0' }}>
                    🌿 Pasto: <strong>{a.pastoNome || '—'}</strong> • Raça: <strong>{a.raca || '—'}</strong> • Peso: <strong>{a.ultimoPesoKg ? `${a.ultimoPesoKg} kg` : '—'}</strong> • Status: <strong>{a.status || 'Ativo'}</strong>
                  </div>
                  <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '3px' }}>
                    Origem: {a.origem || 'Fazenda'}{a.gta ? ` (GTA: ${a.gta})` : ''} • 👤 {a.usuarioNome || 'Gestor'}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                  <button type="button" className="pecuaria-btn-primary" style={{ padding: '6px 10px', fontSize: '0.75rem' }} onClick={() => abrirModal('pesagem', a)}>⚖️ Pesar</button>
                  <button type="button" className="pecuaria-btn-secondary" style={{ padding: '6px 10px', fontSize: '0.75rem' }} onClick={() => abrirModal('transferencia', a)}>🚚 Pasto</button>
                  <button type="button" className="pecuaria-btn-secondary" style={{ padding: '6px 10px', fontSize: '0.75rem' }} onClick={() => abrirModal('vacina', a)}>💉 Vacinar</button>
                  <button type="button" className="pecuaria-btn-secondary" style={{ padding: '6px 10px', fontSize: '0.75rem' }} onClick={() => abrirModal('enfermaria', a)}>🩹 Enf.</button>
                  <button type="button" className="pecuaria-btn-secondary" style={{ padding: '6px 10px', fontSize: '0.75rem', color: '#fca5a5' }} onClick={() => abrirModal('morte', a)}>☠️</button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {abaAtiva === 'entradas' && (
        <div className="pecuaria-list">
          {entradas.length === 0 ? (
            <div className="pecuaria-card" style={{ textAlign: 'center', color: '#94a3b8' }}>
              Nenhuma entrada / chegada registrada ainda. Clique em "📥 Entrada / Chegada de Animal" para lançar.
            </div>
          ) : (
            entradas.map((ent) => (
              <div key={ent.id} className="pecuaria-row-card" style={{ borderLeftColor: '#10b981' }}>
                <div>
                  <strong style={{ color: '#34d399' }}>
                    📥 {ent.modo === 'individual' ? `Brinco ${ent.brinco}` : `Chegada em Lote — ${ent.quantidadeTotal} cab.`}
                  </strong>
                  {ent.sisbov && <span className="pecuaria-badge" style={{ marginLeft: '8px', background: 'rgba(56,189,248,0.18)', color: '#38bdf8' }}>SISBOV: {ent.sisbov}</span>}
                  {ent.gta && <span style={{ marginLeft: '8px', fontSize: '0.76rem', color: '#fbbf24' }}>GTA: {ent.gta}</span>}
                  <div style={{ fontSize: '0.84rem', marginTop: '3px' }}>
                    Origem: <strong>{ent.origem}</strong> • Raça: {ent.raca} ({ent.sexo}) • Destino(s): <strong style={{ color: '#4ade80' }}>{ent.pastoNome}</strong>
                    {ent.pesoChegadaKg ? ` • Peso: ${ent.pesoChegadaKg} kg` : ''}
                  </div>
                  {ent.observacoes && <div style={{ fontSize: '0.76rem', color: '#94a3b8', marginTop: '2px' }}>{ent.observacoes}</div>}
                  <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '4px' }}>
                    👤 {ent.usuarioNome} • 🕒 {new Date(ent.createdAt).toLocaleString('pt-BR')}
                  </div>
                </div>
                <button type="button" className="pecuaria-btn-secondary" style={{ padding: '5px 9px', fontSize: '0.75rem' }} onClick={() => handleExcluir(ent.id)}>🗑️</button>
              </div>
            ))
          )}
        </div>
      )}

      {abaAtiva === 'contagens' && (
        <div className="pecuaria-list">
          {contagens.length === 0 ? (
            <div className="pecuaria-card" style={{ textAlign: 'center', color: '#94a3b8' }}>Nenhuma contagem registrada ainda.</div>
          ) : (
            contagens.map((c) => (
              <div key={c.id} className="pecuaria-row-card" style={{ borderLeftColor: c.diferenca === 0 ? '#22c55e' : '#f59e0b' }}>
                <div>
                  <strong style={{ color: '#4ade80' }}>🐄 {c.pastoNome}</strong>
                  <div style={{ fontSize: '0.84rem', marginTop: '3px' }}>
                    Contado: <strong>{c.quantidadeContada}</strong> cab. (Anterior: {c.quantidadeAnterior} • Dif:{' '}
                    <strong style={{ color: c.diferenca === 0 ? '#4ade80' : c.diferenca > 0 ? '#38bdf8' : '#f87171' }}>
                      {c.diferenca > 0 ? `+${c.diferenca}` : c.diferenca}
                    </strong>)
                  </div>
                  {c.observacoes && <div style={{ fontSize: '0.76rem', color: '#94a3b8', marginTop: '2px' }}>{c.observacoes}</div>}
                  <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '4px' }}>
                    👤 {c.usuarioNome} • 🕒 {new Date(c.createdAt).toLocaleString('pt-BR')}
                  </div>
                </div>
                <button type="button" className="pecuaria-btn-secondary" style={{ padding: '5px 9px', fontSize: '0.75rem' }} onClick={() => handleExcluir(c.id)}>🗑️</button>
              </div>
            ))
          )}
        </div>
      )}

      {abaAtiva === 'pesagens' && (
        <div className="pecuaria-list">
          {pesagens.length === 0 ? (
            <div className="pecuaria-card" style={{ textAlign: 'center', color: '#94a3b8' }}>Nenhuma pesagem registrada ainda.</div>
          ) : (
            pesagens.map((p) => (
              <div key={p.id} className="pecuaria-row-card" style={{ borderLeftColor: '#a855f7' }}>
                <div>
                  <strong style={{ color: '#c084fc' }}>⚖️ Brinco {p.brinco}</strong>
                  {p.rfid && <span style={{ marginLeft: '8px', fontSize: '0.76rem', color: '#94a3b8' }}>RFID: {p.rfid}</span>}
                  <div style={{ fontSize: '0.86rem', marginTop: '3px' }}>
                    Peso: <strong style={{ color: '#4ade80', fontSize: '0.96rem' }}>{p.pesoKg} kg</strong>
                    {p.ganhoKg !== null && p.ganhoKg !== undefined && (
                      <span style={{ marginLeft: '8px', color: p.ganhoKg >= 0 ? '#4ade80' : '#f87171', fontWeight: 700 }}>
                        ({p.ganhoKg >= 0 ? `+${p.ganhoKg}` : p.ganhoKg} kg)
                      </span>
                    )}
                    {' • '}{p.categoria} • {p.pastoNome}
                  </div>
                  <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '4px' }}>
                    👤 {p.usuarioNome} • 🕒 {new Date(p.createdAt).toLocaleString('pt-BR')}
                  </div>
                </div>
                <button type="button" className="pecuaria-btn-secondary" style={{ padding: '5px 9px', fontSize: '0.75rem' }} onClick={() => handleExcluir(p.id)}>🗑️</button>
              </div>
            ))
          )}
        </div>
      )}

      {abaAtiva === 'transferencias' && (
        <div className="pecuaria-list">
          {transferencias.length === 0 ? (
            <div className="pecuaria-card" style={{ textAlign: 'center', color: '#94a3b8' }}>Nenhuma transferência registrada ainda.</div>
          ) : (
            transferencias.map((t) => (
              <div key={t.id} className="pecuaria-row-card" style={{ borderLeftColor: '#38bdf8' }}>
                <div>
                  <strong style={{ color: '#38bdf8' }}>🚚 {t.origemNome} → {t.destinoNome}</strong>
                  <div style={{ fontSize: '0.84rem', marginTop: '3px' }}>
                    {t.modo === 'individual' ? `Brinco: ${t.brinco}` : `Lote: ${t.quantidade} cabeça(s)`} • Motivo: <strong>{t.motivo}</strong>
                  </div>
                  {t.observacoes && <div style={{ fontSize: '0.76rem', color: '#94a3b8', marginTop: '2px' }}>{t.observacoes}</div>}
                  <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '4px' }}>
                    👤 {t.usuarioNome} • 🕒 {new Date(t.createdAt).toLocaleString('pt-BR')}
                  </div>
                </div>
                <button type="button" className="pecuaria-btn-secondary" style={{ padding: '5px 9px', fontSize: '0.75rem' }} onClick={() => handleExcluir(t.id)}>🗑️</button>
              </div>
            ))
          )}
        </div>
      )}

      {abaAtiva === 'vacinas' && (
        <div className="pecuaria-list">
          {vacinas.length === 0 ? (
            <div className="pecuaria-card" style={{ textAlign: 'center', color: '#94a3b8' }}>Nenhuma vacina ou medicamento aplicado ainda.</div>
          ) : (
            vacinas.map((v) => (
              <div
                key={v.id}
                className="pecuaria-row-card"
                style={{ borderLeftColor: '#14b8a6', cursor: 'pointer' }}
                onClick={() => setVacinaDetalhePeao(v)}
                title="Clique para ver todos os detalhes da aplicação"
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <strong style={{ color: '#2dd4bf' }}>💉 {v.medicamento}</strong>
                    <span style={{ fontSize: '0.7rem', color: '#38bdf8', fontWeight: 700 }}>👁️ Ver detalhes</span>
                  </div>
                  <div style={{ fontSize: '0.84rem', marginTop: '3px' }}>
                    {v.modo === 'individual' ? `Individual • Brinco: ${v.brinco}` : `Em Lote • ${v.pastoNome} (${v.quantidadeCabecas} cab.)`}
                    {v.doseMl ? ` • Dose: ${v.doseMl}` : ''} • Via: {v.via}
                  </div>
                  {(v.loteFrasco || v.proximaDose) && (
                    <div style={{ fontSize: '0.76rem', color: '#94a3b8', marginTop: '2px' }}>
                      {v.loteFrasco ? `Lote/Frasco: ${v.loteFrasco}` : ''}
                      {v.proximaDose ? ` • Próx. Dose: ${v.proximaDose}` : ''}
                    </div>
                  )}
                  <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '4px' }}>
                    👤 {v.usuarioNome} • 🕒 {new Date(v.createdAt).toLocaleString('pt-BR')}
                  </div>
                </div>
                <button
                  type="button"
                  className="pecuaria-btn-secondary"
                  style={{ padding: '5px 9px', fontSize: '0.75rem' }}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleExcluir(v.id);
                  }}
                >
                  🗑️
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {abaAtiva === 'campanhas' && (
        <div className="pecuaria-list">
          {campanhas.length === 0 ? (
            <div className="pecuaria-card" style={{ textAlign: 'center', color: '#94a3b8' }}>
              Nenhuma campanha sanitária programada pelo Gestor no momento.
            </div>
          ) : (
            campanhas.map((c) => (
              <div key={c.id} className="pecuaria-row-card" style={{ borderLeftColor: '#2dd4bf' }}>
                <div>
                  <strong style={{ color: '#2dd4bf' }}>📅 {c.nome}</strong>
                  <div style={{ fontSize: '0.84rem', marginTop: '3px' }}>
                    Medicamento: <strong>{c.medicamento}</strong> • Alvo: <strong>{c.pastoNome || 'Todos os Pastos'}</strong> • Carência: {c.carenciaDias || 0} dia(s)
                  </div>
                  <div style={{ fontSize: '0.78rem', color: '#cbd5e1', marginTop: '2px' }}>
                    Data Prevista: <strong>{c.dataPrevista || '—'}</strong>
                    {c.observacoes ? ` • ${c.observacoes}` : ''}
                  </div>
                  <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '4px' }}>
                    👤 Programada por: {c.usuarioNome || 'Gestor'}
                  </div>
                </div>
                <button
                  type="button"
                  className="pecuaria-btn-primary"
                  style={{ padding: '7px 12px', fontSize: '0.78rem', background: 'linear-gradient(135deg, #0d9488 0%, #0f766e 100%)' }}
                  onClick={() =>
                    abrirModal('vacina', {
                      pastoId: c.pastoId,
                      medicamento: c.medicamento,
                      campanhaNome: c.nome,
                    })
                  }
                >
                  💉 Aplicar Agora
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {abaAtiva === 'abate' && (
        <div className="pecuaria-list">
          {abates.length === 0 ? (
            <div className="pecuaria-card" style={{ textAlign: 'center', color: '#94a3b8' }}>
              Nenhum agendamento de abate / embarque programado pelo Gestor no momento.
            </div>
          ) : (
            abates.map((ab) => (
              <div key={ab.id} className="pecuaria-row-card" style={{ borderLeftColor: ab.statusEmbarque ? '#22c55e' : '#facc15' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <strong style={{ color: '#facc15', fontSize: '0.96rem' }}>
                      🚛 Romaneio {ab.romaneio} — {ab.frigorifico}
                    </strong>
                    <span
                      className="pecuaria-badge"
                      style={{
                        background: ab.statusEmbarque ? 'rgba(34,197,94,0.2)' : 'rgba(250,204,21,0.18)',
                        color: ab.statusEmbarque ? '#4ade80' : '#facc15',
                      }}
                    >
                      {ab.statusEmbarque ? '✅ Conferido pelo Peão' : '⏳ Agendado pelo Gestor'}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.84rem', marginTop: '4px', color: '#e2e8f0' }}>
                    📅 Embarque: <strong style={{ color: '#38bdf8' }}>{fmtDataBR(ab.dataEmbarque)}</strong> • 🌿 Pasto:{' '}
                    <strong>{ab.pastoNome}</strong> • 🐄 <strong>{ab.quantidadeCabecas} cabeça(s)</strong>
                  </div>
                  <div style={{ fontSize: '0.8rem', color: '#4ade80', fontWeight: 700, marginTop: '2px' }}>
                    Peso Vivo: {ab.pesoVivoTotalKg} kg • Carcaça: {ab.pesoCarcacaKg} kg • Rend.: {ab.rendimentoPct}% • Total: {ab.arrobasTotais} @
                  </div>
                  {ab.observacoes && <div style={{ fontSize: '0.76rem', color: '#94a3b8', marginTop: '2px' }}>{ab.observacoes}</div>}
                  <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '4px' }}>
                    👤 Agendado por: {ab.usuarioNome || 'Gestor'}
                  </div>
                </div>
                {!ab.statusEmbarque && (
                  <button
                    type="button"
                    className="pecuaria-btn-primary"
                    style={{ padding: '7px 12px', fontSize: '0.78rem' }}
                    onClick={() => confirmarEmbarquePeao(ab)}
                  >
                    ✅ Confirmar Embarque
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {abaAtiva === 'enfermaria' && (
        <div className="pecuaria-list">
          {enfermaria.length === 0 ? (
            <div className="pecuaria-card" style={{ textAlign: 'center', color: '#94a3b8' }}>Nenhum animal registrado na enfermaria.</div>
          ) : (
            enfermaria.map((e) => (
              <div key={e.id} className="pecuaria-row-card" style={{ borderLeftColor: e.status === 'Alta' ? '#22c55e' : '#f59e0b' }}>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <strong style={{ color: '#fbbf24' }}>🩹 Brinco {e.brinco} — {e.lesao}</strong>
                    <span className="pecuaria-badge" style={{ background: e.status === 'Alta' ? 'rgba(34,197,94,0.2)' : 'rgba(245,158,11,0.2)', color: e.status === 'Alta' ? '#4ade80' : '#fbbf24' }}>
                      {e.status === 'Alta' ? '✅ Alta' : `⏳ ${e.gravidade}`}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.82rem', marginTop: '4px', color: '#e2e8f0' }}>
                    Tratamento: <strong>{e.tratamento || 'Não informado'}</strong> • Origem: {e.pastoOrigemNome || '—'}
                  </div>
                  {e.observacoes && <div style={{ fontSize: '0.76rem', color: '#94a3b8', marginTop: '2px' }}>{e.observacoes}</div>}
                  <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '4px' }}>
                    👤 {e.usuarioNome} • 🕒 {new Date(e.createdAt).toLocaleString('pt-BR')}
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  {e.fotoBase64 && (
                    <img
                      src={e.fotoBase64}
                      alt="Lesão"
                      onClick={() => setFotoLightbox(e.fotoBase64)}
                      style={{ width: '54px', height: '54px', objectFit: 'cover', borderRadius: '8px', cursor: 'pointer', border: '1px solid #334155' }}
                    />
                  )}
                  {e.status !== 'Alta' && (
                    <button type="button" className="pecuaria-btn-primary" style={{ padding: '6px 10px', fontSize: '0.76rem' }} onClick={() => darAltaEnfermaria(e)}>
                      ✅ Dar Alta
                    </button>
                  )}
                  <button type="button" className="pecuaria-btn-secondary" style={{ padding: '5px 9px', fontSize: '0.75rem' }} onClick={() => handleExcluir(e.id)}>🗑️</button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {abaAtiva === 'mortes' && (
        <div className="pecuaria-list">
          {mortes.length === 0 ? (
            <div className="pecuaria-card" style={{ textAlign: 'center', color: '#94a3b8' }}>Nenhuma morte / baixa registrada.</div>
          ) : (
            mortes.map((m) => (
              <div key={m.id} className="pecuaria-row-card" style={{ borderLeftColor: '#ef4444' }}>
                <div style={{ flex: 1 }}>
                  <strong style={{ color: '#f87171' }}>☠️ Brinco: {m.brinco} — {m.motivo}</strong>
                  <div style={{ fontSize: '0.82rem', marginTop: '3px', color: '#e2e8f0' }}>
                    Pasto: <strong>{m.pastoNome}</strong>
                  </div>
                  {m.observacoes && <div style={{ fontSize: '0.76rem', color: '#94a3b8', marginTop: '2px' }}>{m.observacoes}</div>}
                  <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '4px' }}>
                    👤 {m.usuarioNome} • 🕒 {new Date(m.createdAt).toLocaleString('pt-BR')}
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  {m.fotoBase64 && (
                    <img
                      src={m.fotoBase64}
                      alt="Foto baixa"
                      onClick={() => setFotoLightbox(m.fotoBase64)}
                      style={{ width: '58px', height: '58px', objectFit: 'cover', borderRadius: '8px', cursor: 'pointer', border: '1px solid #ef4444' }}
                    />
                  )}
                  <button type="button" className="pecuaria-btn-secondary" style={{ padding: '5px 9px', fontSize: '0.75rem' }} onClick={() => handleExcluir(m.id)}>🗑️</button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

        </>
      )}

      {/* ================= MODAIS ================= */}

      {/* Modal Entrada / Chegada de Animal (Rastreabilidade, Contagem e Designação por Pasto) */}
      {modalAberto === 'entrada' && (
        <div className="pecuaria-modal-backdrop" onClick={() => setModalAberto(null)}>
          <form className="pecuaria-modal" style={{ maxWidth: '600px' }} onClick={(e) => e.stopPropagation()} onSubmit={salvarEntradaAnimal}>
            <div className="pecuaria-modal-header">
              <h2 style={{ color: '#34d399' }}>📥 Entrada / Chegada de Animal</h2>
              <button type="button" className="pecuaria-btn-secondary" onClick={() => setModalAberto(null)}>✕</button>
            </div>

            <div className="pecuaria-field-row" style={{ marginBottom: '12px' }}>
              <button
                type="button"
                className={formEntrada.modo === 'individual' ? 'pecuaria-btn-primary' : 'pecuaria-btn-secondary'}
                onClick={() =>
                  setFormEntrada((prev) => ({
                    ...prev,
                    modo: 'individual',
                    distribuicaoPastos: [{ pastoId: prev.distribuicaoPastos[0]?.pastoId || pastos[0]?.id || '', quantidade: '1' }],
                  }))
                }
              >
                🏷️ Individual (Brinco / SISBOV)
              </button>
              <button
                type="button"
                className={formEntrada.modo === 'lote' ? 'pecuaria-btn-primary' : 'pecuaria-btn-secondary'}
                onClick={() => setFormEntrada((prev) => ({ ...prev, modo: 'lote' }))}
              >
                🐄 Em Lote (Contagem + Pastos)
              </button>
            </div>

            {/* Rastreabilidade */}
            <div className="pecuaria-field-row">
              <div className="pecuaria-field">
                <label>{formEntrada.modo === 'individual' ? 'Brinco *' : 'Brinco / Prefixo do Lote (Opcional)'}</label>
                <input
                  value={formEntrada.brinco}
                  onChange={(e) => setFormEntrada({ ...formEntrada, brinco: e.target.value })}
                  placeholder={formEntrada.modo === 'individual' ? 'Ex: 1042' : 'Ex: LOTE-COMPRA-01'}
                  required={formEntrada.modo === 'individual'}
                />
              </div>
              <div className="pecuaria-field">
                <label>Código SISBOV (15 dígitos)</label>
                <input
                  value={formEntrada.sisbov}
                  onChange={(e) => setFormEntrada({ ...formEntrada, sisbov: e.target.value })}
                  placeholder="Ex: 076000123456789"
                />
              </div>
            </div>

            <div className="pecuaria-field-row">
              <div className="pecuaria-field">
                <label>Código RFID</label>
                <input
                  value={formEntrada.rfid}
                  onChange={(e) => setFormEntrada({ ...formEntrada, rfid: e.target.value })}
                  placeholder="Leitura RFID (opcional)"
                />
              </div>
              <div className="pecuaria-field">
                <label>Nº GTA (Guia de Trânsito)</label>
                <input
                  value={formEntrada.gta}
                  onChange={(e) => setFormEntrada({ ...formEntrada, gta: e.target.value })}
                  placeholder="Ex: GTA-2026-445"
                />
              </div>
            </div>

            <div className="pecuaria-field-row">
              <div className="pecuaria-field">
                <label>Origem / Fazenda</label>
                <input
                  value={formEntrada.origem}
                  onChange={(e) => setFormEntrada({ ...formEntrada, origem: e.target.value })}
                  placeholder="Ex: Compra / Fazenda Vizinha"
                />
              </div>
              <div className="pecuaria-field">
                <label>Peso de Chegada (kg)</label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  value={formEntrada.pesoChegadaKg}
                  onChange={(e) => setFormEntrada({ ...formEntrada, pesoChegadaKg: e.target.value })}
                  placeholder="Ex: 380"
                />
              </div>
            </div>

            <div className="pecuaria-field-row">
              <div className="pecuaria-field">
                <label>Raça</label>
                <select value={formEntrada.raca} onChange={(e) => setFormEntrada({ ...formEntrada, raca: e.target.value })}>
                  <option>Nelore</option>
                  <option>Angus</option>
                  <option>Brahman</option>
                  <option>Cruzamento Industrial (F1)</option>
                  <option>Senepol</option>
                  <option>Brangus</option>
                  <option>Girolando</option>
                  <option>Tabapuã</option>
                </select>
              </div>
              <div className="pecuaria-field">
                <label>Sexo / Categoria</label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
                  <select value={formEntrada.sexo} onChange={(e) => setFormEntrada({ ...formEntrada, sexo: e.target.value })}>
                    <option>Macho</option>
                    <option>Fêmea</option>
                  </select>
                  <select value={formEntrada.categoria} onChange={(e) => setFormEntrada({ ...formEntrada, categoria: e.target.value })}>
                    <option>Bezerro(a)</option>
                    <option>Garrote</option>
                    <option>Novilha</option>
                    <option>Boi Magro</option>
                    <option>Boi Gordo</option>
                    <option>Vaca</option>
                    <option>Touro</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Designação e Contagem por Pasto */}
            <div style={{ background: '#090d16', border: '1px solid #1e293b', borderRadius: '10px', padding: '10px 12px', marginBottom: '12px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                <strong style={{ fontSize: '0.82rem', color: '#4ade80' }}>
                  🌿 Designação e Contagem por Pasto
                </strong>
                {formEntrada.modo === 'lote' && (
                  <button
                    type="button"
                    className="pecuaria-btn-secondary"
                    style={{ padding: '4px 9px', fontSize: '0.73rem', borderColor: '#22c55e', color: '#4ade80' }}
                    onClick={() =>
                      setFormEntrada((prev) => ({
                        ...prev,
                        distribuicaoPastos: [
                          ...prev.distribuicaoPastos,
                          { pastoId: pastos[0]?.id || '', quantidade: '1' },
                        ],
                      }))
                    }
                  >
                    ➕ Outro Pasto
                  </button>
                )}
              </div>

              {(formEntrada.distribuicaoPastos || []).map((dist, idx) => (
                <div key={idx} style={{ display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '6px' }}>
                  <select
                    value={dist.pastoId}
                    onChange={(e) => {
                      const next = [...formEntrada.distribuicaoPastos];
                      next[idx] = { ...next[idx], pastoId: e.target.value };
                      setFormEntrada({ ...formEntrada, distribuicaoPastos: next });
                    }}
                    style={{ flex: 1, padding: '8px 10px', borderRadius: '8px', border: '1px solid #334155', background: '#0f172a', color: '#fff' }}
                  >
                    {pastos.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nome} (Atual: {p.quantidadeAtual || 0} cab.)
                      </option>
                    ))}
                  </select>
                  {formEntrada.modo === 'lote' && (
                    <input
                      type="number"
                      min="1"
                      value={dist.quantidade}
                      onChange={(e) => {
                        const next = [...formEntrada.distribuicaoPastos];
                        next[idx] = { ...next[idx], quantidade: e.target.value };
                        setFormEntrada({ ...formEntrada, distribuicaoPastos: next });
                      }}
                      placeholder="Qtd"
                      style={{ width: '82px', padding: '8px', borderRadius: '8px', border: '1px solid #334155', background: '#0f172a', color: '#4ade80', fontWeight: 800, textAlign: 'center' }}
                    />
                  )}
                  {formEntrada.modo === 'lote' && formEntrada.distribuicaoPastos.length > 1 && (
                    <button
                      type="button"
                      className="pecuaria-btn-secondary"
                      style={{ padding: '6px 9px' }}
                      onClick={() =>
                        setFormEntrada((prev) => ({
                          ...prev,
                          distribuicaoPastos: prev.distribuicaoPastos.filter((_, i) => i !== idx),
                        }))
                      }
                    >
                      ✕
                    </button>
                  )}
                </div>
              ))}
              {formEntrada.modo === 'lote' && (
                <div style={{ fontSize: '0.76rem', color: '#94a3b8', marginTop: '4px' }}>
                  Total na chegada:{' '}
                  <strong style={{ color: '#4ade80' }}>
                    {formEntrada.distribuicaoPastos.reduce((acc, d) => acc + Math.max(0, Number(d.quantidade) || 0), 0)} cabeça(s)
                  </strong>
                </div>
              )}
            </div>

            <div className="pecuaria-field">
              <label>Observações da Chegada (Opcional)</label>
              <textarea
                rows={2}
                value={formEntrada.observacoes}
                onChange={(e) => setFormEntrada({ ...formEntrada, observacoes: e.target.value })}
                placeholder="Placa do caminhão, condições dos animais, motorista..."
              />
            </div>

            <div className="pecuaria-modal-footer">
              <button type="button" className="pecuaria-btn-secondary" onClick={() => setModalAberto(null)}>Cancelar</button>
              <button type="submit" className="pecuaria-btn-primary">📥 Confirmar Entrada</button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Novo Pasto */}
      {modalAberto === 'pasto' && (
        <div className="pecuaria-modal-backdrop" onClick={() => setModalAberto(null)}>
          <form className="pecuaria-modal" onClick={(e) => e.stopPropagation()} onSubmit={salvarNovoPasto}>
            <div className="pecuaria-modal-header">
              <h2>🌿 Cadastrar Novo Pasto / Lote</h2>
              <button type="button" className="pecuaria-btn-secondary" onClick={() => setModalAberto(null)}>✕</button>
            </div>
            <div className="pecuaria-field">
              <label>Nome do Pasto *</label>
              <input value={formPasto.nome} onChange={(e) => setFormPasto({ ...formPasto, nome: e.target.value })} placeholder="Ex: Pasto 06 - Bezerros" required />
            </div>
            <div className="pecuaria-field-row">
              <div className="pecuaria-field">
                <label>Lote</label>
                <input value={formPasto.lote} onChange={(e) => setFormPasto({ ...formPasto, lote: e.target.value })} placeholder="Ex: Lote D" />
              </div>
              <div className="pecuaria-field">
                <label>Cabeças Atuais</label>
                <input type="number" min="0" value={formPasto.quantidadeAtual} onChange={(e) => setFormPasto({ ...formPasto, quantidadeAtual: e.target.value })} />
              </div>
            </div>
            <div className="pecuaria-field-row">
              <div className="pecuaria-field">
                <label>Capacidade (cab.)</label>
                <input type="number" min="1" value={formPasto.capacidade} onChange={(e) => setFormPasto({ ...formPasto, capacidade: e.target.value })} />
              </div>
              <div className="pecuaria-field">
                <label>Área (hectares)</label>
                <input type="number" step="0.1" value={formPasto.areaHa} onChange={(e) => setFormPasto({ ...formPasto, areaHa: e.target.value })} placeholder="Ex: 50" />
              </div>
            </div>
            <div className="pecuaria-modal-footer">
              <button type="button" className="pecuaria-btn-secondary" onClick={() => setModalAberto(null)}>Cancelar</button>
              <button type="submit" className="pecuaria-btn-primary">💾 Salvar Pasto</button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Contagem de Gado por Pasto */}
      {modalAberto === 'contagem' && (
        <div className="pecuaria-modal-backdrop" onClick={() => setModalAberto(null)}>
          <form className="pecuaria-modal" onClick={(e) => e.stopPropagation()} onSubmit={salvarContagem}>
            <div className="pecuaria-modal-header">
              <h2>🐄 Contagem de Gado por Pasto</h2>
              <button type="button" className="pecuaria-btn-secondary" onClick={() => setModalAberto(null)}>✕</button>
            </div>
            <div className="pecuaria-field">
              <label>Pasto / Lote *</label>
              <select
                value={formContagem.pastoId}
                onChange={(e) => {
                  const p = pastos.find((x) => x.id === e.target.value);
                  setFormContagem({ ...formContagem, pastoId: e.target.value, quantidadeContada: String(p?.quantidadeAtual ?? 0) });
                }}
              >
                {pastos.map((p) => (
                  <option key={p.id} value={p.id}>{p.nome} (Atual: {p.quantidadeAtual || 0} cab.)</option>
                ))}
              </select>
            </div>
            <div className="pecuaria-field">
              <label>Quantidade Contada *</label>
              <input
                type="number"
                min="0"
                value={formContagem.quantidadeContada}
                onChange={(e) => setFormContagem({ ...formContagem, quantidadeContada: e.target.value })}
                style={{ fontSize: '1.3rem', fontWeight: 900, textAlign: 'center' }}
              />
              <div className="pecuaria-counter-btns">
                {[-10, -1, +1, +5, +10, +25].map((delta) => (
                  <button
                    key={delta}
                    type="button"
                    onClick={() =>
                      setFormContagem((prev) => ({
                        ...prev,
                        quantidadeContada: String(Math.max(0, (Number(prev.quantidadeContada) || 0) + delta)),
                      }))
                    }
                  >
                    {delta > 0 ? `+${delta}` : delta}
                  </button>
                ))}
              </div>
            </div>
            <div className="pecuaria-field">
              <label>Observações (Opcional)</label>
              <textarea rows={2} value={formContagem.observacoes} onChange={(e) => setFormContagem({ ...formContagem, observacoes: e.target.value })} placeholder="Ex: Cerca OK, água limpa, 2 bezerros novos..." />
            </div>
            <div className="pecuaria-modal-footer">
              <button type="button" className="pecuaria-btn-secondary" onClick={() => setModalAberto(null)}>Cancelar</button>
              <button type="submit" className="pecuaria-btn-primary">💾 Salvar Contagem</button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Transferência de Lote / Troca de Pasto */}
      {modalAberto === 'transferencia' && (
        <div className="pecuaria-modal-backdrop" onClick={() => setModalAberto(null)}>
          <form className="pecuaria-modal" onClick={(e) => e.stopPropagation()} onSubmit={salvarTransferencia}>
            <div className="pecuaria-modal-header">
              <h2>🚚 Transferência de Lote / Troca de Pasto</h2>
              <button type="button" className="pecuaria-btn-secondary" onClick={() => setModalAberto(null)}>✕</button>
            </div>
            <div className="pecuaria-field-row" style={{ marginBottom: '10px' }}>
              <button type="button" className={formTransf.modo === 'lote' ? 'pecuaria-btn-primary' : 'pecuaria-btn-secondary'} onClick={() => setFormTransf({ ...formTransf, modo: 'lote' })}>
                🐄 Por Lote (Qtd)
              </button>
              <button type="button" className={formTransf.modo === 'individual' ? 'pecuaria-btn-primary' : 'pecuaria-btn-secondary'} onClick={() => setFormTransf({ ...formTransf, modo: 'individual' })}>
                🏷️ Individual (Brinco)
              </button>
            </div>
            <div className="pecuaria-field-row">
              <div className="pecuaria-field">
                <label>Pasto de Origem *</label>
                <select value={formTransf.origemId} onChange={(e) => setFormTransf({ ...formTransf, origemId: e.target.value })}>
                  {pastos.map((p) => <option key={p.id} value={p.id}>{p.nome} ({p.quantidadeAtual || 0})</option>)}
                </select>
              </div>
              <div className="pecuaria-field">
                <label>Pasto de Destino *</label>
                <select value={formTransf.destinoId} onChange={(e) => setFormTransf({ ...formTransf, destinoId: e.target.value })}>
                  {pastos.map((p) => <option key={p.id} value={p.id}>{p.nome} ({p.quantidadeAtual || 0})</option>)}
                </select>
              </div>
            </div>
            {formTransf.modo === 'lote' ? (
              <div className="pecuaria-field">
                <label>Quantidade de Cabeças *</label>
                <input type="number" min="1" value={formTransf.quantidade} onChange={(e) => setFormTransf({ ...formTransf, quantidade: e.target.value })} required />
              </div>
            ) : (
              <div className="pecuaria-field">
                <label>Brinco / RFID do Animal *</label>
                <input value={formTransf.brinco} onChange={(e) => setFormTransf({ ...formTransf, brinco: e.target.value })} placeholder="Ex: 1042" required />
              </div>
            )}
            <div className="pecuaria-field">
              <label>Motivo</label>
              <select value={formTransf.motivo} onChange={(e) => setFormTransf({ ...formTransf, motivo: e.target.value })}>
                <option>Rotação de Pastagem</option>
                <option>Desmama</option>
                <option>Manejo / Curral</option>
                <option>Engorda / Terminação</option>
                <option>Apartação / Venda</option>
                <option>Outro</option>
              </select>
            </div>
            <div className="pecuaria-field">
              <label>Observações</label>
              <textarea rows={2} value={formTransf.observacoes} onChange={(e) => setFormTransf({ ...formTransf, observacoes: e.target.value })} />
            </div>
            <div className="pecuaria-modal-footer">
              <button type="button" className="pecuaria-btn-secondary" onClick={() => setModalAberto(null)}>Cancelar</button>
              <button type="submit" className="pecuaria-btn-primary">🚚 Confirmar Transferência</button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Pesagem Rápida (Brinco / RFID + Peso) */}
      {modalAberto === 'pesagem' && (
        <div className="pecuaria-modal-backdrop" onClick={() => setModalAberto(null)}>
          <form className="pecuaria-modal" onClick={(e) => e.stopPropagation()} onSubmit={(e) => salvarPesagem(e, false)}>
            <div className="pecuaria-modal-header">
              <h2>⚖️ Pesagem Rápida (Brinco / RFID + Peso)</h2>
              <button type="button" className="pecuaria-btn-secondary" onClick={() => setModalAberto(null)}>✕</button>
            </div>
            <div className="pecuaria-field-row">
              <div className="pecuaria-field">
                <label>Brinco *</label>
                <input autoFocus value={formPesagem.brinco} onChange={(e) => setFormPesagem({ ...formPesagem, brinco: e.target.value })} placeholder="Ex: 1042" />
              </div>
              <div className="pecuaria-field">
                <label>Código RFID (Opcional)</label>
                <input value={formPesagem.rfid} onChange={(e) => setFormPesagem({ ...formPesagem, rfid: e.target.value })} placeholder="Leitura bastão RFID" />
              </div>
            </div>
            <div className="pecuaria-field">
              <label>Peso Atual (kg) *</label>
              <input
                type="number"
                step="0.1"
                min="1"
                value={formPesagem.pesoKg}
                onChange={(e) => setFormPesagem({ ...formPesagem, pesoKg: e.target.value })}
                placeholder="Ex: 485.5"
                style={{ fontSize: '1.35rem', fontWeight: 900, textAlign: 'center', color: '#4ade80' }}
                required
              />
            </div>
            <div className="pecuaria-field-row">
              <div className="pecuaria-field">
                <label>Pasto / Lote</label>
                <select value={formPesagem.pastoId} onChange={(e) => setFormPesagem({ ...formPesagem, pastoId: e.target.value })}>
                  {pastos.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
                </select>
              </div>
              <div className="pecuaria-field">
                <label>Categoria</label>
                <select value={formPesagem.categoria} onChange={(e) => setFormPesagem({ ...formPesagem, categoria: e.target.value })}>
                  <option>Bezerro(a)</option>
                  <option>Garrote</option>
                  <option>Novilha</option>
                  <option>Boi Magro</option>
                  <option>Boi Gordo</option>
                  <option>Vaca</option>
                  <option>Touro</option>
                </select>
              </div>
            </div>
            <div className="pecuaria-modal-footer">
              <button type="button" className="pecuaria-btn-secondary" onClick={() => setModalAberto(null)}>Fechar</button>
              <button type="button" className="pecuaria-btn-secondary" style={{ borderColor: '#a855f7', color: '#c084fc' }} onClick={(e) => salvarPesagem(e, true)}>
                ⚡ Salvar e Próximo
              </button>
              <button type="submit" className="pecuaria-btn-primary">💾 Salvar Pesagem</button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Aplicação de Vacina / Medicamento */}
      {modalAberto === 'vacina' && (
        <div className="pecuaria-modal-backdrop" onClick={() => setModalAberto(null)}>
          <form className="pecuaria-modal" onClick={(e) => e.stopPropagation()} onSubmit={salvarVacina}>
            <div className="pecuaria-modal-header">
              <h2>💉 Aplicação de Vacina / Medicamento</h2>
              <button type="button" className="pecuaria-btn-secondary" onClick={() => setModalAberto(null)}>✕</button>
            </div>
            <div className="pecuaria-field-row" style={{ marginBottom: '10px' }}>
              <button type="button" className={formVacina.modo === 'lote' ? 'pecuaria-btn-primary' : 'pecuaria-btn-secondary'} onClick={() => setFormVacina({ ...formVacina, modo: 'lote' })}>
                🐄 Em Lote (Pasto)
              </button>
              <button type="button" className={formVacina.modo === 'individual' ? 'pecuaria-btn-primary' : 'pecuaria-btn-secondary'} onClick={() => setFormVacina({ ...formVacina, modo: 'individual' })}>
                🏷️ Individual (Brinco)
              </button>
            </div>
            {formVacina.modo === 'lote' ? (
              <div className="pecuaria-field-row">
                <div className="pecuaria-field">
                  <label>Pasto / Lote *</label>
                  <select value={formVacina.pastoId} onChange={(e) => setFormVacina({ ...formVacina, pastoId: e.target.value })}>
                    {pastos.map((p) => <option key={p.id} value={p.id}>{p.nome} ({p.quantidadeAtual || 0} cab.)</option>)}
                  </select>
                </div>
                <div className="pecuaria-field">
                  <label>Qtd. Cabeças Aplicadas</label>
                  <input type="number" min="1" value={formVacina.quantidadeCabecas} onChange={(e) => setFormVacina({ ...formVacina, quantidadeCabecas: e.target.value })} />
                </div>
              </div>
            ) : (
              <div className="pecuaria-field">
                <label>Brinco / RFID *</label>
                <input value={formVacina.brinco} onChange={(e) => setFormVacina({ ...formVacina, brinco: e.target.value })} placeholder="Ex: 1042" required />
              </div>
            )}
            <div className="pecuaria-field">
              <label>Vacina / Medicamento *</label>
              <select value={formVacina.medicamento} onChange={(e) => setFormVacina({ ...formVacina, medicamento: e.target.value })}>
                {vacinasOpcoes.map((v) => <option key={v} value={v}>{v}</option>)}
              </select>
            </div>
            {formVacina.medicamento === 'Outro Medicamento' && (
              <div className="pecuaria-field">
                <label>Nome do Medicamento *</label>
                <input value={formVacina.medicamentoOutro} onChange={(e) => setFormVacina({ ...formVacina, medicamentoOutro: e.target.value })} required />
              </div>
            )}
            <div className="pecuaria-field-row">
              <div className="pecuaria-field">
                <label>Dose (ml / g)</label>
                <input value={formVacina.doseMl} onChange={(e) => setFormVacina({ ...formVacina, doseMl: e.target.value })} placeholder="Ex: 5 ml" />
              </div>
              <div className="pecuaria-field">
                <label>Via de Aplicação</label>
                <select value={formVacina.via} onChange={(e) => setFormVacina({ ...formVacina, via: e.target.value })}>
                  <option>Subcutânea</option>
                  <option>Intramuscular</option>
                  <option>Oral</option>
                  <option>Pour-on (Dorso)</option>
                  <option>Intravenosa</option>
                  <option>Tópica</option>
                </select>
              </div>
            </div>
            <div className="pecuaria-field-row">
              <div className="pecuaria-field">
                <label>Lote / Frasco</label>
                <input value={formVacina.loteFrasco} onChange={(e) => setFormVacina({ ...formVacina, loteFrasco: e.target.value })} placeholder="Opcional" />
              </div>
              <div className="pecuaria-field">
                <label>Próxima Dose / Reforço</label>
                <input type="date" value={formVacina.proximaDose} onChange={(e) => setFormVacina({ ...formVacina, proximaDose: e.target.value })} />
              </div>
            </div>
            <div className="pecuaria-modal-footer">
              <button type="button" className="pecuaria-btn-secondary" onClick={() => setModalAberto(null)}>Cancelar</button>
              <button type="submit" className="pecuaria-btn-primary">💉 Salvar Aplicação</button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Registro de Morte (Baixa com Motivo e Foto) */}
      {modalAberto === 'morte' && (
        <div className="pecuaria-modal-backdrop" onClick={() => setModalAberto(null)}>
          <form className="pecuaria-modal" onClick={(e) => e.stopPropagation()} onSubmit={salvarMorte}>
            <div className="pecuaria-modal-header">
              <h2 style={{ color: '#f87171' }}>☠️ Registro de Morte (Baixa com Motivo e Foto)</h2>
              <button type="button" className="pecuaria-btn-secondary" onClick={() => setModalAberto(null)}>✕</button>
            </div>
            <div className="pecuaria-field-row">
              <div className="pecuaria-field">
                <label>Brinco / RFID</label>
                <input value={formMorte.brinco} onChange={(e) => setFormMorte({ ...formMorte, brinco: e.target.value })} placeholder="Ex: 1042 ou Sem brinco" />
              </div>
              <div className="pecuaria-field">
                <label>Pasto *</label>
                <select value={formMorte.pastoId} onChange={(e) => setFormMorte({ ...formMorte, pastoId: e.target.value })}>
                  {pastos.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
                </select>
              </div>
            </div>
            <div className="pecuaria-field">
              <label>Motivo da Morte *</label>
              <select value={formMorte.motivo} onChange={(e) => setFormMorte({ ...formMorte, motivo: e.target.value })}>
                {MOTIVOS_MORTE.map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
            </div>
            <div className="pecuaria-field">
              <label>📷 Foto de Comprovação (Câmera ou Galeria)</label>
              <input type="file" accept="image/*" capture="environment" onChange={(e) => handleFotoUpload(e.target.files?.[0], 'morte')} />
              {formMorte.fotoBase64 && (
                <img src={formMorte.fotoBase64} alt="Prévia" style={{ marginTop: '8px', maxHeight: '160px', borderRadius: '10px', objectFit: 'cover', border: '1px solid #ef4444' }} />
              )}
            </div>
            <div className="pecuaria-field">
              <label>Observações / Detalhes</label>
              <textarea rows={2} value={formMorte.observacoes} onChange={(e) => setFormMorte({ ...formMorte, observacoes: e.target.value })} placeholder="Local encontrado, sinais observados..." />
            </div>
            <div className="pecuaria-modal-footer">
              <button type="button" className="pecuaria-btn-secondary" onClick={() => setModalAberto(null)}>Cancelar</button>
              <button type="submit" className="pecuaria-btn-primary" style={{ background: 'linear-gradient(135deg, #dc2626 0%, #991b1b 100%)' }}>
                ☠️ Confirmar Baixa
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Registro de Animal Quebrado / Machucado (Enfermaria e Tratamento) */}
      {modalAberto === 'enfermaria' && (
        <div className="pecuaria-modal-backdrop" onClick={() => setModalAberto(null)}>
          <form className="pecuaria-modal" onClick={(e) => e.stopPropagation()} onSubmit={salvarEnfermaria}>
            <div className="pecuaria-modal-header">
              <h2 style={{ color: '#fbbf24' }}>🩹 Animal Quebrado / Machucado (Enfermaria)</h2>
              <button type="button" className="pecuaria-btn-secondary" onClick={() => setModalAberto(null)}>✕</button>
            </div>
            <div className="pecuaria-field-row">
              <div className="pecuaria-field">
                <label>Brinco / RFID *</label>
                <input value={formEnfermaria.brinco} onChange={(e) => setFormEnfermaria({ ...formEnfermaria, brinco: e.target.value })} placeholder="Ex: 1042" required />
              </div>
              <div className="pecuaria-field">
                <label>Pasto de Origem</label>
                <select value={formEnfermaria.pastoOrigemId} onChange={(e) => setFormEnfermaria({ ...formEnfermaria, pastoOrigemId: e.target.value })}>
                  {pastos.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
                </select>
              </div>
            </div>
            <div className="pecuaria-field-row">
              <div className="pecuaria-field">
                <label>Tipo de Lesão / Ocorrência *</label>
                <select value={formEnfermaria.lesao} onChange={(e) => setFormEnfermaria({ ...formEnfermaria, lesao: e.target.value })}>
                  {TIPOS_LESAO.map((l) => <option key={l} value={l}>{l}</option>)}
                </select>
              </div>
              <div className="pecuaria-field">
                <label>Gravidade</label>
                <select value={formEnfermaria.gravidade} onChange={(e) => setFormEnfermaria({ ...formEnfermaria, gravidade: e.target.value })}>
                  <option>Leve</option>
                  <option>Moderada</option>
                  <option>Grave</option>
                </select>
              </div>
            </div>
            <div className="pecuaria-field">
              <label>Tratamento / Medicamento Aplicado</label>
              <input value={formEnfermaria.tratamento} onChange={(e) => setFormEnfermaria({ ...formEnfermaria, tratamento: e.target.value })} placeholder="Ex: Spray prata + 15ml antibiótico + curativo" />
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.84rem', marginBottom: '12px', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={formEnfermaria.moverParaEnfermaria}
                onChange={(e) => setFormEnfermaria({ ...formEnfermaria, moverParaEnfermaria: e.target.checked })}
              />
              Mover automaticamente para o Pasto Enfermaria
            </label>
            <div className="pecuaria-field">
              <label>📷 Foto (Opcional)</label>
              <input type="file" accept="image/*" capture="environment" onChange={(e) => handleFotoUpload(e.target.files?.[0], 'enfermaria')} />
              {formEnfermaria.fotoBase64 && (
                <img src={formEnfermaria.fotoBase64} alt="Lesão" style={{ marginTop: '8px', maxHeight: '140px', borderRadius: '10px', objectFit: 'cover' }} />
              )}
            </div>
            <div className="pecuaria-field">
              <label>Observações</label>
              <textarea rows={2} value={formEnfermaria.observacoes} onChange={(e) => setFormEnfermaria({ ...formEnfermaria, observacoes: e.target.value })} />
            </div>
            <div className="pecuaria-modal-footer">
              <button type="button" className="pecuaria-btn-secondary" onClick={() => setModalAberto(null)}>Cancelar</button>
              <button type="submit" className="pecuaria-btn-primary" style={{ background: 'linear-gradient(135deg, #d97706 0%, #b45309 100%)' }}>
                🩹 Registrar na Enfermaria
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal de Alerta Automático quando o Gestor cria um Novo Agendamento (Campanha ou Abate) */}
      {alertaNovoAgendamento && (
        <div
          className="pecuaria-modal-backdrop"
          style={{ zIndex: 99997 }}
          onClick={() => marcarAlertaAgendamentoVisto(alertaNovoAgendamento)}
        >
          <div
            className="pecuaria-modal pecuaria-alerta-agendamento"
            style={{ maxWidth: '470px', borderColor: 'rgba(250, 204, 21, 0.75)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="pecuaria-modal-header">
              <h2 style={{ color: '#facc15' }}>
                {alertaNovoAgendamento._tipoAgendamento === 'abate'
                  ? '🚛 Novo Agendamento de Abate / Embarque'
                  : '🔔 Novo Agendamento do Gestor'}
              </h2>
              <button
                type="button"
                className="pecuaria-btn-secondary"
                onClick={() => marcarAlertaAgendamentoVisto(alertaNovoAgendamento)}
              >
                ✕
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '12px' }}>
              <div style={{ background: '#090d16', border: '1px solid #1e293b', borderRadius: '10px', padding: '10px 12px' }}>
                <div style={{ fontSize: '0.7rem', color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase' }}>Nome do Agendamento</div>
                <div style={{ fontSize: '1rem', fontWeight: 900, color: '#facc15', marginTop: '3px' }}>
                  {alertaNovoAgendamento._tipoAgendamento === 'abate' ? '🚛' : '📌'} {alertaNovoAgendamento._titulo}
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <div style={{ background: '#090d16', border: '1px solid #1e293b', borderRadius: '10px', padding: '10px 12px' }}>
                  <div style={{ fontSize: '0.7rem', color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase' }}>Data Programada</div>
                  <div style={{ fontSize: '0.95rem', fontWeight: 800, color: '#38bdf8', marginTop: '3px' }}>
                    📅 {fmtDataBR(alertaNovoAgendamento._data)}
                  </div>
                </div>
                <div style={{ background: '#090d16', border: '1px solid #1e293b', borderRadius: '10px', padding: '10px 12px' }}>
                  <div style={{ fontSize: '0.7rem', color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase' }}>Pasto / Alvo</div>
                  <div style={{ fontSize: '0.9rem', fontWeight: 800, color: '#4ade80', marginTop: '3px' }}>
                    🌿 {alertaNovoAgendamento._pasto}
                  </div>
                </div>
              </div>

              <div style={{ background: '#090d16', border: '1px solid #1e293b', borderRadius: '10px', padding: '10px 12px', fontSize: '0.84rem', color: '#e2e8f0' }}>
                {alertaNovoAgendamento._detalhe}
                {alertaNovoAgendamento.observacoes ? ` • ${alertaNovoAgendamento.observacoes}` : ''}
              </div>
            </div>

            <div className="pecuaria-modal-footer">
              <button
                type="button"
                className="pecuaria-btn-secondary"
                onClick={() => marcarAlertaAgendamentoVisto(alertaNovoAgendamento)}
              >
                ✅ Ciente
              </button>
              {alertaNovoAgendamento._tipoAgendamento === 'abate' ? (
                <button
                  type="button"
                  className="pecuaria-btn-primary"
                  onClick={() => {
                    marcarAlertaAgendamentoVisto(alertaNovoAgendamento);
                    setAbaAtiva('abate');
                  }}
                >
                  🚛 Abrir Aba Abate
                </button>
              ) : (
                <button
                  type="button"
                  className="pecuaria-btn-primary"
                  onClick={() => {
                    const camp = alertaNovoAgendamento;
                    marcarAlertaAgendamentoVisto(camp);
                    abrirModal('vacina', {
                      pastoId: camp.pastoId,
                      medicamento: camp.medicamento,
                      campanhaNome: camp.nome,
                    });
                  }}
                >
                  💉 Aplicar Agora
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal Próprio do Sistema para Confirmação de Exclusão (Tela do Peão) */}
      {idParaExcluirPeao && (
        <div
          className="pecuaria-modal-backdrop"
          style={{ zIndex: 99998 }}
          onClick={() => setIdParaExcluirPeao(null)}
        >
          <div
            className="pecuaria-modal"
            style={{ maxWidth: '420px', borderColor: 'rgba(239, 68, 68, 0.5)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="pecuaria-modal-header">
              <h2 style={{ color: '#f87171' }}>🗑️ Confirmar Exclusão</h2>
              <button type="button" className="pecuaria-btn-secondary" onClick={() => setIdParaExcluirPeao(null)}>✕</button>
            </div>
            <p style={{ margin: '0 0 12px', fontSize: '0.9rem', color: '#e2e8f0', lineHeight: 1.45 }}>
              Deseja realmente excluir este registro?
            </p>
            <div style={{ fontSize: '0.78rem', color: '#94a3b8', background: '#090d16', border: '1px solid #1e293b', borderRadius: '10px', padding: '10px 12px', marginBottom: '6px' }}>
              Esta ação removerá o registro permanentemente.
            </div>
            <div className="pecuaria-modal-footer">
              <button type="button" className="pecuaria-btn-secondary" onClick={() => setIdParaExcluirPeao(null)}>
                Cancelar
              </button>
              <button
                type="button"
                className="pecuaria-btn-primary"
                style={{ background: 'linear-gradient(135deg, #dc2626 0%, #991b1b 100%)' }}
                onClick={confirmarExcluirPeao}
              >
                🗑️ Confirmar Exclusão
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Nativo: Todos os Detalhes da Aplicação de Vacina / Medicamento */}
      {vacinaDetalhePeao && (() => {
        const v = vacinaDetalhePeao;
        const carenciaDias = Number(v.carenciaDias) || 28;
        const dtAplic = new Date(v.createdAt || Date.now());
        const dtLib = new Date(dtAplic.getTime() + carenciaDias * 86400000);
        return (
          <div className="pecuaria-modal-backdrop" onClick={() => setVacinaDetalhePeao(null)}>
            <div className="pecuaria-modal" style={{ maxWidth: '560px' }} onClick={(e) => e.stopPropagation()}>
              <h3 style={{ margin: '0 0 12px', color: '#2dd4bf' }}>
                💉 Detalhes da Aplicação — {v.medicamento}
              </h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '10px', marginBottom: '14px' }}>
                <div style={{ background: '#090d16', border: '1px solid #1e293b', borderRadius: '10px', padding: '10px 12px' }}>
                  <div style={{ fontSize: '0.7rem', color: '#94a3b8', textTransform: 'uppercase', fontWeight: 700 }}>Modo / Alvo</div>
                  <div style={{ fontSize: '0.9rem', color: '#f8fafc', fontWeight: 700, marginTop: '2px' }}>
                    {v.modo === 'individual' ? `Individual • Brinco ${v.brinco || '—'}` : `Em Lote • ${v.pastoNome || '—'} (${v.quantidadeCabecas || 0} cab.)`}
                  </div>
                </div>
                <div style={{ background: '#090d16', border: '1px solid #1e293b', borderRadius: '10px', padding: '10px 12px' }}>
                  <div style={{ fontSize: '0.7rem', color: '#94a3b8', textTransform: 'uppercase', fontWeight: 700 }}>Dose / Via</div>
                  <div style={{ fontSize: '0.9rem', color: '#f8fafc', fontWeight: 700, marginTop: '2px' }}>
                    {v.doseMl ? `${v.doseMl}` : '—'} • {v.via || '—'}
                  </div>
                </div>
                <div style={{ background: '#090d16', border: '1px solid #1e293b', borderRadius: '10px', padding: '10px 12px' }}>
                  <div style={{ fontSize: '0.7rem', color: '#94a3b8', textTransform: 'uppercase', fontWeight: 700 }}>Lote / Frasco</div>
                  <div style={{ fontSize: '0.9rem', color: '#f8fafc', fontWeight: 700, marginTop: '2px' }}>{v.loteFrasco || 'Não informado'}</div>
                </div>
                <div style={{ background: '#090d16', border: '1px solid #1e293b', borderRadius: '10px', padding: '10px 12px' }}>
                  <div style={{ fontSize: '0.7rem', color: '#94a3b8', textTransform: 'uppercase', fontWeight: 700 }}>Carência / Liberação Abate</div>
                  <div style={{ fontSize: '0.9rem', color: '#fbbf24', fontWeight: 800, marginTop: '2px' }}>
                    {carenciaDias} dia(s) • {dtLib.toLocaleDateString('pt-BR')}
                  </div>
                </div>
                <div style={{ background: '#090d16', border: '1px solid #1e293b', borderRadius: '10px', padding: '10px 12px' }}>
                  <div style={{ fontSize: '0.7rem', color: '#94a3b8', textTransform: 'uppercase', fontWeight: 700 }}>Próxima Dose</div>
                  <div style={{ fontSize: '0.9rem', color: '#f8fafc', fontWeight: 700, marginTop: '2px' }}>{v.proximaDose || 'Sem reforço agendado'}</div>
                </div>
                <div style={{ background: '#090d16', border: '1px solid #1e293b', borderRadius: '10px', padding: '10px 12px' }}>
                  <div style={{ fontSize: '0.7rem', color: '#94a3b8', textTransform: 'uppercase', fontWeight: 700 }}>Aplicado Por / Data</div>
                  <div style={{ fontSize: '0.84rem', color: '#f8fafc', fontWeight: 700, marginTop: '2px' }}>
                    👤 {v.usuarioNome || 'Operador'} • 🕒 {dtAplic.toLocaleString('pt-BR')}
                  </div>
                </div>
              </div>

              {v.observacoes && (
                <div style={{ background: '#090d16', border: '1px solid #1e293b', borderRadius: '10px', padding: '10px 12px', marginBottom: '14px' }}>
                  <div style={{ fontSize: '0.7rem', color: '#94a3b8', textTransform: 'uppercase', fontWeight: 700 }}>Observações</div>
                  <div style={{ fontSize: '0.86rem', color: '#e2e8f0', marginTop: '4px', whiteSpace: 'pre-wrap' }}>{v.observacoes}</div>
                </div>
              )}

              <div className="pecuaria-modal-footer">
                <button type="button" className="pecuaria-btn-primary" onClick={() => setVacinaDetalhePeao(null)}>
                  Fechar
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Lightbox de Foto */}
      {fotoLightbox && (
        <div
          className="pecuaria-modal-backdrop"
          style={{ zIndex: 999999, background: 'rgba(2, 6, 23, 0.92)' }}
          onClick={() => setFotoLightbox(null)}
        >
          <div onClick={(e) => e.stopPropagation()} style={{ maxWidth: '94vw', maxHeight: '92vh', textAlign: 'center' }}>
            <img src={fotoLightbox} alt="Foto ampliada" style={{ maxWidth: '100%', maxHeight: '84vh', borderRadius: '12px', border: '2px solid #475569', boxShadow: '0 24px 70px rgba(0,0,0,0.85)' }} />
            <div style={{ marginTop: '12px' }}>
              <button type="button" className="pecuaria-btn-primary" onClick={() => setFotoLightbox(null)}>✕ Fechar Foto</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
