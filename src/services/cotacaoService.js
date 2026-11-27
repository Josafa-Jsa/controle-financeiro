// src/services/cotacaoService.js
import axios from 'axios';

const STORAGE_KEY = 'jsa_cotacoes_cambio';
const CACHE_TTL_MS = 5 * 60 * 1000; // Cache de 5 minutos

const DEFAULT_COTACOES = {
  dolar: {
    valor: 5.68,
    pctChange: 0.35,
    alta: true,
  },
  euro: {
    valor: 6.22,
    pctChange: -0.15,
    alta: false,
  },
  atualizadoEm: new Date().toISOString(),
};

export async function buscarCotacoes() {
  // 1. Verifica cache local
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const cached = JSON.parse(raw);
      if (cached && cached.timestamp && Date.now() - cached.timestamp < CACHE_TTL_MS) {
        return cached.data;
      }
    }
  } catch (e) {
    console.warn('[CotacaoService] Erro ao ler cache:', e.message);
  }

  // 2. Consulta API pública AwesomeAPI (Cotações Dólar e Euro em tempo real)
  try {
    const res = await axios.get('https://economia.awesomeapi.com.br/last/USD-BRL,EUR-BRL', {
      timeout: 4000,
    });

    if (res.data) {
      const usdBrl = res.data.USDBRL;
      const eurBrl = res.data.EURBRL;

      const pctUsd = parseFloat(usdBrl?.pctChange ?? 0);
      const pctEur = parseFloat(eurBrl?.pctChange ?? 0);

      const cotacoes = {
        dolar: {
          valor: parseFloat(usdBrl?.bid ?? 5.65),
          pctChange: pctUsd,
          alta: pctUsd >= 0,
        },
        euro: {
          valor: parseFloat(eurBrl?.bid ?? 6.20),
          pctChange: pctEur,
          alta: pctEur >= 0,
        },
        atualizadoEm: new Date().toISOString(),
      };

      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ timestamp: Date.now(), data: cotacoes }));
      } catch (e) {}

      return cotacoes;
    }
  } catch (err) {
    console.warn('[CotacaoService] Falha ao consultar AwesomeAPI, usando fallback:', err.message);
  }

  return DEFAULT_COTACOES;
}
