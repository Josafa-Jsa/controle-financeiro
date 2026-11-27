// src/components/Visual/ContainerClimaGlobal.jsx
import React, { useState, useEffect } from 'react';
import { buscarClimaTangara } from '../../services/climaService';
import './containerClimaGlobal.css';

export default function ContainerClimaGlobal() {
  const [horaAoVivo, setHoraAoVivo] = useState(new Date());

  const [clima, setClima] = useState({
    cidade: 'Tangará da Serra - MT',
    temperatura: 31,
    condicao: 'Céu Limpo',
    icone: '☀️',
    umidade: 54,
    sensacao: 34,
  });

  useEffect(() => {
    // 1. Relógio ao vivo atualizado a cada segundo
    const clockTimer = setInterval(() => {
      setHoraAoVivo(new Date());
    }, 1000);

    // 2. Consulta clima de Tangará da Serra - MT
    const carregarClima = async () => {
      try {
        const dados = await buscarClimaTangara();
        if (dados) setClima(dados);
      } catch (e) {}
    };
    carregarClima();
    const climaTimer = setInterval(carregarClima, 10 * 60 * 1000);

    // (Cotações de Dólar e Euro pausadas a pedido do usuário)

    return () => {
      clearInterval(clockTimer);
      clearInterval(climaTimer);
    };
  }, []);

  const horaFormatada = horaAoVivo.toLocaleTimeString('pt-BR');
  const dataFormatada = horaAoVivo.toLocaleDateString('pt-BR', {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
  });

  return (
    <div className="topbar-center-ticker" aria-label="Painel Central de Horário e Clima">
      {/* 1. CLIMA TANGARÁ DA SERRA */}
      <div className="ticker-section ticker-clima" title={`Tangará da Serra - MT: ${clima.condicao} • Sensação: ${clima.sensacao || 34}°C`}>
        <span className="ticker-clima-icon">{clima.icone || '☀️'}</span>
        <span className="ticker-clima-temp">
          {clima.temperatura !== undefined && clima.temperatura !== null ? `${clima.temperatura}°C` : '31°C'}
        </span>
        <span className="ticker-clima-city">Tangará</span>
      </div>

      <div className="ticker-separator" />

      {/* 2. RELÓGIO AO VIVO & DATA */}
      <div className="ticker-section ticker-datetime">
        <span className="ticker-time">
          🕒 <strong className="ticker-time-val">{horaFormatada}</strong>
        </span>
        <span className="ticker-date">📅 {dataFormatada}</span>
      </div>
    </div>
  );
}
