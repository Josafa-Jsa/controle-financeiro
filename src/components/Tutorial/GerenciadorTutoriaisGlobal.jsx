// src/components/Tutorial/GerenciadorTutoriaisGlobal.jsx
import React, { useState, useEffect } from "react";
import { useLocation } from "react-router-dom";
import {
  TUTORIAL_BOAS_VINDAS_GERAL,
  obterTutorialPorRota,
} from "../../data/tutoriaisData";
import ModalTutorialTela from "./ModalTutorialTela";

/**
 * Gerenciador Global de Tutoriais
 * 
 * Regra: Os tutoriais NÃO abrem mais automaticamente ao carregar ou navegar pelas telas.
 * Eles são disparados EXCLUSIVAMENTE quando o usuário clica no botão "🎓 Tutorial"
 * (no topo do Navbar desktop, no topo mobile ou na barra inferior).
 */
export default function GerenciadorTutoriaisGlobal() {
  const location = useLocation();
  const [modalAberto, setModalAberto] = useState(false);
  const [tutorialAtivo, setTutorialAtivo] = useState(null);
  const [isWelcomeActive, setIsWelcomeActive] = useState(false);

  // Fecha qualquer modal de tutorial caso o usuário mude de rota
  useEffect(() => {
    setModalAberto(false);
  }, [location.pathname]);

  // Listener para abertura EXCLUSIVAMENTE MANUAL via clique no botão "🎓 Tutorial"
  useEffect(() => {
    const handleAbrirTutorialManual = (e) => {
      const pathname = location.pathname;

      // Não abre tutorial se estiver em telas de login / autenticação
      const isAuth =
        pathname.startsWith("/login") ||
        pathname.startsWith("/register") ||
        pathname.startsWith("/forgot") ||
        pathname.startsWith("/reset-password") ||
        pathname.startsWith("/completar-cadastro") ||
        pathname.startsWith("/admissao");

      if (isAuth) {
        return;
      }

      const customScreen = e?.detail?.screenKey;
      let tut = null;

      if (customScreen === "boas-vindas") {
        tut = TUTORIAL_BOAS_VINDAS_GERAL;
        setIsWelcomeActive(true);
      } else {
        tut = obterTutorialPorRota(pathname);
        setIsWelcomeActive(false);
      }

      // Se a tela atual não tiver um tutorial específico mapeado, usa o tutorial geral do sistema
      if (!tut) {
        tut = TUTORIAL_BOAS_VINDAS_GERAL;
        setIsWelcomeActive(true);
      }

      if (tut) {
        setTutorialAtivo(tut);
        setModalAberto(true);
      }
    };

    const handleReiniciarTutoriais = () => {
      setIsWelcomeActive(true);
      setTutorialAtivo(TUTORIAL_BOAS_VINDAS_GERAL);
      setModalAberto(true);
    };

    window.addEventListener("abrir_tutorial_tela", handleAbrirTutorialManual);
    window.addEventListener("reiniciar_todos_tutoriais", handleReiniciarTutoriais);

    return () => {
      window.removeEventListener("abrir_tutorial_tela", handleAbrirTutorialManual);
      window.removeEventListener("reiniciar_todos_tutoriais", handleReiniciarTutoriais);
    };
  }, [location.pathname]);

  const handleClose = () => {
    setModalAberto(false);
  };

  const handleComplete = () => {
    setModalAberto(false);
  };

  return (
    <ModalTutorialTela
      isOpen={modalAberto}
      tutorialData={tutorialAtivo}
      onClose={handleClose}
      onComplete={handleComplete}
      isWelcomeTutorial={isWelcomeActive}
    />
  );
}
