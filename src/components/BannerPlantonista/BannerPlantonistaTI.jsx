// src/components/BannerPlantonista/BannerPlantonistaTI.jsx
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { detectarFeriadoHoje } from '../../utils/calendarioFeriados';
import './BannerPlantonistaTI.css';

/**
 * Função utilitária que valida se o plantonista de T.I deve estar ativo hoje:
 * - Todos os sábados (dia 6)
 * - Todos os domingos (dia 0)
 * - Feriados e pontos facultativos oficiais
 */
export function isPlantonistaAtivoHoje(dataReferencia = new Date()) {
  try {
    // Permite forçar via query param (?plantonista=1) para testes rápidos
    if (typeof window !== 'undefined') {
      const sp = new URLSearchParams(window.location.search);
      if (sp.get('plantonista') === '1' || sp.get('testePlantonista') === 'true') {
        return true;
      }
      if (localStorage.getItem('jsa_force_show_plantonista') === 'true') {
        return true;
      }
    }
  } catch (_) { }

  const d = new Date(dataReferencia);
  const diaSemana = d.getDay(); // 0 = Domingo, 6 = Sábado

  // Sábados e Domingos
  if (diaSemana === 0 || diaSemana === 6) {
    return true;
  }

  // Feriados Nacionais, Municipais ou Pontos Facultativos
  const feriadoInfo = detectarFeriadoHoje(d);
  if (feriadoInfo && feriadoInfo.isFeriado) {
    return true;
  }

  return false;
}

/**
 * Retorna o motivo do plantão (ex: "Sábado", "Domingo", ou nome do feriado)
 */
export function obterMotivoPlantaoHoje(dataReferencia = new Date()) {
  const d = new Date(dataReferencia);
  const diaSemana = d.getDay();
  if (diaSemana === 0) return 'Domingo';
  if (diaSemana === 6) return 'Sábado';
  const feriadoInfo = detectarFeriadoHoje(d);
  if (feriadoInfo && feriadoInfo.isFeriado) {
    return feriadoInfo.nome || 'Feriado / Ponto Facultativo';
  }
  return 'Fim de Semana / Plantão T.I';
}

export default function BannerPlantonistaTI({ forceShow = false, className = '' }) {
  const navigate = useNavigate();
  const [ativo, setAtivo] = useState(() => forceShow || isPlantonistaAtivoHoje());
  const [motivo, setMotivo] = useState(() => obterMotivoPlantaoHoje());

  useEffect(() => {
    const checar = () => {
      const isAtivo = forceShow || isPlantonistaAtivoHoje();
      setAtivo(isAtivo);
      if (isAtivo) {
        setMotivo(obterMotivoPlantaoHoje());
      }
    };
    checar();

    // Reavalia a cada minuto caso a virada do dia aconteça com a tela aberta
    const interval = setInterval(checar, 60000);
    return () => clearInterval(interval);
  }, [forceShow]);

  if (!ativo) {
    return null;
  }

  const telefoneNumero = '5565984027342';
  const mensagemWhatsApp = encodeURIComponent(
    `Olá, Josafá! Estou no sistema JSA (${motivo}) e preciso de suporte de plantão de T.I.`
  );
  const linkWhatsApp = `https://wa.me/${telefoneNumero}?text=${mensagemWhatsApp}`;

  const handleAbrirWhatsApp = (e) => {
    e?.preventDefault();
    // Redireciona para a tela do WhatsApp do próprio sistema JSA
    navigate('/whatsapp');
  };

  return (
    <aside
      className={`banner-plantonista-ti-container ${className}`}
      role="complementary"
      aria-label="Plantonista de T.I ativo hoje"
    >
      <div className="banner-plantonista-left">
        {/* Ícone de Escudo de Proteção com Check */}
        <div className="banner-plantonista-badge-icon" title="Suporte de T.I ativo para plantão">
          <svg
            className="banner-plantonista-shield-svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
            <path d="M9 12l2 2 4-4" />
          </svg>
        </div>

        {/* Informações do Plantonista */}
        <div className="banner-plantonista-info">
          <div className="banner-plantonista-tag">
            <span className="banner-plantonista-dot"></span>
            PLANTONISTA T.I ATIVO HOJE
          </div>
          <h4 className="banner-plantonista-nome">JOSAFÁ DA SILVA SANTOS</h4>
          <span className="banner-plantonista-contato">
            Contato direto: (65) 98402-7342
          </span>
        </div>
      </div>

      {/* Botão de Contato Rápido via WhatsApp do Sistema */}
      <div className="banner-plantonista-right">
        <button
          type="button"
          onClick={handleAbrirWhatsApp}
          className="banner-plantonista-btn-whatsapp"
          title="Falar imediatamente com o Plantonista de T.I no WhatsApp do sistema"
        >
          {/* Ícone WhatsApp */}
          <svg
            className="banner-plantonista-btn-icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
          </svg>
          <span>Contatar no WhatsApp</span>
        </button>
      </div>
    </aside>
  );
}
