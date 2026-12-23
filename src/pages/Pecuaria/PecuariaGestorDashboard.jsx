// src/pages/Pecuaria/PecuariaGestorDashboard.jsx
// Tela do GESTOR (Escritório / Dashboard) — Pecuária Completa
import React, { useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import {
  salvarRegistroPecuaria,
  excluirRegistroPecuaria,
  zerarQuantidadePasto,
  limparTodosDadosPecuaria,
} from '../../services/pecuariaService';
import { gerarRelatorioPecuariaPDF } from '../../utils/gerarRelatorioPecuariaPDF';
import { getUser } from '../../auth/auth';
import ModalVisualizadorDocumento from '../../components/Visual Geral do Sistema/ModalVisualizadorDocumento';

const RACAS_PADRAO = ['Nelore', 'Angus', 'Brahman', 'Cruzamento Industrial (F1)', 'Senepol', 'Brangus', 'Girolando', 'Tabapuã'];

export default function PecuariaGestorDashboard({
  registros = [],
  pastos = [],
  animais = [],
  contagens = [],
  transferencias = [],
  pesagens = [],
  vacinas = [],
  mortes = [],
  enfermaria = [],
  recarregar,
  onAbrirFoto,
}) {
  const [secao, setSecao] = useState('resumo'); // resumo | pastos | rastreabilidade | sanitario | desempenho | baixas | abate | inventario | auditoria | cadastros
  const [subCadastro, setSubCadastro] = useState('pastos'); // pastos | lotes | racas | medicamentos | usuarios
  const [pesoAlvoAbate, setPesoAlvoAbate] = useState(() => {
    try {
      const n = Number(localStorage.getItem('jsa_pecuaria_peso_alvo_kg'));
      return Number.isFinite(n) && n > 0 ? n : 540;
    } catch {
      return 540;
    }
  });
  const [margemGanhoKg, setMargemGanhoKg] = useState(() => {
    try {
      const n = Number(localStorage.getItem('jsa_pecuaria_margem_ganho_kg'));
      return Number.isFinite(n) && n >= 0 ? n : 20;
    } catch {
      return 20;
    }
  });
  const [margemPerdaKg, setMargemPerdaKg] = useState(() => {
    try {
      const n = Number(localStorage.getItem('jsa_pecuaria_margem_perda_kg'));
      return Number.isFinite(n) && n >= 0 ? n : 40;
    } catch {
      return 40;
    }
  });
  const [pesoAlvoInput, setPesoAlvoInput] = useState('540');
  const [margemGanhoInput, setMargemGanhoInput] = useState('20');
  const [margemPerdaInput, setMargemPerdaInput] = useState('40');
  const [rendimentoPadrao, setRendimentoPadrao] = useState(() => {
    try {
      const n = Number(localStorage.getItem('jsa_pecuaria_rendimento_pct'));
      return Number.isFinite(n) && n > 0 ? n : 52;
    } catch {
      return 52;
    }
  });
  const [rendimentoInput, setRendimentoInput] = useState('52');
  const [buscaRastreio, setBuscaRastreio] = useState('');
  const [soDivergencias, setSoDivergencias] = useState(false);
  const [filtroAuditoriaTipo, setFiltroAuditoriaTipo] = useState('todos');
  const [filtroAuditoriaUser, setFiltroAuditoriaUser] = useState('');

  // Modais do Gestor
  const [modalGestor, setModalGestor] = useState(null); // 'animal' | 'abate' | 'campanha' | 'raca' | 'med' | 'lote' | 'usuario' | 'peso_medio' | 'mortes_lista'
  const [filtroMotivoMorteModal, setFiltroMotivoMorteModal] = useState('todos');
  const [morteSelecionadaDetalhe, setMorteSelecionadaDetalhe] = useState(null);
  const [idParaExcluir, setIdParaExcluir] = useState(null);
  const [pastoParaZerar, setPastoParaZerar] = useState(null);
  const [confirmLimparTudo, setConfirmLimparTudo] = useState(false);
  const [limpandoTudo, setLimpandoTudo] = useState(false);
  const [alertaSanitarioDetalhe, setAlertaSanitarioDetalhe] = useState(null);
  const [gerandoRelatorio, setGerandoRelatorio] = useState(false);
  const [relatorioModalDoc, setRelatorioModalDoc] = useState(null); // { url, title, filename }
  const [pesoMedioInput, setPesoMedioInput] = useState('');
  const [pesoMedioLocalManual, setPesoMedioLocalManual] = useState(() => {
    try {
      const saved = localStorage.getItem('jsa_pecuaria_peso_medio_manual_kg');
      const n = Number(saved);
      return Number.isFinite(n) && n > 0 ? n : null;
    } catch {
      return null;
    }
  });
  const [formAnimal, setFormAnimal] = useState({
    id: '',
    brinco: '',
    rfid: '',
    sisbov: '',
    origem: 'Nascimento na Fazenda',
    gta: '',
    raca: 'Nelore',
    sexo: 'Macho',
    dataNascimento: '',
    pastoId: '',
    categoria: 'Boi Gordo',
    ultimoPesoKg: '',
    status: 'Ativo',
  });
  const [formAbate, setFormAbate] = useState({
    id: '',
    romaneio: '',
    frigorifico: '',
    dataEmbarque: new Date().toISOString().slice(0, 10),
    pastoId: '',
    quantidadeCabecas: '20',
    pesoVivoTotalKg: '',
    pesoCarcacaKg: '',
    valorArroba: '310',
    observacoes: '',
  });
  const [formCampanha, setFormCampanha] = useState({
    id: '',
    nome: 'Campanha Febre Aftosa',
    medicamento: 'Febre Aftosa',
    pastoId: 'todos',
    dataPrevista: new Date().toISOString().slice(0, 10),
    carenciaDias: '28',
    observacoes: '',
  });
  const [formCadBase, setFormCadBase] = useState({ nome: '', detalhe: '', carenciaDias: '28', via: 'Subcutânea', perfil: 'GESTOR', email: '' });
  const [formPastoGestor, setFormPastoGestor] = useState({ id: '', nome: '', lote: '', quantidadeAtual: '0', capacidade: '120', areaHa: '' });

  // Coleções extras salvas no mesmo repositório unificado
  const abates = useMemo(() => registros.filter((r) => r.tipo === 'abate'), [registros]);
  const campanhas = useMemo(() => registros.filter((r) => r.tipo === 'campanha_sanitaria'), [registros]);
  const lotesBase = useMemo(() => registros.filter((r) => r.tipo === 'cadastro_lote'), [registros]);
  const racasBase = useMemo(() => registros.filter((r) => r.tipo === 'cadastro_raca'), [registros]);
  const medsBase = useMemo(() => registros.filter((r) => r.tipo === 'cadastro_medicamento'), [registros]);
  const usuariosBase = useMemo(() => registros.filter((r) => r.tipo === 'usuario_perfil'), [registros]);

  const racasDisponiveis = useMemo(
    () => Array.from(new Set([...RACAS_PADRAO, ...racasBase.map((r) => r.nome).filter(Boolean)])),
    [racasBase]
  );

  const avaliarCorPesoVsMedia = (pesoVal, mediaOverride = null) => {
    const val = Number(pesoVal);
    const media = Number(mediaOverride ?? pesoMedioRebanho) || 0;
    if (!Number.isFinite(val) || media <= 0) {
      return { cor: '#94a3b8', bg: 'rgba(148,163,184,0.16)', border: '#334155', label: 'Sem dado' };
    }
    const limiteVermelho = Number((media * 0.6).toFixed(1)); // 40% abaixo do valor médio
    if (val >= media) {
      return { cor: '#4ade80', bg: 'rgba(34,197,94,0.18)', border: '#22c55e', label: '🟢 Superior à Média' };
    }
    if (val > limiteVermelho) {
      return { cor: '#fbbf24', bg: 'rgba(245,158,11,0.2)', border: '#f59e0b', label: '🟡 Inferior à Média' };
    }
    return { cor: '#f87171', bg: 'rgba(239,68,68,0.2)', border: '#ef4444', label: '🔴 40%+ Abaixo da Média' };
  };

  const salvarPesoAlvoModal = (e) => {
    e.preventDefault();
    const n = Number(String(pesoAlvoInput).replace(',', '.'));
    if (!Number.isFinite(n) || n <= 0) return toast.warn('Informe um peso alvo válido (kg).');
    const arred = Number(n.toFixed(1));
    setPesoAlvoAbate(arred);
    try { localStorage.setItem('jsa_pecuaria_peso_alvo_kg', String(arred)); } catch {}
    toast.success(`🎯 Peso alvo atualizado para ${arred} kg!`);
    setModalGestor(null);
  };

  const salvarMargemModal = async (e) => {
    e.preventDefault();
    const m = Number(String(pesoMedioInput).replace(',', '.'));
    const g = Number(String(margemGanhoInput || 0).replace(',', '.'));
    const p = Number(String(margemPerdaInput || 0).replace(',', '.'));
    if (!Number.isFinite(m) || m <= 0) {
      return toast.warn('Informe um Valor Médio válido (kg).');
    }
    if (!Number.isFinite(g) || g < 0 || !Number.isFinite(p) || p < 0) {
      return toast.warn('Informe valores válidos (>= 0) para margem de ganho e perda.');
    }
    const mArred = Number(m.toFixed(1));
    setPesoMedioLocalManual(mArred);
    setMargemGanhoKg(Number(g.toFixed(1)));
    setMargemPerdaKg(Number(p.toFixed(1)));
    try {
      localStorage.setItem('jsa_pecuaria_peso_medio_manual_kg', String(mArred));
      localStorage.setItem('jsa_pecuaria_margem_ganho_kg', String(Number(g.toFixed(1))));
      localStorage.setItem('jsa_pecuaria_margem_perda_kg', String(Number(p.toFixed(1))));
    } catch {}
    await salvarRegistroPecuaria({
      id: 'pec_config_gestor_peso_medio',
      tipo: 'config_gestor',
      pesoMedioManualKg: mArred,
    });
    toast.success(`📊 Valor Médio (${mArred} kg) e Margens (+${g} kg / -${p} kg) salvos!`);
    setModalGestor(null);
    await recarregar();
  };

  const salvarParametrosEstimativaModal = (e) => {
    e.preventDefault();
    const r = Number(String(rendimentoInput).replace(',', '.'));
    const p = Number(String(pesoAlvoInput).replace(',', '.'));
    if (!Number.isFinite(r) || r <= 0 || r > 100) {
      return toast.warn('Informe um Rendimento de Carcaça válido (1% a 100%).');
    }
    if (!Number.isFinite(p) || p <= 0) {
      return toast.warn('Informe um Peso Alvo de Abate válido (kg).');
    }
    const rArred = Number(r.toFixed(1));
    const pArred = Number(p.toFixed(1));
    setRendimentoPadrao(rArred);
    setPesoAlvoAbate(pArred);
    try {
      localStorage.setItem('jsa_pecuaria_rendimento_pct', String(rArred));
      localStorage.setItem('jsa_pecuaria_peso_alvo_kg', String(pArred));
    } catch {}
    toast.success(`⚙️ Parâmetros atualizados: Carcaça ${rArred}% • Peso Alvo ${pArred} kg!`);
    setModalGestor(null);
  };

  // ================= 1. RESUMO GERAL DO REBANHO =================
  const totalCabecas = useMemo(
    () => pastos.reduce((acc, p) => acc + Math.max(0, Number(p.quantidadeAtual) || 0), 0),
    [pastos]
  );

  const pesoMedioConfigRemoto = useMemo(() => {
    const cfg = registros.find((r) => r.tipo === 'config_gestor' && Number(r.pesoMedioManualKg) > 0);
    return cfg ? Number(cfg.pesoMedioManualKg) : null;
  }, [registros]);

  const pesoMedioCalculadoAuto = useMemo(() => {
    const pesosValidos = [
      ...animais.map((a) => Number(a.ultimoPesoKg)).filter((v) => Number.isFinite(v) && v > 0),
      ...pesagens.map((p) => Number(p.pesoKg)).filter((v) => Number.isFinite(v) && v > 0),
    ];
    if (pesosValidos.length === 0) return 420;
    return Number((pesosValidos.reduce((a, b) => a + b, 0) / pesosValidos.length).toFixed(1));
  }, [animais, pesagens]);

  const isPesoMedioManual = Boolean(
    (pesoMedioLocalManual && pesoMedioLocalManual > 0) ||
    (pesoMedioConfigRemoto && pesoMedioConfigRemoto > 0)
  );

  const pesoMedioRebanho = useMemo(() => {
    if (pesoMedioLocalManual && pesoMedioLocalManual > 0) return pesoMedioLocalManual;
    if (pesoMedioConfigRemoto && pesoMedioConfigRemoto > 0) return pesoMedioConfigRemoto;
    return pesoMedioCalculadoAuto;
  }, [pesoMedioLocalManual, pesoMedioConfigRemoto, pesoMedioCalculadoAuto]);

  const salvarPesoMedioManual = async (e) => {
    e.preventDefault();
    const val = Number(String(pesoMedioInput).replace(',', '.'));
    if (!Number.isFinite(val) || val <= 0) {
      return toast.warn('Informe um peso médio válido (kg).');
    }
    const valArred = Number(val.toFixed(1));
    setPesoMedioLocalManual(valArred);
    try {
      localStorage.setItem('jsa_pecuaria_peso_medio_manual_kg', String(valArred));
    } catch {}
    await salvarRegistroPecuaria({
      id: 'pec_config_gestor_peso_medio',
      tipo: 'config_gestor',
      pesoMedioManualKg: valArred,
    });
    toast.success(`⚖️ Peso médio do rebanho atualizado para ${valArred} kg!`);
    setModalGestor(null);
    await recarregar();
  };

  const restaurarPesoMedioAuto = async () => {
    setPesoMedioLocalManual(null);
    try {
      localStorage.removeItem('jsa_pecuaria_peso_medio_manual_kg');
    } catch {}
    await excluirRegistroPecuaria('pec_config_gestor_peso_medio');
    toast.info(`🔄 Peso médio restaurado para cálculo automático (${pesoMedioCalculadoAuto} kg).`);
    setModalGestor(null);
    await recarregar();
  };

  const arrobasEstimadas = useMemo(() => {
    const carcacaPorCabeca = (pesoMedioRebanho * (Number(rendimentoPadrao) || 52)) / 100;
    return Number(((totalCabecas * carcacaPorCabeca) / 15).toFixed(1));
  }, [totalCabecas, pesoMedioRebanho, rendimentoPadrao]);

  const areaTotalHa = useMemo(
    () => pastos.reduce((acc, p) => acc + (Number(p.areaHa) || 0), 0),
    [pastos]
  );

  const uaTotal = useMemo(() => Number(((totalCabecas * pesoMedioRebanho) / 450).toFixed(1)), [totalCabecas, pesoMedioRebanho]);
  const uaPorHaGeral = areaTotalHa > 0 ? Number((uaTotal / areaTotalHa).toFixed(2)) : 0;
  const enfermariaAtivos = useMemo(() => enfermaria.filter((e) => e.status !== 'Alta'), [enfermaria]);
  const taxaMortalidade = totalCabecas + mortes.length > 0
    ? Number(((mortes.length / (totalCabecas + mortes.length)) * 100).toFixed(2))
    : 0;

  // ================= 4. CARÊNCIA SANITÁRIA & ALERTAS =================
  const alertasSanitarios = useMemo(() => {
    const hoje = new Date();
    const lista = [];
    vacinas.forEach((v) => {
      const carenciaDias = Number(v.carenciaDias) || 28;
      const dtAplic = new Date(v.createdAt || Date.now());
      const dtFimCarencia = new Date(dtAplic.getTime() + carenciaDias * 86400000);
      const diasRestantes = Math.ceil((dtFimCarencia - hoje) / 86400000);
      if (diasRestantes > 0) {
        lista.push({
          id: `car_${v.id}`,
          nivel: 'carencia',
          titulo: `🚫 Carência Ativa: ${v.medicamento}`,
          alvo: v.modo === 'individual' ? `Brinco ${v.brinco}` : `${v.pastoNome} (${v.quantidadeCabecas} cab.)`,
          detalhe: `Liberação para abate em ${dtFimCarencia.toLocaleDateString('pt-BR')} (${diasRestantes} dia(s) restantes)`,
          carenciaDias,
          dataLiberacao: dtFimCarencia.toLocaleDateString('pt-BR'),
          diasRestantes,
          registro: v,
        });
      }
      if (v.proximaDose) {
        const dtProx = new Date(`${v.proximaDose}T12:00:00`);
        const diasProx = Math.ceil((dtProx - hoje) / 86400000);
        if (diasProx <= 15) {
          lista.push({
            id: `ref_${v.id}`,
            nivel: diasProx < 0 ? 'vencido' : 'alerta',
            titulo: `${diasProx < 0 ? '🔴 Reforço Vencido' : '🟡 Reforço Próximo'}: ${v.medicamento}`,
            alvo: v.modo === 'individual' ? `Brinco ${v.brinco}` : `${v.pastoNome}`,
            detalhe: `Data prevista: ${dtProx.toLocaleDateString('pt-BR')} (${diasProx < 0 ? `${Math.abs(diasProx)} dia(s) atraso` : `em ${diasProx} dia(s)`})`,
            carenciaDias,
            dataLiberacao: dtFimCarencia.toLocaleDateString('pt-BR'),
            diasProx,
            registro: v,
          });
        }
      }
    });
    return lista;
  }, [vacinas]);

  // ================= 5. DESEMPENHO (GMD & PROJEÇÃO DE ABATE) =================
  const desempenhoPorAnimal = useMemo(() => {
    const porBrinco = new Map();
    pesagens.forEach((p) => {
      const b = String(p.brinco || '').trim();
      if (!b) return;
      if (!porBrinco.has(b)) porBrinco.set(b, []);
      porBrinco.get(b).push(p);
    });

    const linhas = [];
    porBrinco.forEach((lista, brinco) => {
      const ord = [...lista].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
      const primeira = ord[0];
      const ultima = ord[ord.length - 1];
      const pesoAtual = Number(ultima.pesoKg) || 0;
      const pesoInicial = Number(primeira.pesoKg) || pesoAtual;
      const dias = Math.max(1, Math.round((new Date(ultima.createdAt) - new Date(primeira.createdAt)) / 86400000));
      const gmd = ord.length > 1 ? Number(((pesoAtual - pesoInicial) / dias).toFixed(3)) : 0.85; // 0.85 kg/dia est. se 1 pesagem
      const gmdUsado = gmd > 0.05 ? gmd : 0.75;
      const faltaKg = Math.max(0, Number(pesoAlvoAbate) - pesoAtual);
      const diasParaAbate = faltaKg > 0 ? Math.ceil(faltaKg / gmdUsado) : 0;
      const dataProjecao = new Date(Date.now() + diasParaAbate * 86400000);
      linhas.push({
        brinco,
        pastoNome: ultima.pastoNome || '—',
        categoria: ultima.categoria || '—',
        qtdPesagens: ord.length,
        pesoInicial,
        pesoAtual,
        gmdReal: ord.length > 1 ? gmd : null,
        diasParaAbate,
        dataProjecao: faltaKg === 0 ? 'Pronto p/ Abate' : dataProjecao.toLocaleDateString('pt-BR'),
        arrobasAtuais: Number(((pesoAtual * (rendimentoPadrao / 100)) / 15).toFixed(2)),
      });
    });
    return linhas.sort((a, b) => b.pesoAtual - a.pesoAtual);
  }, [pesagens, pesoAlvoAbate, rendimentoPadrao]);

  const gmdMedioRebanho = useMemo(() => {
    const reais = desempenhoPorAnimal.map((d) => d.gmdReal).filter((v) => v !== null && Number.isFinite(v));
    if (reais.length === 0) return null;
    return Number((reais.reduce((a, b) => a + b, 0) / reais.length).toFixed(3));
  }, [desempenhoPorAnimal]);

  // ================= 6. RESUMO BAIXAS =================
  const mortesPorMotivo = useMemo(() => {
    const mapa = {};
    mortes.forEach((m) => {
      const k = m.motivo || 'Não informado';
      mapa[k] = (mapa[k] || 0) + 1;
    });
    return Object.entries(mapa).sort((a, b) => b[1] - a[1]);
  }, [mortes]);

  // ================= 8. CONFERÊNCIA DE INVENTÁRIO =================
  const contagensFiltradas = useMemo(
    () => (soDivergencias ? contagens.filter((c) => Number(c.diferenca) !== 0) : contagens),
    [contagens, soDivergencias]
  );
  const saldoDivergenciaTotal = useMemo(
    () => contagens.reduce((acc, c) => acc + (Number(c.diferenca) || 0), 0),
    [contagens]
  );

  // ================= 9. AUDITORIA UNIFICADA =================
  const logsAuditoria = useMemo(() => {
    const tiposAudit = ['entrada', 'contagem', 'transferencia', 'pesagem', 'vacina', 'enfermaria', 'morte', 'abate', 'campanha_sanitaria', 'pasto', 'animal'];
    return registros
      .filter((r) => tiposAudit.includes(r.tipo))
      .filter((r) => filtroAuditoriaTipo === 'todos' || r.tipo === filtroAuditoriaTipo)
      .filter((r) => !filtroAuditoriaUser.trim() || String(r.usuarioNome || '').toLowerCase().includes(filtroAuditoriaUser.toLowerCase()))
      .sort((a, b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0));
  }, [registros, filtroAuditoriaTipo, filtroAuditoriaUser]);

  // ================= HANDLERS DO GESTOR =================
  const abrirEdicaoAnimal = (animal = null) => {
    setFormAnimal({
      id: animal?.id || '',
      brinco: animal?.brinco || '',
      rfid: animal?.rfid || '',
      sisbov: animal?.sisbov || '',
      origem: animal?.origem || 'Nascimento na Fazenda',
      gta: animal?.gta || '',
      raca: animal?.raca || 'Nelore',
      sexo: animal?.sexo || 'Macho',
      dataNascimento: animal?.dataNascimento || '',
      pastoId: animal?.pastoId || pastos[0]?.id || '',
      categoria: animal?.categoria || 'Boi Gordo',
      ultimoPesoKg: animal?.ultimoPesoKg ? String(animal.ultimoPesoKg) : '',
      status: animal?.status || 'Ativo',
    });
    setModalGestor('animal');
  };

  const salvarFichaAnimal = async (e) => {
    e.preventDefault();
    if (!formAnimal.brinco.trim()) return toast.warn('Informe o número do Brinco.');
    const pastoObj = pastos.find((p) => p.id === formAnimal.pastoId);
    const ehNovo = !formAnimal.id && !animais.some((a) => String(a.brinco || '').trim().toLowerCase() === formAnimal.brinco.trim().toLowerCase());
    await salvarRegistroPecuaria({
      id: formAnimal.id || `pec_animal_${formAnimal.brinco.trim().replace(/[^a-zA-Z0-9]/g, '_')}`,
      tipo: 'animal',
      brinco: formAnimal.brinco.trim(),
      rfid: formAnimal.rfid.trim(),
      sisbov: formAnimal.sisbov.trim(),
      origem: formAnimal.origem.trim(),
      gta: formAnimal.gta.trim(),
      raca: formAnimal.raca,
      sexo: formAnimal.sexo,
      dataNascimento: formAnimal.dataNascimento,
      pastoId: pastoObj?.id || '',
      pastoNome: pastoObj?.nome || '',
      categoria: formAnimal.categoria,
      ultimoPesoKg: formAnimal.ultimoPesoKg ? Number(formAnimal.ultimoPesoKg) : undefined,
      status: formAnimal.status,
      compartilhado: true,
    });
    if (ehNovo && pastoObj) {
      await salvarRegistroPecuaria({
        ...pastoObj,
        quantidadeAtual: (Number(pastoObj.quantidadeAtual) || 0) + 1,
        compartilhado: true,
      });
    }
    toast.success('🏷️ Ficha de Rastreabilidade / SISBOV salva e sincronizada com o Peão!');
    setModalGestor(null);
    await recarregar();
  };

  const abrirEdicaoAbate = (ab = null) => {
    setFormAbate({
      id: ab?.id || '',
      romaneio: ab?.romaneio || '',
      frigorifico: ab?.frigorifico || '',
      dataEmbarque: ab?.dataEmbarque || new Date().toISOString().slice(0, 10),
      pastoId: ab?.pastoId || pastos[0]?.id || '',
      quantidadeCabecas: String(ab?.quantidadeCabecas ?? 20),
      pesoVivoTotalKg: ab?.pesoVivoTotalKg ? String(ab.pesoVivoTotalKg) : '',
      pesoCarcacaKg: ab?.pesoCarcacaKg ? String(ab.pesoCarcacaKg) : '',
      valorArroba: String(ab?.valorArroba ?? 310),
      observacoes: ab?.observacoes || '',
    });
    setModalGestor('abate');
  };

  const abrirEdicaoCampanha = (c = null) => {
    setFormCampanha({
      id: c?.id || '',
      nome: c?.nome || 'Campanha Febre Aftosa',
      medicamento: c?.medicamento || 'Febre Aftosa',
      pastoId: c?.pastoId || 'todos',
      dataPrevista: c?.dataPrevista || new Date().toISOString().slice(0, 10),
      carenciaDias: String(c?.carenciaDias ?? 28),
      observacoes: c?.observacoes || '',
    });
    setModalGestor('campanha');
  };

  const salvarAbate = async (e) => {
    e.preventDefault();
    const pastoObj = pastos.find((p) => p.id === formAbate.pastoId);
    const qtd = Math.max(1, Number(formAbate.quantidadeCabecas) || 1);
    const pesoVivo = Number(String(formAbate.pesoVivoTotalKg).replace(',', '.')) || 0;
    const pesoCarcaca = Number(String(formAbate.pesoCarcacaKg).replace(',', '.')) || 0;
    const valorArr = Number(String(formAbate.valorArroba).replace(',', '.')) || 0;
    const rendimentoPct = pesoVivo > 0 && pesoCarcaca > 0 ? Number(((pesoCarcaca / pesoVivo) * 100).toFixed(2)) : 0;
    const arrobasTotais = pesoCarcaca > 0 ? Number((pesoCarcaca / 15).toFixed(2)) : Number(((pesoVivo * 0.52) / 15).toFixed(2));
    const valorTotal = Number((arrobasTotais * valorArr).toFixed(2));

    // Só desconta do pasto quando for um novo registro (não desconta novamente ao editar)
    if (!formAbate.id && pastoObj) {
      await salvarRegistroPecuaria({
        ...pastoObj,
        quantidadeAtual: Math.max(0, (Number(pastoObj.quantidadeAtual) || 0) - qtd),
      });
    }
    await salvarRegistroPecuaria({
      id: formAbate.id || undefined,
      tipo: 'abate',
      romaneio: formAbate.romaneio.trim() || `ROM-${Date.now().toString().slice(-5)}`,
      frigorifico: formAbate.frigorifico.trim() || 'Frigorífico',
      dataEmbarque: formAbate.dataEmbarque,
      pastoId: pastoObj?.id || '',
      pastoNome: pastoObj?.nome || '—',
      quantidadeCabecas: qtd,
      pesoVivoTotalKg: pesoVivo,
      pesoCarcacaKg: pesoCarcaca,
      rendimentoPct,
      arrobasTotais,
      valorArroba: valorArr,
      valorTotal,
      observacoes: formAbate.observacoes.trim(),
      compartilhado: true,
    });
    toast.success(
      formAbate.id
        ? `✏️ Abate / Romaneio atualizado! ${arrobasTotais} @ (${rendimentoPct || 52}% rend.)`
        : `🚛 Abate / Romaneio registrado! ${arrobasTotais} @ (${rendimentoPct || 52}% rend.)`
    );
    setModalGestor(null);
    await recarregar();
  };

  const salvarCampanha = async (e) => {
    e.preventDefault();
    if (!formCampanha.nome.trim()) return toast.warn('Informe o nome da campanha.');
    const pastoObj = pastos.find((p) => p.id === formCampanha.pastoId);
    await salvarRegistroPecuaria({
      id: formCampanha.id || undefined,
      tipo: 'campanha_sanitaria',
      nome: formCampanha.nome.trim(),
      medicamento: formCampanha.medicamento.trim(),
      pastoId: formCampanha.pastoId,
      pastoNome: formCampanha.pastoId === 'todos' ? 'Todos os Pastos' : (pastoObj?.nome || '—'),
      dataPrevista: formCampanha.dataPrevista,
      carenciaDias: Number(formCampanha.carenciaDias) || 0,
      observacoes: formCampanha.observacoes.trim(),
      status: 'Programada',
      compartilhado: true,
    });
    toast.success(formCampanha.id ? '✏️ Agendamento / Campanha atualizado!' : '💉 Campanha sanitária programada!');
    setModalGestor(null);
    await recarregar();
  };

  const auditarContagem = async (contagem) => {
    await salvarRegistroPecuaria({
      ...contagem,
      auditado: true,
      auditadoEm: new Date().toISOString(),
    });
    toast.success('✅ Conferência de inventário marcada como auditada!');
    await recarregar();
  };

  const abrirPastoGestor = (pasto = null) => {
    setFormPastoGestor({
      id: pasto?.id || '',
      nome: pasto?.nome || '',
      lote: pasto?.lote || '',
      quantidadeAtual: String(pasto?.quantidadeAtual ?? 0),
      capacidade: String(pasto?.capacidade ?? 120),
      areaHa: pasto?.areaHa ? String(pasto.areaHa) : '',
    });
    setModalGestor('pasto');
  };

  const salvarPastoGestor = async (e) => {
    e.preventDefault();
    if (!formPastoGestor.nome.trim()) return toast.warn('Informe o nome do pasto.');
    await salvarRegistroPecuaria({
      id: formPastoGestor.id || undefined,
      tipo: 'pasto',
      nome: formPastoGestor.nome.trim(),
      lote: formPastoGestor.lote.trim() || 'Lote Geral',
      quantidadeAtual: Math.max(0, Number(formPastoGestor.quantidadeAtual) || 0),
      capacidade: Math.max(1, Number(formPastoGestor.capacidade) || 100),
      areaHa: formPastoGestor.areaHa ? Number(formPastoGestor.areaHa) : null,
      compartilhado: true,
    });
    toast.success(formPastoGestor.id ? '🌿 Pasto atualizado e visível para o Peão!' : '🌿 Novo Pasto cadastrado e visível para o Peão!');
    setModalGestor(null);
    await recarregar();
  };

  const salvarCadastroBase = async (e, tipoCad) => {
    e.preventDefault();
    if (!formCadBase.nome.trim()) return toast.warn('Preencha o nome.');
    await salvarRegistroPecuaria({
      tipo: tipoCad,
      nome: formCadBase.nome.trim(),
      detalhe: formCadBase.detalhe.trim(),
      carenciaDias: Number(formCadBase.carenciaDias) || 0,
      via: formCadBase.via,
      perfil: formCadBase.perfil,
      email: formCadBase.email.trim().toLowerCase(),
      compartilhado: true,
    });
    toast.success('💾 Cadastro salvo e disponibilizado para o Peão!');
    setFormCadBase({ nome: '', detalhe: '', carenciaDias: '28', via: 'Subcutânea', perfil: 'GESTOR', email: '' });
    setModalGestor(null);
    await recarregar();
  };

  const removerItem = (id) => {
    setIdParaExcluir(id);
  };

  const confirmarRemocaoItem = async () => {
    if (!idParaExcluir) return;
    await excluirRegistroPecuaria(idParaExcluir);
    setIdParaExcluir(null);
    toast.info('🗑️ Registro removido da tela do Gestor e do Peão.');
    await recarregar();
  };

  const confirmarZerarPasto = async () => {
    if (!pastoParaZerar) return;
    await zerarQuantidadePasto(pastoParaZerar);
    toast.success(`🔄 Quantidade do "${pastoParaZerar.nome}" zerada no Gestor e no Peão!`);
    setPastoParaZerar(null);
    await recarregar();
  };

  const confirmarLimparTodosDados = async () => {
    setLimpandoTudo(true);
    try {
      await limparTodosDadosPecuaria(registros);
      toast.success('🧹 Todos os campos e lançamentos foram limpos no Gestor e no Peão!');
      setConfirmLimparTudo(false);
      await recarregar();
    } catch {
      toast.error('Erro ao limpar dados da pecuária.');
    } finally {
      setLimpandoTudo(false);
    }
  };

  const animaisFiltrados = useMemo(() => {
    const q = buscaRastreio.trim().toLowerCase();
    if (!q) return animais;
    return animais.filter(
      (a) =>
        String(a.brinco || '').toLowerCase().includes(q) ||
        String(a.rfid || '').toLowerCase().includes(q) ||
        String(a.sisbov || '').toLowerCase().includes(q) ||
        String(a.origem || '').toLowerCase().includes(q)
    );
  }, [animais, buscaRastreio]);

  const handleGerarRelatorio = async (tipoRelatorio) => {
    if (gerandoRelatorio) return;
    setGerandoRelatorio(true);
    try {
      const u = getUser() || {};
      const responsavel = u.name || u.nome || u.username || u.email || 'Gestor';
      const filial = u.filial || u.fazenda || localStorage.getItem('usuario_filial') || 'Fazendas';
      const docInfo = await gerarRelatorioPecuariaPDF({
        tipo: tipoRelatorio,
        filial,
        responsavel,
        resumo: {
          totalCabecas,
          arrobasEstimadas,
          pesoMedioRebanho,
          rendimentoPadrao,
          uaTotal,
          uaPorHaGeral,
          gmdMedioRebanho,
          taxaMortalidade,
          enfermariaAtivos: enfermariaAtivos.length,
        },
        pastos,
        animais,
        contagens,
        transferencias,
        pesagens,
        vacinas,
        mortes,
        enfermaria,
        abates,
        campanhas,
        desempenhoPorAnimal,
        alertasSanitarios,
        logsAuditoria,
        lotesBase,
        racasDisponiveis,
        medsBase,
        usuariosBase,
      });
      setRelatorioModalDoc({
        blob: docInfo.blob,
        url: docInfo.blobUrl,
        title: docInfo.title,
        subtitle: `Filial / Fazenda: ${filial} • Emitido por: ${responsavel}`,
        filename: docInfo.filename,
      });
    } catch (err) {
      console.error('Erro ao gerar relatório da pecuária:', err);
      toast.error('Erro ao gerar relatório PDF da Pecuária.');
    } finally {
      setGerandoRelatorio(false);
    }
  };

  const BotaoRelatorioTopico = ({ tipo, label = '📄 Gerar Relatório' }) => (
    <button
      type="button"
      disabled={gerandoRelatorio}
      onClick={() => handleGerarRelatorio(tipo)}
      style={{
        padding: '8px 14px',
        borderRadius: '10px',
        border: '1px solid rgba(56, 189, 248, 0.55)',
        background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
        color: '#fff',
        fontWeight: 800,
        fontSize: '0.8rem',
        cursor: gerandoRelatorio ? 'wait' : 'pointer',
        display: 'inline-flex',
        alignItems: 'center',
        gap: '6px',
      }}
    >
      {gerandoRelatorio ? '⏳ Gerando...' : label}
    </button>
  );

  return (
    <div>
      {/* Navegação das 10 áreas do Gestor + Botão Gerar Relatório Geral (Dash) */}
      <div className="pecuaria-tabs" style={{ marginBottom: '16px', alignItems: 'center' }}>
        {[
          { id: 'resumo', label: '📊 Resumo Rebanho' },
          { id: 'pastos', label: '🗺️ Mapa Pastos (UA/ha)' },
          { id: 'rastreabilidade', label: '🏷️ Rastreabilidade / SISBOV' },
          { id: 'sanitario', label: `💉 Vacinas & Carência (${alertasSanitarios.length})` },
          { id: 'desempenho', label: '📈 Desempenho & GMD' },
          { id: 'baixas', label: '☠️ Baixas & Enfermaria' },
          { id: 'abate', label: `🚛 Controle de Abate (${abates.length})` },
          { id: 'inventario', label: '📋 Inventário (Sobra/Falta)' },
          { id: 'auditoria', label: '🕵️ Auditoria' },
          { id: 'cadastros', label: '⚙️ Cadastros Base' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            className={`pecuaria-tab ${secao === t.id ? 'active' : ''}`}
            onClick={() => setSecao(t.id)}
          >
            {t.label}
          </button>
        ))}

        {/* Na Dash exibe apenas Gerar Relatório Geral; nos demais tópicos exibe apenas Gerar Relatório do Tópico */}
        <div style={{ marginLeft: 'auto', display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {secao === 'resumo' ? (
            <BotaoRelatorioTopico tipo="geral" label="📊 Gerar Relatório Geral" />
          ) : (
            <BotaoRelatorioTopico tipo={secao} label="📄 Gerar Relatório" />
          )}
        </div>
      </div>

      {/* 1. RESUMO GERAL DO REBANHO */}
      {secao === 'resumo' && (
        <div>
          <div className="pecuaria-kpis">
            <div className="pecuaria-kpi">
              <span className="pecuaria-kpi-label">Total de Cabeças</span>
              <span className="pecuaria-kpi-val" style={{ color: '#4ade80' }}>{totalCabecas}</span>
            </div>
            <div className="pecuaria-kpi">
              <span className="pecuaria-kpi-label">@ Estimadas (Carcaça {rendimentoPadrao}%)</span>
              <span className="pecuaria-kpi-val" style={{ color: '#facc15' }}>{arrobasEstimadas.toLocaleString('pt-BR')} @</span>
            </div>
            <div
              className="pecuaria-kpi"
              onClick={() => {
                setPesoMedioInput(String(pesoMedioRebanho));
                setModalGestor('peso_medio');
              }}
              title="Clique para editar o Peso Médio do Rebanho (kg)"
              style={{
                cursor: 'pointer',
                borderColor: isPesoMedioManual ? 'rgba(245, 158, 11, 0.55)' : 'rgba(56, 189, 248, 0.45)',
              }}
            >
              <span className="pecuaria-kpi-label" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                <span>Peso Médio Rebanho</span>
                <span
                  style={{
                    fontSize: '0.64rem',
                    fontWeight: 800,
                    padding: '2px 7px',
                    borderRadius: '999px',
                    background: isPesoMedioManual ? 'rgba(245, 158, 11, 0.2)' : 'rgba(16, 185, 129, 0.2)',
                    color: isPesoMedioManual ? '#fbbf24' : '#34d399',
                    border: isPesoMedioManual ? '1px solid rgba(245, 158, 11, 0.45)' : '1px solid rgba(16, 185, 129, 0.45)',
                    textTransform: 'uppercase',
                  }}
                >
                  {isPesoMedioManual ? '✏️ Manual' : '🔄 Automático'}
                </span>
              </span>
              <span className="pecuaria-kpi-val" style={{ color: '#38bdf8' }}>{pesoMedioRebanho} kg</span>
            </div>
            <div className="pecuaria-kpi">
              <span className="pecuaria-kpi-label">Lotação Média (UA/ha)</span>
              <span className="pecuaria-kpi-val" style={{ color: '#c084fc' }}>{uaPorHaGeral} UA/ha</span>
            </div>
            <div className="pecuaria-kpi">
              <span className="pecuaria-kpi-label">GMD Médio</span>
              <span className="pecuaria-kpi-val" style={{ color: '#2dd4bf' }}>{gmdMedioRebanho !== null ? `${gmdMedioRebanho} kg/d` : '—'}</span>
            </div>
            <div className="pecuaria-kpi">
              <span className="pecuaria-kpi-label">Mortalidade / Enfermaria</span>
              <span className="pecuaria-kpi-val" style={{ color: '#f87171' }}>{taxaMortalidade}% • {enfermariaAtivos.length} enf.</span>
            </div>
          </div>

          <div className="pecuaria-cards-grid">
            <div
              className="pecuaria-card"
              onClick={() => {
                setRendimentoInput(String(rendimentoPadrao));
                setPesoAlvoInput(String(pesoAlvoAbate));
                setModalGestor('parametros_estimativa');
              }}
              title="Clique para editar os Parâmetros de Estimativa no modal"
              style={{ cursor: 'pointer', borderColor: 'rgba(250, 204, 21, 0.45)' }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                <strong style={{ color: '#facc15' }}>⚙️ Parâmetros de Estimativa</strong>
                <span style={{ fontSize: '0.7rem', color: '#facc15', fontWeight: 800 }}>✏️ Editar</span>
              </div>
              <div className="pecuaria-field-row" style={{ marginTop: '6px' }}>
                <div className="pecuaria-field" style={{ marginBottom: 0 }}>
                  <label>Rendimento Carcaça (%)</label>
                  <div style={{ padding: '10px 12px', borderRadius: '10px', border: '1px solid #334155', background: '#090d16', color: '#f8fafc', fontWeight: 800, fontSize: '0.95rem' }}>
                    {rendimentoPadrao}%
                  </div>
                </div>
                <div className="pecuaria-field" style={{ marginBottom: 0 }}>
                  <label>Peso Alvo Abate (kg)</label>
                  <div style={{ padding: '10px 12px', borderRadius: '10px', border: '1px solid #334155', background: '#090d16', color: '#f8fafc', fontWeight: 800, fontSize: '0.95rem' }}>
                    {pesoAlvoAbate} kg
                  </div>
                </div>
              </div>
              <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>
                Total de UA no rebanho: <strong>{uaTotal} UA</strong> em <strong>{areaTotalHa} ha</strong>.
              </div>
            </div>

            <div className="pecuaria-card">
              <strong style={{ color: '#38bdf8' }}>🚨 Alertas Sanitários & Carência</strong>
              {alertasSanitarios.length === 0 ? (
                <div style={{ color: '#4ade80', fontSize: '0.84rem' }}>✅ Nenhum alerta sanitário ou carência ativa.</div>
              ) : (
                alertasSanitarios.slice(0, 4).map((a) => (
                  <div
                    key={a.id}
                    onClick={() => setAlertaSanitarioDetalhe(a)}
                    title="Clique para ver todos os detalhes"
                    style={{ fontSize: '0.8rem', padding: '6px 8px', background: '#090d16', borderRadius: '8px', borderLeft: `3px solid ${a.nivel === 'vencido' ? '#ef4444' : '#f59e0b'}`, cursor: 'pointer' }}
                  >
                    <strong>{a.titulo}</strong> — {a.alvo}
                    <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>{a.detalhe}</div>
                    <div style={{ fontSize: '0.71rem', color: '#38bdf8', marginTop: '2px', fontWeight: 700 }}>
                      👤 Aplicado por: {a.registro?.usuarioNome || 'Operador'}
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="pecuaria-card">
              <strong style={{ color: '#f87171' }}>📋 Resumo de Inventário & Baixas</strong>
              <div style={{ fontSize: '0.84rem' }}>
                <div>• Contagens registradas: <strong>{contagens.length}</strong></div>
                <div>• Saldo divergência (sobra/falta): <strong style={{ color: saldoDivergenciaTotal === 0 ? '#4ade80' : '#fbbf24' }}>{saldoDivergenciaTotal > 0 ? `+${saldoDivergenciaTotal}` : saldoDivergenciaTotal} cab.</strong></div>
                <div>• Mortes registradas: <strong style={{ color: '#f87171' }}>{mortes.length}</strong></div>
                <div>• Abates / Romaneios: <strong style={{ color: '#4ade80' }}>{abates.length}</strong></div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. MAPA / OCUPAÇÃO DE PASTOS (QUANTIDADE E UA/HA) */}
      {secao === 'pastos' && (
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
            <strong style={{ color: '#4ade80' }}>🗺️ Mapa / Ocupação de Pastos ({pastos.length})</strong>
            <button
              type="button"
              className="pecuaria-btn-secondary"
              style={{ borderColor: 'rgba(239, 68, 68, 0.5)', color: '#fca5a5', padding: '7px 12px', fontSize: '0.8rem', fontWeight: 800 }}
              onClick={() => setConfirmLimparTudo(true)}
            >
              🧹 Limpar Todos os Campos (Gestor e Peão)
            </button>
          </div>
          <div className="pecuaria-cards-grid">
          {pastos.map((p) => {
            const qtd = Math.max(0, Number(p.quantidadeAtual) || 0);
            const cap = Math.max(1, Number(p.capacidade) || 100);
            const area = Number(p.areaHa) || 0;
            const uaPasto = Number(((qtd * pesoMedioRebanho) / 450).toFixed(1));
            const uaHa = area > 0 ? Number((uaPasto / area).toFixed(2)) : 0;
            const pct = Math.min(100, Math.round((qtd / cap) * 100));
            const corBarra = pct >= 95 ? '#ef4444' : pct >= 75 ? '#f59e0b' : '#22c55e';
            return (
              <div key={p.id} className="pecuaria-card" style={{ borderTop: `3px solid ${corBarra}` }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                  <div style={{ minWidth: 0 }}>
                    <strong style={{ color: '#4ade80', fontSize: '0.98rem' }}>{p.nome}</strong>
                    <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>{p.lote || 'Lote Geral'} • {area > 0 ? `${area} ha` : 'Área não informada'}</div>
                  </div>
                  <span style={{ fontSize: '1.25rem', fontWeight: 900, wordBreak: 'break-word', textAlign: 'right' }}>
                    {qtd.toLocaleString('pt-BR')} <small style={{ fontSize: '0.7rem', color: '#94a3b8' }}>cab.</small>
                  </span>
                </div>
                <div style={{ background: '#090d16', borderRadius: '999px', height: '8px', overflow: 'hidden' }}>
                  <div style={{ width: `${pct}%`, height: '100%', background: corBarra }} />
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', color: '#cbd5e1', gap: '6px', flexWrap: 'wrap' }}>
                  <span>Ocupação: <strong>{pct}%</strong> ({qtd.toLocaleString('pt-BR')}/{cap})</span>
                  <span>Lotação: <strong style={{ color: '#facc15' }}>{uaHa} UA/ha</strong></span>
                </div>
                <div style={{ fontSize: '0.73rem', color: '#94a3b8' }}>
                  UA no Pasto: <strong>{uaPasto} UA</strong> • @ estimadas: <strong>{Number(((qtd * pesoMedioRebanho * (rendimentoPadrao / 100)) / 15).toFixed(1))} @</strong>
                </div>
                <div style={{ display: 'flex', gap: '8px', marginTop: '6px', paddingTop: '8px', borderTop: '1px solid rgba(148, 163, 184, 0.14)' }}>
                  <button
                    type="button"
                    className="pecuaria-btn-secondary"
                    style={{ flex: 1, padding: '6px 10px', fontSize: '0.76rem', color: '#fcd34d', borderColor: 'rgba(245, 158, 11, 0.4)' }}
                    onClick={() => setPastoParaZerar(p)}
                  >
                    🔄 Zerar Qtd
                  </button>
                  <button
                    type="button"
                    className="pecuaria-btn-secondary"
                    style={{ flex: 1, padding: '6px 10px', fontSize: '0.76rem', color: '#fca5a5', borderColor: 'rgba(239, 68, 68, 0.45)' }}
                    onClick={() => removerItem(p.id)}
                  >
                    🗑️ Excluir
                  </button>
                </div>
              </div>
            );
          })}
          </div>
        </div>
      )}

      {/* 3. RASTREABILIDADE COMPLETA (SISBOV & ORIGEM) */}
      {secao === 'rastreabilidade' && (
        <div>
          <div style={{ display: 'flex', gap: '8px', marginBottom: '12px', flexWrap: 'wrap' }}>
            <input
              className="pecuaria-search-input"
              placeholder="🔎 Filtrar por Brinco, RFID, Código SISBOV ou Origem..."
              value={buscaRastreio}
              onChange={(e) => setBuscaRastreio(e.target.value)}
            />
            <button type="button" className="pecuaria-btn-primary" onClick={() => abrirEdicaoAnimal(null)}>
              ➕ Cadastrar Animal / SISBOV
            </button>
          </div>

          <div className="pecuaria-list">
            {animaisFiltrados.length === 0 ? (
              <div className="pecuaria-card" style={{ textAlign: 'center', color: '#94a3b8' }}>
                Nenhum animal cadastrado na rastreabilidade ainda. Clique em "Cadastrar Animal / SISBOV" ou faça uma pesagem no curral.
              </div>
            ) : (
              animaisFiltrados.map((a) => {
                const qtdPes = pesagens.filter((p) => String(p.brinco).toLowerCase() === String(a.brinco).toLowerCase()).length;
                const qtdVac = vacinas.filter((v) => String(v.brinco).toLowerCase() === String(a.brinco).toLowerCase()).length;
                return (
                  <div key={a.id} className="pecuaria-row-card" style={{ borderLeftColor: a.status === 'Óbito' ? '#ef4444' : a.status === 'Em Enfermaria' ? '#f59e0b' : '#22c55e' }}>
                    <div>
                      <strong style={{ color: '#4ade80', fontSize: '0.98rem' }}>🏷️ Brinco {a.brinco}</strong>
                      {a.sisbov && <span className="pecuaria-badge" style={{ marginLeft: '8px', background: 'rgba(56,189,248,0.18)', color: '#38bdf8' }}>SISBOV: {a.sisbov}</span>}
                      {a.rfid && <span style={{ marginLeft: '8px', fontSize: '0.76rem', color: '#94a3b8' }}>RFID: {a.rfid}</span>}
                      <div style={{ fontSize: '0.82rem', marginTop: '4px', color: '#e2e8f0' }}>
                        Origem: <strong>{a.origem || 'Fazenda'}</strong>{a.gta ? ` (GTA: ${a.gta})` : ''} • Raça: <strong>{a.raca || 'Nelore'}</strong> • Sexo: {a.sexo || '—'}
                      </div>
                      <div style={{ fontSize: '0.78rem', color: '#94a3b8', marginTop: '2px' }}>
                        Pasto: <strong>{a.pastoNome || '—'}</strong> • Peso: <strong>{a.ultimoPesoKg ? `${a.ultimoPesoKg} kg` : '—'}</strong> • Pesagens: {qtdPes} • Vacinas: {qtdVac} • Status: <strong>{a.status || 'Ativo'}</strong>
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <button type="button" className="pecuaria-btn-secondary" style={{ padding: '6px 10px', fontSize: '0.76rem' }} onClick={() => abrirEdicaoAnimal(a)}>
                        ✏️ Editar SISBOV
                      </button>
                      <button type="button" className="pecuaria-btn-secondary" style={{ padding: '6px 9px', fontSize: '0.76rem' }} onClick={() => removerItem(a.id)}>🗑️</button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* 4. CONTROLE DE VACINAS E CARÊNCIA SANITÁRIA */}
      {secao === 'sanitario' && (
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
            <strong style={{ color: '#2dd4bf' }}>💉 Alertas de Carência Sanitária e Campanhas</strong>
            <button type="button" className="pecuaria-btn-primary" onClick={() => abrirEdicaoCampanha(null)}>
              ➕ Nova Campanha Sanitária
            </button>
          </div>

          <div className="pecuaria-cards-grid" style={{ marginBottom: '14px' }}>
            <div className="pecuaria-card">
              <strong style={{ color: '#fbbf24' }}>🚨 Alertas Ativos ({alertasSanitarios.length})</strong>
              {alertasSanitarios.length === 0 ? (
                <div style={{ fontSize: '0.82rem', color: '#4ade80' }}>✅ Sem bloqueios de carência ou reforços pendentes.</div>
              ) : (
                alertasSanitarios.map((a) => (
                  <div
                    key={a.id}
                    onClick={() => setAlertaSanitarioDetalhe(a)}
                    title="Clique para ver todos os detalhes da aplicação e carência"
                    style={{ padding: '10px', background: '#090d16', borderRadius: '8px', borderLeft: `3px solid ${a.nivel === 'vencido' ? '#ef4444' : '#f59e0b'}`, cursor: 'pointer', transition: 'transform 0.15s ease' }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                      <div style={{ fontWeight: 700, fontSize: '0.84rem' }}>{a.titulo}</div>
                      <span style={{ fontSize: '0.7rem', color: '#38bdf8', fontWeight: 800 }}>👁️ Ver detalhes</span>
                    </div>
                    <div style={{ fontSize: '0.76rem', color: '#cbd5e1', marginTop: '2px' }}>{a.alvo}</div>
                    <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>{a.detalhe}</div>
                    <div style={{ fontSize: '0.73rem', color: '#38bdf8', marginTop: '4px', fontWeight: 700 }}>
                      👤 Peão / Aplicador: {a.registro?.usuarioNome || 'Operador'}
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="pecuaria-card">
              <strong style={{ color: '#38bdf8' }}>📅 Campanhas Programadas ({campanhas.length})</strong>
              {campanhas.length === 0 ? (
                <div style={{ fontSize: '0.82rem', color: '#94a3b8' }}>Nenhuma campanha programada.</div>
              ) : (
                campanhas.map((c) => (
                  <div key={c.id} style={{ padding: '8px', background: '#090d16', borderRadius: '8px', display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                    <div>
                      <strong style={{ fontSize: '0.82rem', color: '#2dd4bf' }}>{c.nome}</strong>
                      <div style={{ fontSize: '0.74rem', color: '#cbd5e1' }}>{c.medicamento} • {c.pastoNome} • Carência: {c.carenciaDias}d</div>
                      <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>Data: {c.dataPrevista}</div>
                    </div>
                    <div style={{ display: 'flex', gap: '6px', alignItems: 'flex-start', flexShrink: 0 }}>
                      <button
                        type="button"
                        className="pecuaria-btn-secondary"
                        style={{ padding: '4px 9px', fontSize: '0.74rem', borderColor: 'rgba(56,189,248,0.5)', color: '#7dd3fc' }}
                        onClick={() => abrirEdicaoCampanha(c)}
                      >
                        ✏️ Editar
                      </button>
                      <button type="button" className="pecuaria-btn-secondary" style={{ padding: '4px 8px', height: 'fit-content' }} onClick={() => removerItem(c.id)}>🗑️</button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Histórico Completo de Vacinações / Aplicações Realizadas */}
          <div className="pecuaria-card">
            <strong style={{ color: '#2dd4bf', marginBottom: '8px', display: 'block' }}>
              💉 Histórico de Vacinações &amp; Medicamentos Aplicados ({vacinas.length})
            </strong>
            {vacinas.length === 0 ? (
              <div style={{ fontSize: '0.82rem', color: '#94a3b8' }}>Nenhuma vacinação registrada ainda.</div>
            ) : (
              <div className="pecuaria-list">
                {vacinas.map((v) => {
                  const carenciaDias = Number(v.carenciaDias) || 28;
                  const dtAplic = new Date(v.createdAt || Date.now());
                  const dtLib = new Date(dtAplic.getTime() + carenciaDias * 86400000);
                  return (
                    <div
                      key={v.id}
                      className="pecuaria-row-card"
                      style={{ borderLeftColor: '#14b8a6', cursor: 'pointer' }}
                      onClick={() =>
                        setAlertaSanitarioDetalhe({
                          id: `vac_${v.id}`,
                          nivel: 'carencia',
                          titulo: `💉 Aplicação: ${v.medicamento}`,
                          alvo: v.modo === 'individual' ? `Brinco ${v.brinco}` : `${v.pastoNome} (${v.quantidadeCabecas} cab.)`,
                          detalhe: `Liberação para abate em ${dtLib.toLocaleDateString('pt-BR')} (${carenciaDias}d de carência)`,
                          carenciaDias,
                          dataLiberacao: dtLib.toLocaleDateString('pt-BR'),
                          registro: v,
                        })
                      }
                      title="Clique para ver todos os detalhes da vacinação"
                    >
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                          <strong style={{ color: '#2dd4bf' }}>💉 {v.medicamento}</strong>
                          <span style={{ fontSize: '0.7rem', color: '#38bdf8', fontWeight: 800 }}>👁️ Ver detalhes</span>
                        </div>
                        <div style={{ fontSize: '0.82rem', marginTop: '3px', color: '#e2e8f0' }}>
                          {v.modo === 'individual' ? `Individual • Brinco: ${v.brinco}` : `Em Lote • ${v.pastoNome} (${v.quantidadeCabecas} cab.)`}
                          {v.doseMl ? ` • Dose: ${v.doseMl}` : ''} • Via: {v.via || '—'}
                        </div>
                        <div style={{ fontSize: '0.75rem', color: '#38bdf8', marginTop: '4px', fontWeight: 700 }}>
                          👤 Peão / Aplicador: {v.usuarioNome || 'Operador'} • 🕒 {dtAplic.toLocaleString('pt-BR')}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="pecuaria-btn-secondary"
                        style={{ padding: '5px 9px', fontSize: '0.75rem' }}
                        onClick={(e) => {
                          e.stopPropagation();
                          removerItem(v.id);
                        }}
                      >
                        🗑️
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 5. DESEMPENHO E PESAGEM (GMD & PROJEÇÃO DE ABATE) */}
      {secao === 'desempenho' && (() => {
        const statusAlvo = avaliarCorPesoVsMedia(pesoAlvoAbate);
        return (
        <div>
          <div className="pecuaria-card" style={{ marginBottom: '12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
              <div>
                <strong style={{ color: '#c084fc' }}>📈 Evolução de Peso, GMD e Projeção de Abate</strong>
                <div style={{ fontSize: '0.78rem', color: '#94a3b8', marginTop: '3px' }}>
                  Média Rebanho: <strong style={{ color: '#38bdf8' }}>{pesoMedioRebanho} kg</strong> • Peso Alvo:{' '}
                  <strong style={{ color: statusAlvo.cor }}>{pesoAlvoAbate} kg</strong> ({Number(((pesoAlvoAbate * (rendimentoPadrao / 100)) / 15).toFixed(1))} @) • GMD Médio Real:{' '}
                  <strong>{gmdMedioRebanho !== null ? `${gmdMedioRebanho} kg/dia` : 'Aguardando 2ª pesagem'}</strong>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
                {/* Campo clicável: Valor Médio (kg) -> abre modal para o Gestor definir livremente */}
                <button
                  type="button"
                  onClick={() => {
                    setPesoMedioInput(String(pesoMedioRebanho));
                    setModalGestor('peso_medio');
                  }}
                  title="Clique para definir livremente o Valor Médio do Rebanho (kg)"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '8px 12px',
                    borderRadius: '10px',
                    border: '1.5px solid rgba(56, 189, 248, 0.55)',
                    background: 'rgba(14, 165, 233, 0.16)',
                    color: '#38bdf8',
                    fontWeight: 800,
                    fontSize: '0.82rem',
                    cursor: 'pointer',
                  }}
                >
                  <span>⚖️ Média (kg):</span>
                  <span style={{ fontSize: '0.96rem', color: '#38bdf8' }}>{pesoMedioRebanho} kg</span>
                  <span style={{ fontSize: '0.68rem', opacity: 0.9 }}>{isPesoMedioManual ? '✏️ Manual' : '🔄 Auto'}</span>
                </button>

                {/* Campo clicável: Alvo (kg) -> abre modal */}
                <button
                  type="button"
                  onClick={() => {
                    setPesoAlvoInput(String(pesoAlvoAbate));
                    setModalGestor('peso_alvo');
                  }}
                  title="Clique para editar o Peso Alvo (kg) no modal"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '8px 12px',
                    borderRadius: '10px',
                    border: `1.5px solid ${statusAlvo.border}`,
                    background: statusAlvo.bg,
                    color: statusAlvo.cor,
                    fontWeight: 800,
                    fontSize: '0.82rem',
                    cursor: 'pointer',
                  }}
                >
                  <span>🎯 Alvo (kg):</span>
                  <span style={{ fontSize: '0.96rem', color: statusAlvo.cor }}>{pesoAlvoAbate} kg</span>
                  <span style={{ fontSize: '0.7rem', opacity: 0.9 }}>✏️</span>
                </button>

                {/* Campo clicável: Margem de Ganho e Perda de Peso -> abre modal */}
                <button
                  type="button"
                  onClick={() => {
                    setPesoMedioInput(String(pesoMedioRebanho));
                    setMargemGanhoInput(String(margemGanhoKg));
                    setMargemPerdaInput(String(margemPerdaKg));
                    setModalGestor('margem_peso');
                  }}
                  title="Clique para definir a Margem de Ganho e Perda de Peso (kg)"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '8px 12px',
                    borderRadius: '10px',
                    border: '1.5px solid rgba(56, 189, 248, 0.5)',
                    background: 'rgba(14, 165, 233, 0.14)',
                    color: '#e2e8f0',
                    fontWeight: 800,
                    fontSize: '0.8rem',
                    cursor: 'pointer',
                  }}
                >
                  <span>📊 Margem:</span>
                  <span style={{ color: '#4ade80' }}>+{margemGanhoKg} kg</span>
                  <span style={{ color: '#64748b' }}>/</span>
                  <span style={{ color: '#fbbf24' }}>-{margemPerdaKg} kg</span>
                  <span style={{ fontSize: '0.7rem', color: '#38bdf8' }}>✏️</span>
                </button>
              </div>
            </div>

            {/* Legenda de cores (Vermelho = 40% ou mais abaixo da média) */}
            <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', fontSize: '0.72rem', color: '#94a3b8', marginTop: '6px' }}>
              <span><strong style={{ color: '#4ade80' }}>🟢 Verde:</strong> ≥ {pesoMedioRebanho} kg (superior ou igual à média)</span>
              <span><strong style={{ color: '#fbbf24' }}>🟡 Amarelo:</strong> entre {Number((pesoMedioRebanho * 0.6).toFixed(1))} kg e {pesoMedioRebanho} kg (abaixo da média)</span>
              <span><strong style={{ color: '#f87171' }}>🔴 Vermelho:</strong> ≤ {Number((pesoMedioRebanho * 0.6).toFixed(1))} kg (40% ou mais abaixo da média)</span>
            </div>
          </div>

          <div className="pecuaria-list">
            {desempenhoPorAnimal.length === 0 ? (
              <div className="pecuaria-card" style={{ textAlign: 'center', color: '#94a3b8' }}>Registre pesagens no modo Peão para visualizar GMD e projeção de abate.</div>
            ) : (
              desempenhoPorAnimal.map((d) => {
                const stCor = avaliarCorPesoVsMedia(d.pesoAtual);
                return (
                <div key={d.brinco} className="pecuaria-row-card" style={{ borderLeftColor: stCor.border }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <strong style={{ color: '#c084fc' }}>🏷️ Brinco {d.brinco}</strong>
                      <span className="pecuaria-badge" style={{ background: stCor.bg, color: stCor.cor, border: `1px solid ${stCor.border}` }}>
                        {stCor.label}
                      </span>
                      <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>{d.pastoNome} • {d.categoria}</span>
                    </div>
                    <div style={{ fontSize: '0.84rem', marginTop: '4px' }}>
                      Peso Atual: <strong style={{ color: stCor.cor }}>{d.pesoAtual} kg ({d.arrobasAtuais} @)</strong> • Pesagens: {d.qtdPesagens} • GMD:{' '}
                      <strong style={{ color: '#38bdf8' }}>{d.gmdReal !== null ? `${d.gmdReal} kg/dia` : 'Est. 0.85 kg/d'}</strong>
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <span className="pecuaria-badge" style={{ background: d.diasParaAbate === 0 ? 'rgba(34,197,94,0.2)' : 'rgba(56,189,248,0.18)', color: d.diasParaAbate === 0 ? '#4ade80' : '#38bdf8' }}>
                      {d.diasParaAbate === 0 ? '✅ Pronto p/ Abate' : `📅 Abate est.: ${d.dataProjecao} (${d.diasParaAbate}d)`}
                    </span>
                  </div>
                </div>
                );
              })
            )}
          </div>
        </div>
        );
      })()}

      {/* 6. RELATÓRIO DE BAIXAS (MORTES) E ENFERMARIA */}
      {secao === 'baixas' && (
        <div className="pecuaria-cards-grid">
          <div
            className="pecuaria-card"
            onClick={() => {
              setFiltroMotivoMorteModal('todos');
              setModalGestor('mortes_lista');
            }}
            title="Clique para abrir o modal com todas as mortes e detalhes completos"
            style={{ cursor: 'pointer', borderColor: 'rgba(239, 68, 68, 0.45)' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
              <strong style={{ color: '#f87171' }}>☠️ Mortes por Motivo ({mortes.length} total • {taxaMortalidade}%)</strong>
              <span style={{ fontSize: '0.7rem', color: '#fca5a5', fontWeight: 800 }}>🔎 Ver Todos</span>
            </div>
            {mortesPorMotivo.length === 0 ? (
              <div style={{ color: '#4ade80', fontSize: '0.84rem' }}>✅ Nenhuma morte registrada.</div>
            ) : (
              mortesPorMotivo.map(([motivo, qtd]) => (
                <div
                  key={motivo}
                  onClick={(e) => {
                    e.stopPropagation();
                    setFiltroMotivoMorteModal(motivo);
                    setModalGestor('mortes_lista');
                  }}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    padding: '6px 8px',
                    background: '#090d16',
                    borderRadius: '8px',
                    fontSize: '0.84rem',
                    cursor: 'pointer',
                  }}
                >
                  <span>{motivo}</span>
                  <strong style={{ color: '#f87171' }}>{qtd} cab.</strong>
                </div>
              ))
            )}
            {mortes.slice(0, 6).map((m) => (
              <div key={m.id} style={{ fontSize: '0.76rem', color: '#cbd5e1', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', borderTop: '1px solid #1e293b', paddingTop: '6px' }}>
                <span>Brinco <strong>{m.brinco}</strong> • {m.pastoNome} • {m.motivo}</span>
                <button
                  type="button"
                  className="pecuaria-btn-secondary"
                  style={{ padding: '4px 9px', fontSize: '0.72rem', borderColor: 'rgba(56,189,248,0.5)', color: '#7dd3fc' }}
                  onClick={(e) => {
                    e.stopPropagation();
                    setMorteSelecionadaDetalhe(m);
                  }}
                >
                  👁️ Ver
                </button>
              </div>
            ))}
          </div>

          <div className="pecuaria-card">
            <strong style={{ color: '#fbbf24' }}>🩹 Enfermaria / Machucados ({enfermariaAtivos.length} em tratamento • {enfermaria.length} total)</strong>
            {enfermaria.length === 0 ? (
              <div style={{ color: '#4ade80', fontSize: '0.84rem' }}>✅ Nenhum animal machucado registrado.</div>
            ) : (
              enfermaria.map((e) => (
                <div key={e.id} style={{ padding: '8px', background: '#090d16', borderRadius: '8px', borderLeft: `3px solid ${e.status === 'Alta' ? '#22c55e' : '#f59e0b'}` }}>
                  <div style={{ fontWeight: 700, fontSize: '0.82rem' }}>Brinco {e.brinco} — {e.lesao} ({e.status})</div>
                  <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>Tratamento: {e.tratamento || '—'} • {e.pastoOrigemNome}</div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* 7. CONTROLE DE ABATE (ROMANEIO & RENDIMENTO DE CARCAÇA) */}
      {secao === 'abate' && (
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
            <strong style={{ color: '#facc15' }}>🚛 Lotes de Embarque, Romaneio e Rendimento de Carcaça</strong>
            <button
              type="button"
              className="pecuaria-btn-primary"
              onClick={() => abrirEdicaoAbate(null)}
            >
              ➕ Registrar Embarque / Abate
            </button>
          </div>
          <div className="pecuaria-list">
            {abates.length === 0 ? (
              <div className="pecuaria-card" style={{ textAlign: 'center', color: '#94a3b8' }}>Nenhum romaneio de abate registrado ainda.</div>
            ) : (
              abates.map((ab) => (
                <div key={ab.id} className="pecuaria-row-card" style={{ borderLeftColor: '#facc15' }}>
                  <div>
                    <strong style={{ color: '#facc15' }}>🚛 Romaneio {ab.romaneio} — {ab.frigorifico}</strong>
                    <div style={{ fontSize: '0.84rem', marginTop: '3px' }}>
                      {ab.quantidadeCabecas} cab. ({ab.pastoNome}) • Peso Vivo: <strong>{ab.pesoVivoTotalKg} kg</strong> • Carcaça: <strong>{ab.pesoCarcacaKg} kg</strong>
                    </div>
                    <div style={{ fontSize: '0.82rem', color: '#4ade80', fontWeight: 700, marginTop: '2px' }}>
                      Rendimento: {ab.rendimentoPct}% • Total: {ab.arrobasTotais} @ • Faturamento: R$ {Number(ab.valorTotal || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </div>
                    <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '3px' }}>
                      Embarque: {ab.dataEmbarque} • 👤 {ab.usuarioNome}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                    <button
                      type="button"
                      className="pecuaria-btn-secondary"
                      style={{ padding: '6px 10px', fontSize: '0.76rem', borderColor: 'rgba(56,189,248,0.5)', color: '#7dd3fc' }}
                      onClick={() => abrirEdicaoAbate(ab)}
                    >
                      ✏️ Editar
                    </button>
                    <button type="button" className="pecuaria-btn-secondary" style={{ padding: '5px 9px' }} onClick={() => removerItem(ab.id)}>🗑️</button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* 8. CONFERÊNCIA DE INVENTÁRIO (SOBRA / FALTA) */}
      {secao === 'inventario' && (
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
            <strong style={{ color: '#38bdf8' }}>📋 Conferência de Inventário — Saldo de Divergências: {saldoDivergenciaTotal > 0 ? `+${saldoDivergenciaTotal}` : saldoDivergenciaTotal} cab.</strong>
            <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.82rem', cursor: 'pointer' }}>
              <input type="checkbox" checked={soDivergencias} onChange={(e) => setSoDivergencias(e.target.checked)} />
              Mostrar somente sobras/faltas
            </label>
          </div>
          <div className="pecuaria-list">
            {contagensFiltradas.length === 0 ? (
              <div className="pecuaria-card" style={{ textAlign: 'center', color: '#94a3b8' }}>Nenhuma contagem encontrada neste filtro.</div>
            ) : (
              contagensFiltradas.map((c) => (
                <div key={c.id} className="pecuaria-row-card" style={{ borderLeftColor: Number(c.diferenca) === 0 ? '#22c55e' : Number(c.diferenca) > 0 ? '#38bdf8' : '#ef4444' }}>
                  <div>
                    <strong style={{ color: '#f8fafc' }}>{c.pastoNome}</strong>
                    <div style={{ fontSize: '0.84rem', marginTop: '3px' }}>
                      Esperado: {c.quantidadeAnterior} • Contado: <strong>{c.quantidadeContada}</strong> •{' '}
                      <strong style={{ color: Number(c.diferenca) === 0 ? '#4ade80' : Number(c.diferenca) > 0 ? '#38bdf8' : '#f87171' }}>
                        {Number(c.diferenca) === 0 ? '✅ Conferido OK' : Number(c.diferenca) > 0 ? `🔵 Sobra (+${c.diferenca})` : `🔴 Falta (${c.diferenca})`}
                      </strong>
                    </div>
                    <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '3px' }}>
                      👤 {c.usuarioNome} • 🕒 {new Date(c.createdAt).toLocaleString('pt-BR')}
                    </div>
                  </div>
                  <div>
                    {c.auditado ? (
                      <span className="pecuaria-badge" style={{ background: 'rgba(34,197,94,0.2)', color: '#4ade80' }}>✅ Auditado</span>
                    ) : (
                      <button type="button" className="pecuaria-btn-primary" style={{ padding: '6px 10px', fontSize: '0.76rem' }} onClick={() => auditarContagem(c)}>
                        ✔ Validar Auditoria
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* 9. HISTÓRICO DE MOVIMENTAÇÕES / AUDITORIA */}
      {secao === 'auditoria' && (
        <div>
          <div style={{ display: 'flex', gap: '8px', marginBottom: '12px', flexWrap: 'wrap' }}>
            <select
              value={filtroAuditoriaTipo}
              onChange={(e) => setFiltroAuditoriaTipo(e.target.value)}
              style={{ padding: '8px 12px', borderRadius: '10px', border: '1px solid #334155', background: '#090d16', color: '#fff' }}
            >
              <option value="todos">Todos os Tipos</option>
              <option value="entrada">Entrada / Chegada</option>
              <option value="contagem">Contagem</option>
              <option value="transferencia">Transferência</option>
              <option value="pesagem">Pesagem</option>
              <option value="vacina">Vacina / Medicamento</option>
              <option value="enfermaria">Enfermaria</option>
              <option value="morte">Morte / Baixa</option>
              <option value="abate">Abate / Romaneio</option>
            </select>
            <input
              className="pecuaria-search-input"
              placeholder="Filtrar por nome do usuário..."
              value={filtroAuditoriaUser}
              onChange={(e) => setFiltroAuditoriaUser(e.target.value)}
            />
          </div>
          <div className="pecuaria-list">
            {logsAuditoria.slice(0, 80).map((log) => (
              <div key={log.id} className="pecuaria-row-card" style={{ borderLeftColor: '#64748b' }}>
                <div>
                  <strong style={{ color: '#38bdf8', textTransform: 'uppercase', fontSize: '0.78rem' }}>{log.tipo}</strong>
                  <div style={{ fontSize: '0.84rem', marginTop: '2px' }}>
                    {log.nome || log.pastoNome || log.origemNome || log.romaneio || (log.brinco ? `Brinco ${log.brinco}` : 'Registro')}
                    {log.medicamento ? ` • ${log.medicamento}` : ''}
                    {log.pesoKg ? ` • ${log.pesoKg} kg` : ''}
                    {log.motivo ? ` • ${log.motivo}` : ''}
                  </div>
                  <div style={{ fontSize: '0.72rem', color: '#94a3b8', marginTop: '3px' }}>
                    👤 {log.usuarioNome || 'Operador'} ({log.filial || 'Fazendas'}) • 🕒 {new Date(log.updatedAt || log.createdAt).toLocaleString('pt-BR')}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 10. CADASTROS BASE */}
      {secao === 'cadastros' && (
        <div>
          <div className="pecuaria-tabs">
            {[
              { id: 'pastos', label: `🌿 Pastos (${pastos.length})` },
              { id: 'lotes', label: `📦 Lotes (${lotesBase.length})` },
              { id: 'racas', label: `🐮 Raças (${racasDisponiveis.length})` },
              { id: 'medicamentos', label: `💉 Vacinas / Meds (${medsBase.length})` },
              { id: 'usuarios', label: `👥 Usuários Pecuária (${usuariosBase.length})` },
            ].map((s) => (
              <button key={s.id} type="button" className={`pecuaria-tab ${subCadastro === s.id ? 'active' : ''}`} onClick={() => setSubCadastro(s.id)}>
                {s.label}
              </button>
            ))}
          </div>

          {subCadastro === 'pastos' && (
            <div>
              <button type="button" className="pecuaria-btn-primary" style={{ marginBottom: '10px' }} onClick={() => abrirPastoGestor(null)}>
                ➕ Novo Pasto
              </button>
              <div className="pecuaria-cards-grid">
                {pastos.map((p) => (
                  <div key={p.id} className="pecuaria-card">
                    <strong style={{ color: '#4ade80' }}>{p.nome}</strong>
                    <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>
                      Lote: {p.lote} • Área: {p.areaHa || 0} ha • Cap: {p.capacidade || 100} cab. • Atual: {p.quantidadeAtual || 0} cab.
                    </div>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <button type="button" className="pecuaria-btn-secondary" style={{ padding: '4px 10px', fontSize: '0.74rem' }} onClick={() => abrirPastoGestor(p)}>
                        ✏️ Editar
                      </button>
                      <button type="button" className="pecuaria-btn-secondary" style={{ padding: '4px 10px', fontSize: '0.74rem' }} onClick={() => removerItem(p.id)}>
                        🗑️ Excluir
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {subCadastro === 'lotes' && (
            <div>
              <button type="button" className="pecuaria-btn-primary" style={{ marginBottom: '10px' }} onClick={() => setModalGestor('lote')}>➕ Novo Lote</button>
              <div className="pecuaria-cards-grid">
                {lotesBase.map((l) => (
                  <div key={l.id} className="pecuaria-card">
                    <strong style={{ color: '#38bdf8' }}>{l.nome}</strong>
                    <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>{l.detalhe || 'Manejo Geral'}</div>
                    <button type="button" className="pecuaria-btn-secondary" style={{ width: 'fit-content', padding: '4px 10px' }} onClick={() => removerItem(l.id)}>🗑️</button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {subCadastro === 'racas' && (
            <div>
              <button type="button" className="pecuaria-btn-primary" style={{ marginBottom: '10px' }} onClick={() => setModalGestor('raca')}>➕ Nova Raça</button>
              <div className="pecuaria-cards-grid">
                {racasDisponiveis.map((nome) => {
                  const custom = racasBase.find((r) => r.nome === nome);
                  return (
                    <div key={nome} className="pecuaria-card">
                      <strong>🐮 {nome}</strong>
                      {custom && <button type="button" className="pecuaria-btn-secondary" style={{ width: 'fit-content', padding: '4px 10px' }} onClick={() => removerItem(custom.id)}>🗑️</button>}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {subCadastro === 'medicamentos' && (
            <div>
              <button type="button" className="pecuaria-btn-primary" style={{ marginBottom: '10px' }} onClick={() => setModalGestor('med')}>➕ Nova Vacina / Medicamento</button>
              <div className="pecuaria-cards-grid">
                {medsBase.map((m) => (
                  <div key={m.id} className="pecuaria-card">
                    <strong style={{ color: '#2dd4bf' }}>💉 {m.nome}</strong>
                    <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Carência: {m.carenciaDias || 0} dias • Via: {m.via}</div>
                    <button type="button" className="pecuaria-btn-secondary" style={{ width: 'fit-content', padding: '4px 10px' }} onClick={() => removerItem(m.id)}>🗑️</button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {subCadastro === 'usuarios' && (
            <div>
              <button type="button" className="pecuaria-btn-primary" style={{ marginBottom: '10px' }} onClick={() => setModalGestor('usuario')}>➕ Definir Perfil (Gestor / Peão)</button>
              <div className="pecuaria-cards-grid">
                {usuariosBase.map((u) => (
                  <div key={u.id} className="pecuaria-card">
                    <strong>👤 {u.nome}</strong>
                    <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>{u.email} • Perfil: <strong style={{ color: u.perfil === 'GESTOR' ? '#facc15' : '#4ade80' }}>{u.perfil}</strong></div>
                    <button type="button" className="pecuaria-btn-secondary" style={{ width: 'fit-content', padding: '4px 10px' }} onClick={() => removerItem(u.id)}>🗑️</button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Modal Próprio do Sistema para Confirmação de Exclusão */}
      {idParaExcluir && (
        <div
          className="pecuaria-modal-backdrop"
          style={{ zIndex: 99998 }}
          onClick={() => setIdParaExcluir(null)}
        >
          <div
            className="pecuaria-modal"
            style={{ maxWidth: '420px', borderColor: 'rgba(239, 68, 68, 0.5)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="pecuaria-modal-header">
              <h2 style={{ color: '#f87171' }}>🗑️ Confirmar Exclusão</h2>
              <button type="button" className="pecuaria-btn-secondary" onClick={() => setIdParaExcluir(null)}>✕</button>
            </div>
            <p style={{ margin: '0 0 12px', fontSize: '0.9rem', color: '#e2e8f0', lineHeight: 1.45 }}>
              Deseja realmente excluir este registro da Pecuária?
            </p>
            <div style={{ fontSize: '0.78rem', color: '#94a3b8', background: '#090d16', border: '1px solid #1e293b', borderRadius: '10px', padding: '10px 12px', marginBottom: '6px' }}>
              Esta ação removerá o registro permanentemente do painel.
            </div>
            <div className="pecuaria-modal-footer">
              <button type="button" className="pecuaria-btn-secondary" onClick={() => setIdParaExcluir(null)}>
                Cancelar
              </button>
              <button
                type="button"
                className="pecuaria-btn-primary"
                style={{ background: 'linear-gradient(135deg, #dc2626 0%, #991b1b 100%)' }}
                onClick={confirmarRemocaoItem}
              >
                🗑️ Confirmar Exclusão
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAIS DO GESTOR ================= */}
      {/* Modal Lista Completa de Mortes por Motivo */}
      {modalGestor === 'mortes_lista' && (
        <div className="pecuaria-modal-backdrop" onClick={() => setModalGestor(null)}>
          <div
            className="pecuaria-modal"
            style={{ maxWidth: '720px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="pecuaria-modal-header">
              <h2 style={{ color: '#f87171' }}>☠️ Mortes / Baixas Registradas ({mortes.length})</h2>
              <button type="button" className="pecuaria-btn-secondary" onClick={() => setModalGestor(null)}>✕</button>
            </div>

            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '12px' }}>
              <button
                type="button"
                className={filtroMotivoMorteModal === 'todos' ? 'pecuaria-btn-primary' : 'pecuaria-btn-secondary'}
                style={{ padding: '6px 10px', fontSize: '0.75rem' }}
                onClick={() => setFiltroMotivoMorteModal('todos')}
              >
                Todos ({mortes.length})
              </button>
              {mortesPorMotivo.map(([motivo, qtd]) => (
                <button
                  key={motivo}
                  type="button"
                  className={filtroMotivoMorteModal === motivo ? 'pecuaria-btn-primary' : 'pecuaria-btn-secondary'}
                  style={{ padding: '6px 10px', fontSize: '0.75rem' }}
                  onClick={() => setFiltroMotivoMorteModal(motivo)}
                >
                  {motivo} ({qtd})
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '58vh', overflowY: 'auto' }}>
              {mortes
                .filter((m) => filtroMotivoMorteModal === 'todos' || (m.motivo || 'Não informado') === filtroMotivoMorteModal)
                .map((m) => {
                  const dt = m.createdAt ? new Date(m.createdAt) : null;
                  return (
                    <div
                      key={m.id}
                      style={{
                        background: '#090d16',
                        border: '1px solid #1e293b',
                        borderLeft: '4px solid #ef4444',
                        borderRadius: '10px',
                        padding: '10px 12px',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '10px',
                        flexWrap: 'wrap',
                      }}
                    >
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontWeight: 800, color: '#f87171', fontSize: '0.9rem' }}>
                          ☠️ Brinco: {m.brinco || 'Sem brinco'} — {m.motivo || 'Não informado'}
                        </div>
                        <div style={{ fontSize: '0.78rem', color: '#cbd5e1', marginTop: '3px' }}>
                          🌿 Local: <strong>{m.pastoNome || '—'}</strong> • 📅 {dt ? dt.toLocaleDateString('pt-BR') : '—'} às {dt ? dt.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '—'}
                        </div>
                        <div style={{ fontSize: '0.74rem', color: '#94a3b8', marginTop: '2px' }}>
                          🤠 Peão: {m.usuarioNome || 'Operador'} {m.fotoBase64 ? '• 📷 Foto anexada' : '• Sem foto'}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="pecuaria-btn-primary"
                        style={{ padding: '7px 14px', fontSize: '0.8rem', background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)' }}
                        onClick={() => setMorteSelecionadaDetalhe(m)}
                      >
                        👁️ Ver
                      </button>
                    </div>
                  );
                })}
            </div>
          </div>
        </div>
      )}

      {/* Modal Detalhes Completos do Registro de Morte (Inserido pelo Peão) */}
      {morteSelecionadaDetalhe && (() => {
        const m = morteSelecionadaDetalhe;
        const dt = m.createdAt ? new Date(m.createdAt) : null;
        return (
          <div
            className="pecuaria-modal-backdrop"
            style={{ zIndex: 99996 }}
            onClick={() => setMorteSelecionadaDetalhe(null)}
          >
            <div
              className="pecuaria-modal"
              style={{ maxWidth: '580px', borderColor: 'rgba(239, 68, 68, 0.55)' }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="pecuaria-modal-header">
                <h2 style={{ color: '#f87171' }}>☠️ Detalhes da Baixa / Morte</h2>
                <button type="button" className="pecuaria-btn-secondary" onClick={() => setMorteSelecionadaDetalhe(null)}>✕</button>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '12px' }}>
                <div style={{ background: '#090d16', border: '1px solid #1e293b', borderRadius: '10px', padding: '10px' }}>
                  <div style={{ fontSize: '0.7rem', color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase' }}>Brinco / Identificação</div>
                  <div style={{ fontSize: '0.95rem', fontWeight: 800, color: '#f8fafc', marginTop: '3px' }}>🏷️ {m.brinco || 'Sem brinco'}</div>
                </div>
                <div style={{ background: '#090d16', border: '1px solid #1e293b', borderRadius: '10px', padding: '10px' }}>
                  <div style={{ fontSize: '0.7rem', color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase' }}>Motivo da Morte</div>
                  <div style={{ fontSize: '0.95rem', fontWeight: 800, color: '#f87171', marginTop: '3px' }}>☠️ {m.motivo || 'Não informado'}</div>
                </div>
                <div style={{ background: '#090d16', border: '1px solid #1e293b', borderRadius: '10px', padding: '10px' }}>
                  <div style={{ fontSize: '0.7rem', color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase' }}>Data e Hora</div>
                  <div style={{ fontSize: '0.9rem', fontWeight: 800, color: '#38bdf8', marginTop: '3px' }}>
                    📅 {dt ? dt.toLocaleDateString('pt-BR') : '—'} • 🕒 {dt ? dt.toLocaleTimeString('pt-BR') : '—'}
                  </div>
                </div>
                <div style={{ background: '#090d16', border: '1px solid #1e293b', borderRadius: '10px', padding: '10px' }}>
                  <div style={{ fontSize: '0.7rem', color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase' }}>Local / Pasto</div>
                  <div style={{ fontSize: '0.9rem', fontWeight: 800, color: '#4ade80', marginTop: '3px' }}>
                    🌿 {m.pastoNome || 'Não informado'}{m.filial ? ` (${m.filial})` : ''}
                  </div>
                </div>
              </div>

              <div style={{ background: '#090d16', border: '1px solid #1e293b', borderRadius: '10px', padding: '10px 12px', marginBottom: '12px' }}>
                <div style={{ fontSize: '0.7rem', color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase' }}>Registrado por (Peão / Operador)</div>
                <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#e2e8f0', marginTop: '3px' }}>
                  🤠 {m.usuarioNome || 'Operador'}{m.usuarioEmail ? ` (${m.usuarioEmail})` : ''}
                </div>
              </div>

              <div style={{ background: '#090d16', border: '1px solid #1e293b', borderRadius: '10px', padding: '10px 12px', marginBottom: '12px' }}>
                <div style={{ fontSize: '0.7rem', color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase' }}>Observações Inseridas pelo Peão</div>
                <div style={{ fontSize: '0.86rem', color: '#e2e8f0', marginTop: '4px', lineHeight: 1.45, whiteSpace: 'pre-wrap' }}>
                  {m.observacoes && String(m.observacoes).trim() ? m.observacoes : 'Nenhuma observação adicional informada.'}
                </div>
              </div>

              <div style={{ background: '#090d16', border: '1px solid #1e293b', borderRadius: '10px', padding: '10px 12px', marginBottom: '12px' }}>
                <div style={{ fontSize: '0.7rem', color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase', marginBottom: '8px' }}>📷 Anexo com Foto</div>
                {m.fotoBase64 ? (
                  <div style={{ textAlign: 'center' }}>
                    <img
                      src={m.fotoBase64}
                      alt="Foto da baixa"
                      onClick={() => onAbrirFoto?.(m.fotoBase64)}
                      title="Clique para ampliar a foto"
                      style={{
                        maxWidth: '100%',
                        maxHeight: '280px',
                        borderRadius: '10px',
                        border: '1.5px solid rgba(239, 68, 68, 0.5)',
                        objectFit: 'contain',
                        cursor: 'zoom-in',
                      }}
                    />
                    <div style={{ fontSize: '0.72rem', color: '#94a3b8', marginTop: '6px' }}>
                      Clique na imagem para ampliar em tela cheia
                    </div>
                  </div>
                ) : (
                  <div style={{ fontSize: '0.82rem', color: '#94a3b8', textAlign: 'center', padding: '12px' }}>
                    Nenhuma foto anexada a este registro.
                  </div>
                )}
              </div>

              <div className="pecuaria-modal-footer">
                <button type="button" className="pecuaria-btn-primary" onClick={() => setMorteSelecionadaDetalhe(null)}>
                  Fechar
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {modalGestor === 'parametros_estimativa' && (
        <div className="pecuaria-modal-backdrop" onClick={() => setModalGestor(null)}>
          <form className="pecuaria-modal" onClick={(e) => e.stopPropagation()} onSubmit={salvarParametrosEstimativaModal}>
            <div className="pecuaria-modal-header">
              <h2 style={{ color: '#facc15' }}>⚙️ Parâmetros de Estimativa</h2>
              <button type="button" className="pecuaria-btn-secondary" onClick={() => setModalGestor(null)}>✕</button>
            </div>
            <p style={{ margin: '0 0 12px', fontSize: '0.82rem', color: '#94a3b8' }}>
              Informe o rendimento de carcaça (%) e o peso alvo de abate (kg) para os cálculos de estimativa do rebanho:
            </p>
            <div className="pecuaria-field-row">
              <div className="pecuaria-field">
                <label>Rendimento Carcaça (%) *</label>
                <input
                  type="number"
                  step="0.1"
                  min="1"
                  max="100"
                  autoFocus
                  value={rendimentoInput}
                  onChange={(e) => setRendimentoInput(e.target.value)}
                  style={{ fontSize: '1.2rem', fontWeight: 900, textAlign: 'center', color: '#facc15' }}
                  required
                />
              </div>
              <div className="pecuaria-field">
                <label>Peso Alvo Abate (kg) *</label>
                <input
                  type="number"
                  step="0.1"
                  min="1"
                  value={pesoAlvoInput}
                  onChange={(e) => setPesoAlvoInput(e.target.value)}
                  style={{ fontSize: '1.2rem', fontWeight: 900, textAlign: 'center', color: '#4ade80' }}
                  required
                />
              </div>
            </div>
            <div className="pecuaria-modal-footer">
              <button type="button" className="pecuaria-btn-secondary" onClick={() => setModalGestor(null)}>Cancelar</button>
              <button type="submit" className="pecuaria-btn-primary">💾 Confirmar Parâmetros</button>
            </div>
          </form>
        </div>
      )}

      {modalGestor === 'peso_alvo' && (
        <div className="pecuaria-modal-backdrop" onClick={() => setModalGestor(null)}>
          <form className="pecuaria-modal" onClick={(e) => e.stopPropagation()} onSubmit={salvarPesoAlvoModal}>
            <div className="pecuaria-modal-header">
              <h2 style={{ color: '#c084fc' }}>🎯 Definir Peso Alvo de Abate (kg)</h2>
              <button type="button" className="pecuaria-btn-secondary" onClick={() => setModalGestor(null)}>✕</button>
            </div>
            <p style={{ margin: '0 0 12px', fontSize: '0.82rem', color: '#94a3b8' }}>
              Informe o peso alvo desejado (kg). Comparação automática com a média do rebanho (<strong>{pesoMedioRebanho} kg</strong>).
            </p>
            <div className="pecuaria-field">
              <label>Peso Alvo (kg) *</label>
              <input
                type="number"
                step="0.1"
                min="1"
                autoFocus
                value={pesoAlvoInput}
                onChange={(e) => setPesoAlvoInput(e.target.value)}
                style={{ fontSize: '1.35rem', fontWeight: 900, textAlign: 'center', color: avaliarCorPesoVsMedia(pesoAlvoInput).cor }}
                required
              />
            </div>
            <div style={{ fontSize: '0.8rem', fontWeight: 700, color: avaliarCorPesoVsMedia(pesoAlvoInput).cor, textAlign: 'center', marginBottom: '6px' }}>
              {avaliarCorPesoVsMedia(pesoAlvoInput).label}
            </div>
            <div className="pecuaria-modal-footer">
              <button type="button" className="pecuaria-btn-secondary" onClick={() => setModalGestor(null)}>Cancelar</button>
              <button type="submit" className="pecuaria-btn-primary">💾 Confirmar Alvo</button>
            </div>
          </form>
        </div>
      )}

      {modalGestor === 'margem_peso' && (() => {
        const mediaPreview = Number(String(pesoMedioInput).replace(',', '.')) || pesoMedioRebanho;
        const corte40 = Number((mediaPreview * 0.6).toFixed(1));
        return (
        <div className="pecuaria-modal-backdrop" onClick={() => setModalGestor(null)}>
          <form className="pecuaria-modal" onClick={(e) => e.stopPropagation()} onSubmit={salvarMargemModal}>
            <div className="pecuaria-modal-header">
              <h2 style={{ color: '#38bdf8' }}>📊 Valor Médio e Margem de Peso</h2>
              <button type="button" className="pecuaria-btn-secondary" onClick={() => setModalGestor(null)}>✕</button>
            </div>
            <p style={{ margin: '0 0 12px', fontSize: '0.82rem', color: '#94a3b8' }}>
              Defina livremente o <strong>Valor Médio de Referência (kg)</strong> e as margens de ganho e perda de peso:
            </p>
            <div className="pecuaria-field">
              <label style={{ color: '#38bdf8' }}>⚖️ Valor Médio de Referência (kg) *</label>
              <input
                type="number"
                step="0.1"
                min="1"
                autoFocus
                value={pesoMedioInput}
                onChange={(e) => setPesoMedioInput(e.target.value)}
                style={{ fontSize: '1.25rem', fontWeight: 900, textAlign: 'center', color: '#38bdf8' }}
                required
              />
            </div>
            <div className="pecuaria-field-row">
              <div className="pecuaria-field">
                <label style={{ color: '#4ade80' }}>🟢 Margem de Ganho (kg)</label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  value={margemGanhoInput}
                  onChange={(e) => setMargemGanhoInput(e.target.value)}
                  style={{ fontSize: '1.15rem', fontWeight: 800, textAlign: 'center', color: '#4ade80' }}
                />
              </div>
              <div className="pecuaria-field">
                <label style={{ color: '#fbbf24' }}>🟡 Margem de Perda (kg)</label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  value={margemPerdaInput}
                  onChange={(e) => setMargemPerdaInput(e.target.value)}
                  style={{ fontSize: '1.15rem', fontWeight: 800, textAlign: 'center', color: '#fbbf24' }}
                />
              </div>
            </div>
            <div style={{ fontSize: '0.76rem', color: '#cbd5e1', background: '#090d16', padding: '10px 12px', borderRadius: '10px', border: '1px solid #1e293b', lineHeight: 1.5 }}>
              <div><strong style={{ color: '#4ade80' }}>🟢 Verde:</strong> peso superior ou igual à média (≥ {mediaPreview} kg)</div>
              <div><strong style={{ color: '#fbbf24' }}>🟡 Amarelo:</strong> inferior à média, acima de -40% ({corte40} kg a {mediaPreview} kg)</div>
              <div><strong style={{ color: '#f87171' }}>🔴 Vermelho:</strong> 40% ou mais abaixo da média (≤ {corte40} kg)</div>
            </div>
            <div className="pecuaria-modal-footer">
              <button type="button" className="pecuaria-btn-secondary" onClick={() => setModalGestor(null)}>Cancelar</button>
              <button type="submit" className="pecuaria-btn-primary">💾 Confirmar Valores</button>
            </div>
          </form>
        </div>
        );
      })()}

      {modalGestor === 'peso_medio' && (
        <div className="pecuaria-modal-backdrop" onClick={() => setModalGestor(null)}>
          <form className="pecuaria-modal" onClick={(e) => e.stopPropagation()} onSubmit={salvarPesoMedioManual}>
            <div className="pecuaria-modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <h2 style={{ color: '#38bdf8' }}>⚖️ Editar Peso Médio do Rebanho</h2>
                <span
                  style={{
                    fontSize: '0.7rem',
                    fontWeight: 800,
                    padding: '2px 9px',
                    borderRadius: '999px',
                    background: isPesoMedioManual ? 'rgba(245, 158, 11, 0.2)' : 'rgba(16, 185, 129, 0.2)',
                    color: isPesoMedioManual ? '#fbbf24' : '#34d399',
                    border: isPesoMedioManual ? '1px solid rgba(245, 158, 11, 0.45)' : '1px solid rgba(16, 185, 129, 0.45)',
                  }}
                >
                  {isPesoMedioManual ? '✏️ Status: Manual' : '🔄 Status: Automático'}
                </span>
              </div>
              <button type="button" className="pecuaria-btn-secondary" onClick={() => setModalGestor(null)}>✕</button>
            </div>
            <p style={{ margin: '0 0 12px', fontSize: '0.82rem', color: '#94a3b8' }}>
              Defina o peso médio de referência (kg) utilizado para estimar <strong>@ totais</strong>, <strong>UA</strong> e <strong>lotação (UA/ha)</strong> do rebanho.
            </p>
            <div className="pecuaria-field">
              <label>Peso Médio do Rebanho (kg) *</label>
              <input
                type="number"
                step="0.1"
                min="1"
                autoFocus
                value={pesoMedioInput}
                onChange={(e) => setPesoMedioInput(e.target.value)}
                style={{ fontSize: '1.35rem', fontWeight: 900, textAlign: 'center', color: '#38bdf8' }}
                required
              />
            </div>
            <div style={{ fontSize: '0.76rem', color: '#94a3b8', marginBottom: '6px' }}>
              Média automática atual (pesagens): <strong>{pesoMedioCalculadoAuto} kg</strong>
            </div>
            <div className="pecuaria-modal-footer">
              <button type="button" className="pecuaria-btn-secondary" onClick={restaurarPesoMedioAuto}>
                🔄 Usar Automático
              </button>
              <button type="button" className="pecuaria-btn-secondary" onClick={() => setModalGestor(null)}>Cancelar</button>
              <button type="submit" className="pecuaria-btn-primary">💾 Salvar Peso</button>
            </div>
          </form>
        </div>
      )}

      {modalGestor === 'pasto' && (
        <div className="pecuaria-modal-backdrop" onClick={() => setModalGestor(null)}>
          <form className="pecuaria-modal" onClick={(e) => e.stopPropagation()} onSubmit={salvarPastoGestor}>
            <div className="pecuaria-modal-header">
              <h2>🌿 {formPastoGestor.id ? 'Editar Pasto / Lote' : 'Cadastrar Novo Pasto / Lote'}</h2>
              <button type="button" className="pecuaria-btn-secondary" onClick={() => setModalGestor(null)}>✕</button>
            </div>
            <div className="pecuaria-field">
              <label>Nome do Pasto *</label>
              <input value={formPastoGestor.nome} onChange={(e) => setFormPastoGestor({ ...formPastoGestor, nome: e.target.value })} placeholder="Ex: Pasto 06 - Bezerros" required />
            </div>
            <div className="pecuaria-field-row">
              <div className="pecuaria-field">
                <label>Lote</label>
                <input value={formPastoGestor.lote} onChange={(e) => setFormPastoGestor({ ...formPastoGestor, lote: e.target.value })} placeholder="Ex: Lote D" />
              </div>
              <div className="pecuaria-field">
                <label>Cabeças Atuais</label>
                <input type="number" min="0" value={formPastoGestor.quantidadeAtual} onChange={(e) => setFormPastoGestor({ ...formPastoGestor, quantidadeAtual: e.target.value })} />
              </div>
            </div>
            <div className="pecuaria-field-row">
              <div className="pecuaria-field">
                <label>Capacidade (cab.)</label>
                <input type="number" min="1" value={formPastoGestor.capacidade} onChange={(e) => setFormPastoGestor({ ...formPastoGestor, capacidade: e.target.value })} />
              </div>
              <div className="pecuaria-field">
                <label>Área (hectares)</label>
                <input type="number" step="0.1" value={formPastoGestor.areaHa} onChange={(e) => setFormPastoGestor({ ...formPastoGestor, areaHa: e.target.value })} placeholder="Ex: 50" />
              </div>
            </div>
            <div className="pecuaria-modal-footer">
              <button type="button" className="pecuaria-btn-secondary" onClick={() => setModalGestor(null)}>Cancelar</button>
              <button type="submit" className="pecuaria-btn-primary">💾 Salvar Pasto</button>
            </div>
          </form>
        </div>
      )}

      {modalGestor === 'animal' && (
        <div className="pecuaria-modal-backdrop" onClick={() => setModalGestor(null)}>
          <form className="pecuaria-modal" onClick={(e) => e.stopPropagation()} onSubmit={salvarFichaAnimal}>
            <div className="pecuaria-modal-header">
              <h2>🏷️ Rastreabilidade Completa / SISBOV</h2>
              <button type="button" className="pecuaria-btn-secondary" onClick={() => setModalGestor(null)}>✕</button>
            </div>
            <div className="pecuaria-field-row">
              <div className="pecuaria-field">
                <label>Brinco *</label>
                <input value={formAnimal.brinco} onChange={(e) => setFormAnimal({ ...formAnimal, brinco: e.target.value })} required />
              </div>
              <div className="pecuaria-field">
                <label>Código SISBOV (15 dígitos)</label>
                <input value={formAnimal.sisbov} onChange={(e) => setFormAnimal({ ...formAnimal, sisbov: e.target.value })} placeholder="Ex: 076000123456789" />
              </div>
            </div>
            <div className="pecuaria-field-row">
              <div className="pecuaria-field">
                <label>RFID</label>
                <input value={formAnimal.rfid} onChange={(e) => setFormAnimal({ ...formAnimal, rfid: e.target.value })} />
              </div>
              <div className="pecuaria-field">
                <label>Origem / Fazenda</label>
                <input value={formAnimal.origem} onChange={(e) => setFormAnimal({ ...formAnimal, origem: e.target.value })} />
              </div>
            </div>
            <div className="pecuaria-field-row">
              <div className="pecuaria-field">
                <label>Raça</label>
                <select value={formAnimal.raca} onChange={(e) => setFormAnimal({ ...formAnimal, raca: e.target.value })}>
                  {racasDisponiveis.map((r) => <option key={r} value={r}>{r}</option>)}
                </select>
              </div>
              <div className="pecuaria-field">
                <label>Sexo</label>
                <select value={formAnimal.sexo} onChange={(e) => setFormAnimal({ ...formAnimal, sexo: e.target.value })}>
                  <option>Macho</option>
                  <option>Fêmea</option>
                </select>
              </div>
            </div>
            <div className="pecuaria-field-row">
              <div className="pecuaria-field">
                <label>Pasto Atual</label>
                <select value={formAnimal.pastoId} onChange={(e) => setFormAnimal({ ...formAnimal, pastoId: e.target.value })}>
                  {pastos.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
                </select>
              </div>
              <div className="pecuaria-field">
                <label>Nº GTA (se comprado)</label>
                <input value={formAnimal.gta} onChange={(e) => setFormAnimal({ ...formAnimal, gta: e.target.value })} />
              </div>
            </div>
            <div className="pecuaria-modal-footer">
              <button type="button" className="pecuaria-btn-secondary" onClick={() => setModalGestor(null)}>Cancelar</button>
              <button type="submit" className="pecuaria-btn-primary">💾 Salvar Ficha</button>
            </div>
          </form>
        </div>
      )}

      {modalGestor === 'abate' && (
        <div className="pecuaria-modal-backdrop" onClick={() => setModalGestor(null)}>
          <form className="pecuaria-modal" onClick={(e) => e.stopPropagation()} onSubmit={salvarAbate}>
            <div className="pecuaria-modal-header">
              <h2 style={{ color: '#facc15' }}>{formAbate.id ? '✏️ Editar Abate / Romaneio' : '🚛 Registrar Abate / Romaneio'}</h2>
              <button type="button" className="pecuaria-btn-secondary" onClick={() => setModalGestor(null)}>✕</button>
            </div>
            <div className="pecuaria-field-row">
              <div className="pecuaria-field">
                <label>Nº Romaneio</label>
                <input value={formAbate.romaneio} onChange={(e) => setFormAbate({ ...formAbate, romaneio: e.target.value })} placeholder="Ex: ROM-2026-01" />
              </div>
              <div className="pecuaria-field">
                <label>Frigorífico *</label>
                <input value={formAbate.frigorifico} onChange={(e) => setFormAbate({ ...formAbate, frigorifico: e.target.value })} placeholder="Ex: JBS / Marfrig" required />
              </div>
            </div>
            <div className="pecuaria-field-row">
              <div className="pecuaria-field">
                <label>Pasto / Lote</label>
                <select value={formAbate.pastoId} onChange={(e) => setFormAbate({ ...formAbate, pastoId: e.target.value })}>
                  {pastos.map((p) => <option key={p.id} value={p.id}>{p.nome} ({p.quantidadeAtual || 0} cab.)</option>)}
                </select>
              </div>
              <div className="pecuaria-field">
                <label>Qtd. Cabeças *</label>
                <input type="number" min="1" value={formAbate.quantidadeCabecas} onChange={(e) => setFormAbate({ ...formAbate, quantidadeCabecas: e.target.value })} required />
              </div>
            </div>
            <div className="pecuaria-field-row">
              <div className="pecuaria-field">
                <label>Peso Vivo Total (kg)</label>
                <input type="number" step="0.1" value={formAbate.pesoVivoTotalKg} onChange={(e) => setFormAbate({ ...formAbate, pesoVivoTotalKg: e.target.value })} placeholder="Ex: 10800" required />
              </div>
              <div className="pecuaria-field">
                <label>Peso Carcaça Quente (kg)</label>
                <input type="number" step="0.1" value={formAbate.pesoCarcacaKg} onChange={(e) => setFormAbate({ ...formAbate, pesoCarcacaKg: e.target.value })} placeholder="Ex: 5724" required />
              </div>
            </div>
            <div className="pecuaria-field-row">
              <div className="pecuaria-field">
                <label>Valor da Arroba (R$)</label>
                <input type="number" step="0.01" value={formAbate.valorArroba} onChange={(e) => setFormAbate({ ...formAbate, valorArroba: e.target.value })} />
              </div>
              <div className="pecuaria-field">
                <label>Data Embarque</label>
                <input type="date" value={formAbate.dataEmbarque} onChange={(e) => setFormAbate({ ...formAbate, dataEmbarque: e.target.value })} />
              </div>
            </div>
            <div className="pecuaria-modal-footer">
              <button type="button" className="pecuaria-btn-secondary" onClick={() => setModalGestor(null)}>Cancelar</button>
              <button type="submit" className="pecuaria-btn-primary">💾 Salvar Romaneio</button>
            </div>
          </form>
        </div>
      )}

      {modalGestor === 'campanha' && (
        <div className="pecuaria-modal-backdrop" onClick={() => setModalGestor(null)}>
          <form className="pecuaria-modal" onClick={(e) => e.stopPropagation()} onSubmit={salvarCampanha}>
            <div className="pecuaria-modal-header">
              <h2>{formCampanha.id ? '✏️ Editar Campanha / Agendamento' : '💉 Nova Campanha Sanitária'}</h2>
              <button type="button" className="pecuaria-btn-secondary" onClick={() => setModalGestor(null)}>✕</button>
            </div>
            <div className="pecuaria-field">
              <label>Nome da Campanha *</label>
              <input value={formCampanha.nome} onChange={(e) => setFormCampanha({ ...formCampanha, nome: e.target.value })} required />
            </div>
            <div className="pecuaria-field-row">
              <div className="pecuaria-field">
                <label>Vacina / Medicamento</label>
                <input value={formCampanha.medicamento} onChange={(e) => setFormCampanha({ ...formCampanha, medicamento: e.target.value })} />
              </div>
              <div className="pecuaria-field">
                <label>Carência Sanitária (dias)</label>
                <input type="number" min="0" value={formCampanha.carenciaDias} onChange={(e) => setFormCampanha({ ...formCampanha, carenciaDias: e.target.value })} />
              </div>
            </div>
            <div className="pecuaria-field-row">
              <div className="pecuaria-field">
                <label>Pasto Alvo</label>
                <select value={formCampanha.pastoId} onChange={(e) => setFormCampanha({ ...formCampanha, pastoId: e.target.value })}>
                  <option value="todos">Todos os Pastos</option>
                  {pastos.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
                </select>
              </div>
              <div className="pecuaria-field">
                <label>Data Prevista</label>
                <input type="date" value={formCampanha.dataPrevista} onChange={(e) => setFormCampanha({ ...formCampanha, dataPrevista: e.target.value })} />
              </div>
            </div>
            <div className="pecuaria-modal-footer">
              <button type="button" className="pecuaria-btn-secondary" onClick={() => setModalGestor(null)}>Cancelar</button>
              <button type="submit" className="pecuaria-btn-primary">💾 Programar Campanha</button>
            </div>
          </form>
        </div>
      )}

      {(modalGestor === 'lote' || modalGestor === 'raca' || modalGestor === 'med' || modalGestor === 'usuario') && (
        <div className="pecuaria-modal-backdrop" onClick={() => setModalGestor(null)}>
          <form
            className="pecuaria-modal"
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) =>
              salvarCadastroBase(
                e,
                modalGestor === 'lote'
                  ? 'cadastro_lote'
                  : modalGestor === 'raca'
                  ? 'cadastro_raca'
                  : modalGestor === 'med'
                  ? 'cadastro_medicamento'
                  : 'usuario_perfil'
              )
            }
          >
            <div className="pecuaria-modal-header">
              <h2>
                {modalGestor === 'lote' && '📦 Novo Lote'}
                {modalGestor === 'raca' && '🐮 Nova Raça'}
                {modalGestor === 'med' && '💉 Nova Vacina / Medicamento'}
                {modalGestor === 'usuario' && '👥 Perfil de Usuário na Pecuária'}
              </h2>
              <button type="button" className="pecuaria-btn-secondary" onClick={() => setModalGestor(null)}>✕</button>
            </div>
            <div className="pecuaria-field">
              <label>Nome *</label>
              <input value={formCadBase.nome} onChange={(e) => setFormCadBase({ ...formCadBase, nome: e.target.value })} required />
            </div>
            {modalGestor === 'lote' && (
              <div className="pecuaria-field">
                <label>Finalidade / Categoria</label>
                <input value={formCadBase.detalhe} onChange={(e) => setFormCadBase({ ...formCadBase, detalhe: e.target.value })} placeholder="Ex: Engorda Intensiva" />
              </div>
            )}
            {modalGestor === 'med' && (
              <div className="pecuaria-field-row">
                <div className="pecuaria-field">
                  <label>Carência (dias)</label>
                  <input type="number" min="0" value={formCadBase.carenciaDias} onChange={(e) => setFormCadBase({ ...formCadBase, carenciaDias: e.target.value })} />
                </div>
                <div className="pecuaria-field">
                  <label>Via</label>
                  <select value={formCadBase.via} onChange={(e) => setFormCadBase({ ...formCadBase, via: e.target.value })}>
                    <option>Subcutânea</option>
                    <option>Intramuscular</option>
                    <option>Oral</option>
                    <option>Pour-on</option>
                  </select>
                </div>
              </div>
            )}
            {modalGestor === 'usuario' && (
              <div className="pecuaria-field-row">
                <div className="pecuaria-field">
                  <label>E-mail do Usuário *</label>
                  <input type="email" value={formCadBase.email} onChange={(e) => setFormCadBase({ ...formCadBase, email: e.target.value })} required />
                </div>
                <div className="pecuaria-field">
                  <label>Perfil de Tela</label>
                  <select value={formCadBase.perfil} onChange={(e) => setFormCadBase({ ...formCadBase, perfil: e.target.value })}>
                    <option value="GESTOR">Gestor (Escritório / Dashboard)</option>
                    <option value="PEAO">Peão (Campo / Curral)</option>
                  </select>
                </div>
              </div>
            )}
            <div className="pecuaria-modal-footer">
              <button type="button" className="pecuaria-btn-secondary" onClick={() => setModalGestor(null)}>Cancelar</button>
              <button type="submit" className="pecuaria-btn-primary">💾 Salvar</button>
            </div>
          </form>
        </div>
      )}
      {/* Modal Nativo: Todos os Detalhes do Alerta Sanitário / Aplicação */}
      {alertaSanitarioDetalhe && (() => {
        const v = alertaSanitarioDetalhe.registro || {};
        return (
          <div className="pecuaria-modal-backdrop" onClick={() => setAlertaSanitarioDetalhe(null)}>
            <div className="pecuaria-modal" style={{ maxWidth: '580px' }} onClick={(e) => e.stopPropagation()}>
              <h3 style={{ margin: '0 0 6px', color: alertaSanitarioDetalhe.nivel === 'vencido' ? '#f87171' : '#fbbf24' }}>
                {alertaSanitarioDetalhe.titulo}
              </h3>
              <p style={{ margin: '0 0 14px', fontSize: '0.82rem', color: '#94a3b8' }}>
                {alertaSanitarioDetalhe.detalhe}
              </p>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px', marginBottom: '14px' }}>
                <div style={{ background: '#090d16', border: '1px solid #1e293b', borderRadius: '10px', padding: '10px 12px' }}>
                  <div style={{ fontSize: '0.7rem', color: '#94a3b8', textTransform: 'uppercase', fontWeight: 700 }}>Medicamento / Vacina</div>
                  <div style={{ fontSize: '0.92rem', color: '#2dd4bf', fontWeight: 800, marginTop: '2px' }}>{v.medicamento || '—'}</div>
                </div>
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
                    {alertaSanitarioDetalhe.carenciaDias || v.carenciaDias || 28} dia(s) • {alertaSanitarioDetalhe.dataLiberacao || '—'}
                  </div>
                </div>
                <div style={{ background: '#090d16', border: '1px solid #1e293b', borderRadius: '10px', padding: '10px 12px' }}>
                  <div style={{ fontSize: '0.7rem', color: '#94a3b8', textTransform: 'uppercase', fontWeight: 700 }}>Próxima Dose / Reforço</div>
                  <div style={{ fontSize: '0.9rem', color: '#f8fafc', fontWeight: 700, marginTop: '2px' }}>{v.proximaDose || 'Sem reforço agendado'}</div>
                </div>
                <div style={{ background: '#090d16', border: '1px solid #1e293b', borderRadius: '10px', padding: '10px 12px' }}>
                  <div style={{ fontSize: '0.7rem', color: '#94a3b8', textTransform: 'uppercase', fontWeight: 700 }}>Aplicado Por</div>
                  <div style={{ fontSize: '0.9rem', color: '#f8fafc', fontWeight: 700, marginTop: '2px' }}>👤 {v.usuarioNome || 'Operador'}</div>
                </div>
                <div style={{ background: '#090d16', border: '1px solid #1e293b', borderRadius: '10px', padding: '10px 12px' }}>
                  <div style={{ fontSize: '0.7rem', color: '#94a3b8', textTransform: 'uppercase', fontWeight: 700 }}>Data / Hora da Aplicação</div>
                  <div style={{ fontSize: '0.9rem', color: '#f8fafc', fontWeight: 700, marginTop: '2px' }}>
                    🕒 {v.createdAt ? new Date(v.createdAt).toLocaleString('pt-BR') : '—'}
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
                {v.id && (
                  <button
                    type="button"
                    className="pecuaria-btn-secondary"
                    style={{ borderColor: 'rgba(239,68,68,0.5)', color: '#fca5a5' }}
                    onClick={() => {
                      const alvoId = v.id;
                      setAlertaSanitarioDetalhe(null);
                      removerItem(alvoId);
                    }}
                  >
                    🗑️ Excluir Aplicação
                  </button>
                )}
                <button type="button" className="pecuaria-btn-primary" onClick={() => setAlertaSanitarioDetalhe(null)}>
                  Fechar
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Modal Nativo: Confirmar Zerar Quantidade do Pasto */}
      {pastoParaZerar && (
        <div className="pecuaria-modal-backdrop" onClick={() => setPastoParaZerar(null)}>
          <div className="pecuaria-modal" style={{ maxWidth: '440px' }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: '0 0 8px', color: '#fcd34d' }}>🔄 Zerar Quantidade do Pasto</h3>
            <p style={{ margin: '0 0 16px', fontSize: '0.88rem', color: '#cbd5e1', lineHeight: 1.5 }}>
              Deseja zerar a quantidade de cabeças do pasto{' '}
              <strong style={{ color: '#ffffff' }}>{pastoParaZerar.nome}</strong> para <strong>0 cab.</strong>?
              A alteração será aplicada automaticamente na tela do Gestor e na tela do Peão.
            </p>
            <div className="pecuaria-modal-footer">
              <button type="button" className="pecuaria-btn-secondary" onClick={() => setPastoParaZerar(null)}>
                Cancelar
              </button>
              <button type="button" className="pecuaria-btn-primary" onClick={confirmarZerarPasto}>
                🔄 Confirmar e Zerar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Nativo: Confirmar Limpar Todos os Campos (Gestor e Peão) */}
      {confirmLimparTudo && (
        <div className="pecuaria-modal-backdrop" onClick={() => !limpandoTudo && setConfirmLimparTudo(false)}>
          <div className="pecuaria-modal" style={{ maxWidth: '460px', borderColor: 'rgba(239, 68, 68, 0.5)' }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: '0 0 8px', color: '#fca5a5' }}>🧹 Limpar Todos os Campos Preenchidos</h3>
            <p style={{ margin: '0 0 16px', fontSize: '0.88rem', color: '#cbd5e1', lineHeight: 1.5 }}>
              Esta ação irá <strong>excluir todos os lançamentos preenchidos</strong> (contagens, transferências,
              pesagens, vacinas, enfermaria, mortes, abates e pastos duplicados) e <strong>zerar os 5 pastos padrão</strong>{' '}
              simultaneamente na tela do <strong>Gestor</strong> e na tela do <strong>Peão</strong>. Deseja continuar?
            </p>
            <div className="pecuaria-modal-footer">
              <button type="button" className="pecuaria-btn-secondary" onClick={() => setConfirmLimparTudo(false)} disabled={limpandoTudo}>
                Cancelar
              </button>
              <button
                type="button"
                className="pecuaria-btn-primary"
                style={{ background: '#dc2626', borderColor: '#ef4444' }}
                onClick={confirmarLimparTodosDados}
                disabled={limpandoTudo}
              >
                {limpandoTudo ? 'Limpando...' : '🧹 Sim, Limpar Tudo'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Visualizador do Sistema com Prévia do Relatório PDF da Pecuária */}
      {relatorioModalDoc && (
        <ModalVisualizadorDocumento
          isOpen={Boolean(relatorioModalDoc)}
          onClose={() => {
            try { URL.revokeObjectURL(relatorioModalDoc.url); } catch {}
            setRelatorioModalDoc(null);
          }}
          blob={relatorioModalDoc.blob}
          titulo={relatorioModalDoc.title}
          subtitulo={relatorioModalDoc.subtitle}
          nomeArquivo={relatorioModalDoc.filename}
        />
      )}
    </div>
  );
}
