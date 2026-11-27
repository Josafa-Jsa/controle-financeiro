// src/pages/Auth/JsaLoginIntroAnimation.jsx
import React, { useEffect, useState } from "react";
import { getUser } from "../../auth/auth";
import { determinarPerfilMarcaUsuario } from "../../utils/filialUtils";
import "./JsaLoginIntroAnimation.css";

export default function JsaLoginIntroAnimation({ onComplete = () => { } }) {
  const [animationPhase, setAnimationPhase] = useState("center"); // 'center' | 'glide'
  const [fadeOutOverlay, setFadeOutOverlay] = useState(false);
  const [perfilMarca, setPerfilMarca] = useState(() => {
    try {
      const u = getUser() || JSON.parse(localStorage.getItem("user") || localStorage.getItem("currentUser") || "{}");
      return determinarPerfilMarcaUsuario(u);
    } catch {
      return {
        isBigMaster: false,
        brandName: "JSA Soluções Tecnológicas",
        brandIcon: "🚀",
        subtitulo: "Gestão Financeira, Segurança e Tecnologia",
      };
    }
  });

  useEffect(() => {
    // Determina a marca e animação estritamente conforme a filial do usuário:
    // - Filiais 1 até 7: Animação Big Master
    // - Filial Particular: Animação JSA Soluções Tecnológicas
    // - Fazendas: Animação JSA Soluções Tecnológicas (mesmo com Recursos Humanos liberado)
    try {
      const u = getUser() || JSON.parse(localStorage.getItem("user") || localStorage.getItem("currentUser") || "{}");
      const perfil = determinarPerfilMarcaUsuario(u);
      setPerfilMarca(perfil);
    } catch (_) {}

    // Fase 1: Permanece centralizado em destaque por 1.6 segundos
    const timer1 = setTimeout(() => {
      setAnimationPhase("glide"); // Inicia o deslocamento para o canto superior esquerdo
    }, 1600);

    // Fase 2: O fundo escuro se dissipa aos 2.4 segundos revelando a tela
    const timer2 = setTimeout(() => {
      setFadeOutOverlay(true);
    }, 2400);

    // Fase 3: Conclusão exata aos 3 segundos (3000ms)
    const timer3 = setTimeout(() => {
      onComplete();
    }, 3000);

    return () => {
      clearTimeout(timer1);
      clearTimeout(timer2);
      clearTimeout(timer3);
    };
  }, [onComplete]);

  /* =========================================================================================
   * TEMPORARIAMENTE COMENTADO - REVERSÃO:
   * "comente a animação Big Master, deixe somente a JSA Soluções Tecnológicas para todas as telas,
   * até que peça a reversão."
   * Quando for solicitada a reversão, basta descomentar a linha:
   * const isBigMaster = perfilMarca.isBigMaster;
   * ========================================================================================= */
  // const isBigMaster = perfilMarca.isBigMaster;
  const isBigMaster = false;

  return (
    <div className={`jsa-intro-overlay ${fadeOutOverlay ? "fade-out" : ""}`}>
      {/* Glow de fundo */}
      <div
        className="jsa-intro-glow"
        style={
          /* TEMPORARIAMENTE COMENTADO - REVERSÃO (Glow Big Master):
          isBigMaster
            ? { background: "radial-gradient(circle, rgba(0, 210, 255, 0.4) 0%, rgba(0, 0, 0, 0) 70%)" }
            : { background: "radial-gradient(circle, rgba(255, 82, 82, 0.35) 0%, rgba(0, 0, 0, 0) 70%)" }
          */
          { background: "radial-gradient(circle, rgba(255, 82, 82, 0.35) 0%, rgba(0, 0, 0, 0) 70%)" }
        }
      />

      <div
        className={`jsa-intro-brand-container ${
          animationPhase === "center" ? "state-center" : "state-top-left"
        }`}
      >
        <h1
          className="jsa-intro-title"
          style={
            /* TEMPORARIAMENTE COMENTADO - REVERSÃO (Gradiente Big Master):
            isBigMaster
              ? {
                  background: "linear-gradient(135deg, #00d2ff 0%, #3b82f6 50%, #6366f1 100%)",
                  WebkitBackgroundClip: "text",
                  WebkitTextFillColor: "transparent",
                  textShadow: "0 0 40px rgba(0, 210, 255, 0.6)",
                }
              : {
                  background: "linear-gradient(135deg, #ff4d4d 0%, #ff7373 50%, #f43f5e 100%)",
                  WebkitBackgroundClip: "text",
                  WebkitTextFillColor: "transparent",
                  textShadow: "0 0 40px rgba(255, 77, 77, 0.7)",
                }
            */
            {
              background: "linear-gradient(135deg, #ff4d4d 0%, #ff7373 50%, #f43f5e 100%)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              textShadow: "0 0 40px rgba(255, 77, 77, 0.7)",
            }
          }
        >
          {/* TEMPORARIAMENTE COMENTADO - REVERSÃO (Animação Big Master):
          {isBigMaster ? (
            <>
              <span>🛒</span> Big Master
            </>
          ) : (
            <>
              <span>🚀</span> JSA Soluções Tecnológicas
            </>
          )}
          */}
          <>
            <span>🚀</span> JSA Soluções Tecnológicas
          </>
        </h1>

        <div className={`jsa-intro-subtitle ${animationPhase !== "center" ? "hide" : ""}`}>
          {/* TEMPORARIAMENTE COMENTADO - REVERSÃO:
          {isBigMaster ? "Supermercados" : perfilMarca.subtitulo || "Gestão Financeira, Segurança e Tecnologia"}
          */}
          Gestão Financeira, Segurança e Tecnologia
        </div>
      </div>
    </div>
  );
}
