// src/services/climaService.js
import axios from 'axios';

const STORAGE_KEY = 'jsa_clima_tangara';
const CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutos de cache

// Tangará da Serra - MT
const LATITUDE = -14.6228;
const LONGITUDE = -57.4933;

const WEATHER_CODE_MAP = {
  0: { condicao: 'Céu Limpo / Ensolarado', icone: '☀️' },
  1: { condicao: 'Predominantemente Ensolarado', icone: '🌤️' },
  2: { condicao: 'Parcialmente Nublado', icone: '⛅' },
  3: { condicao: 'Nublado', icone: '☁️' },
  45: { condicao: 'Nevoeiro', icone: '🌫️' },
  48: { condicao: 'Nevoeiro Úmido', icone: '🌫️' },
  51: { condicao: 'Garoa Leve', icone: '🌦️' },
  53: { condicao: 'Garoa Moderada', icone: '🌦️' },
  55: { condicao: 'Garoa Densa', icone: '🌦️' },
  61: { condicao: 'Chuva Leve', icone: '🌧️' },
  63: { condicao: 'Chuva Moderada', icone: '🌧️' },
  65: { condicao: 'Chuva Forte', icone: '🌧️' },
  80: { condicao: 'Pancadas de Chuva', icone: '⛈️' },
  81: { condicao: 'Chuva Forte Passageira', icone: '⛈️' },
  82: { condicao: 'Pancadas Tempestuosas', icone: '⛈️' },
  95: { condicao: 'Tempestade com Raios', icone: '⚡' },
  96: { condicao: 'Tempestade com Granizo', icone: '⛈️' },
  99: { condicao: 'Tempestade Severa', icone: '⚡' },
};

const DEFAULT_CLIMA = {
  cidade: 'Tangará da Serra - MT',
  temperatura: 31,
  sensacao: 34,
  umidade: 54,
  condicao: 'Céu Limpo',
  icone: '☀️',
  atualizadoEm: new Date().toISOString(),
};

export async function buscarClimaTangara() {
  // 1. Verifica cache local válido
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const cached = JSON.parse(raw);
      if (cached && cached.timestamp && Date.now() - cached.timestamp < CACHE_TTL_MS) {
        return cached.data;
      }
    }
  } catch (err) {
    console.warn('[ClimaService] Erro ao ler cache local:', err.message);
  }

  // 2. Consulta API Open-Meteo pública
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${LATITUDE}&longitude=${LONGITUDE}&current=temperature_2m,relative_humidity_2m,weather_code,apparent_temperature&timezone=America%2FCuiaba`;
    const res = await axios.get(url, { timeout: 4000 });

    if (res.data && res.data.current) {
      const { temperature_2m, relative_humidity_2m, weather_code, apparent_temperature } = res.data.current;
      const infoCode = WEATHER_CODE_MAP[weather_code] || { condicao: 'Tempo Firme', icone: '☀️' };

      const climaData = {
        cidade: 'Tangará da Serra - MT',
        temperatura: Math.round(temperature_2m),
        sensacao: Math.round(apparent_temperature),
        umidade: relative_humidity_2m,
        condicao: infoCode.condicao,
        icone: infoCode.icone,
        atualizadoEm: new Date().toISOString(),
      };

      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ timestamp: Date.now(), data: climaData }));
      } catch {}

      return climaData;
    }
  } catch (err) {
    console.warn('[ClimaService] Falha ao buscar clima online, usando fallback:', err.message);
  }

  return DEFAULT_CLIMA;
}
