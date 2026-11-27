// src/services/themeService.js
import { detectarFeriadoHoje, TEMAS_FERIADOS_INFO } from '../utils/calendarioFeriados';

export const LISTA_TEMAS = [
  {
    id: "escuro",
    nome: "Escuro",
    corFundo: "#000000",
    corTexto: "#ffffff",
    corBorda: "#ffffff",
  },
  {
    id: "claro",
    nome: "Claro",
    corFundo: "#ffffff",
    corTexto: "#000000",
    corBorda: "#d1d5db",
  },
  {
    id: "azul",
    nome: "Azul",
    corFundo: "#0b1e36",
    corTexto: "#ffffff",
    corBorda: "#38bdf8",
  },
  {
    id: "verde",
    nome: "Verde",
    corFundo: "#00897b",
    corTexto: "#ffffff",
    corBorda: "#2dd4bf",
  },
  {
    id: "rosa",
    nome: "Rosa",
    corFundo: "#e11d48",
    corTexto: "#ffffff",
    corBorda: "#fb7185",
  },
  {
    id: "laranja",
    nome: "Laranja",
    corFundo: "#f97316",
    corTexto: "#ffffff",
    corBorda: "#fb923c",
  },
];

export const LISTA_TEMAS_FERIADOS = Object.entries(TEMAS_FERIADOS_INFO).map(([temaId, info]) => ({
  id: temaId,
  nome: info.nome,
  icone: info.icone,
  slogan: info.slogan,
  corPrimaria: info.corPrimaria,
  corSecundaria: info.corSecundaria,
  corBorda: info.corBorda,
  corFundo: info.corFundo,
}));

export const obterTemaSalvo = () => {
  try {
    return localStorage.getItem("jsa_theme") || "escuro";
  } catch {
    return "escuro";
  }
};

export const obterTemaFeriadoAtivo = () => {
  try {
    return localStorage.getItem("jsa_holiday_theme") || null;
  } catch {
    return null;
  }
};

export const aplicarTema = (themeId) => {
  const temaValido = LISTA_TEMAS.some((t) => t.id === themeId) ? themeId : "escuro";
  try {
    localStorage.setItem("jsa_theme", temaValido);
    localStorage.removeItem("jsa_holiday_theme");
    
    // Aplica no html e body para máxima compatibilidade com CSS
    document.documentElement.setAttribute("data-theme", temaValido);
    document.body.setAttribute("data-theme", temaValido);
    document.documentElement.removeAttribute("data-holiday-theme");
    document.body.removeAttribute("data-holiday-theme");
    
    // Remove classes anteriores
    const classesParaRemover = [
      "theme-escuro",
      "theme-claro",
      "theme-azul",
      "theme-verde",
      "theme-rosa",
      "theme-laranja",
      ...LISTA_TEMAS_FERIADOS.map((tf) => `theme-${tf.id}`)
    ];
    document.body.classList.remove(...classesParaRemover);
    document.body.classList.add(`theme-${temaValido}`);

    // Emite evento global para que componentes reajam se necessário
    window.dispatchEvent(
      new CustomEvent("jsa_theme_change", { detail: { theme: temaValido, isHoliday: false } })
    );
  } catch (e) {
    console.warn("Erro ao aplicar tema:", e);
  }
  return temaValido;
};

/**
 * Aplica um tema temático festivo decorrente de um feriado ou ponto facultativo
 */
export const aplicarTemaFeriado = (holidayThemeId, salvarPermanente = false) => {
  const info = TEMAS_FERIADOS_INFO[holidayThemeId] || TEMAS_FERIADOS_INFO.feriado_comemorativo;
  const temaFinal = holidayThemeId || 'feriado_comemorativo';

  try {
    if (salvarPermanente) {
      localStorage.setItem("jsa_holiday_theme", temaFinal);
    }

    document.documentElement.setAttribute("data-theme", temaFinal);
    document.body.setAttribute("data-theme", temaFinal);
    document.documentElement.setAttribute("data-holiday-theme", temaFinal);
    document.body.setAttribute("data-holiday-theme", temaFinal);

    const classesParaRemover = [
      "theme-escuro",
      "theme-claro",
      "theme-azul",
      "theme-verde",
      "theme-rosa",
      "theme-laranja",
      ...LISTA_TEMAS_FERIADOS.map((tf) => `theme-${tf.id}`)
    ];
    document.body.classList.remove(...classesParaRemover);
    document.body.classList.add(`theme-${temaFinal}`);

    // Define variáveis CSS dinâmicas para o tema de feriado
    document.documentElement.style.setProperty('--holiday-primary', info.corPrimaria);
    document.documentElement.style.setProperty('--holiday-secondary', info.corSecundaria);
    document.documentElement.style.setProperty('--holiday-border', info.corBorda);
    document.documentElement.style.setProperty('--holiday-bg', info.corFundo);

    window.dispatchEvent(
      new CustomEvent("jsa_theme_change", {
        detail: { theme: temaFinal, isHoliday: true, holidayInfo: info }
      })
    );
  } catch (e) {
    console.warn("Erro ao aplicar tema de feriado:", e);
  }
  return temaFinal;
};

/**
 * Remove tema de feriado e restaura o tema padrão salvo do usuário
 */
export const removerTemaFeriado = () => {
  try {
    localStorage.removeItem("jsa_holiday_theme");
    document.documentElement.removeAttribute("data-holiday-theme");
    document.body.removeAttribute("data-holiday-theme");
    document.documentElement.style.removeProperty('--holiday-primary');
    document.documentElement.style.removeProperty('--holiday-secondary');
    document.documentElement.style.removeProperty('--holiday-border');
    document.documentElement.style.removeProperty('--holiday-bg');
    return aplicarTema(obterTemaSalvo());
  } catch (e) {
    console.warn("Erro ao remover tema de feriado:", e);
    return "escuro";
  }
};

/**
 * Detecta se a data de hoje é um feriado ou ponto facultativo e aplica o tema correspondente
 */
export const verificarEAutoAplicarTemaFeriado = () => {
  const feriadoHoje = detectarFeriadoHoje(new Date());
  if (feriadoHoje && feriadoHoje.temaId) {
    console.log(`🎉 [Tema Feriado] Hoje é ${feriadoHoje.nome}! Aplicando tema visual temático: ${feriadoHoje.temaId}`);
    aplicarTemaFeriado(feriadoHoje.temaId, false);
    return feriadoHoje;
  } else {
    const temaFeriadoManual = obterTemaFeriadoAtivo();
    if (temaFeriadoManual) {
      aplicarTemaFeriado(temaFeriadoManual, true);
    } else {
      aplicarTema(obterTemaSalvo());
    }
    return null;
  }
};

// Inicialização imediata ao carregar o bundle
if (typeof window !== "undefined") {
  verificarEAutoAplicarTemaFeriado();
}
