// src/components/Tutorial/ModalTutorialTela.jsx
import React, { useState, useEffect } from "react";
import ModalPortal from "../Visual Geral do Sistema/ModalPortal";
import "./tutorial.css";

export default function ModalTutorialTela({
  isOpen,
  tutorialData,
  onClose = () => {},
  onComplete = () => {},
  isWelcomeTutorial = false,
}) {
  const [currentStepIndex, setCurrentStepIndex] = useState(0);

  useEffect(() => {
    if (isOpen) {
      setCurrentStepIndex(0);
    }
  }, [isOpen]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (!isOpen) return;
      if (e.key === "Escape") {
        onClose();
      } else if (e.key === "ArrowRight") {
        handleNext();
      } else if (e.key === "ArrowLeft") {
        handlePrev();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, currentStepIndex, tutorialData]);

  if (!isOpen || !tutorialData || !tutorialData.passos || tutorialData.passos.length === 0) {
    return null;
  }

  const passos = tutorialData.passos;
  const totalPassos = passos.length;
  const currentStep = passos[currentStepIndex] || passos[0];
  const isFirst = currentStepIndex === 0;
  const isLast = currentStepIndex === totalPassos - 1;
  const progressPercent = Math.round(((currentStepIndex + 1) / totalPassos) * 100);

  const handleNext = () => {
    if (isLast) {
      onComplete();
    } else {
      setCurrentStepIndex((prev) => Math.min(prev + 1, totalPassos - 1));
    }
  };

  const handlePrev = () => {
    setCurrentStepIndex((prev) => Math.max(prev - 1, 0));
  };

  return (
    <ModalPortal>
      <div className="tutorial-modal-overlay" onClick={onClose}>
        <div
          className="tutorial-modal-card"
          onClick={(e) => e.stopPropagation()}
          role="dialog"
          aria-modal="true"
        >
          {/* Header */}
          <div className="tutorial-header">
            <div className="tutorial-header-left">
              <div className="tutorial-header-icon">
                {tutorialData.icone || "🎓"}
              </div>
              <div style={{ minWidth: 0 }}>
                <h2 className="tutorial-header-title">{tutorialData.titulo}</h2>
                <p className="tutorial-header-subtitle">
                  {tutorialData.subtitulo || "Tutorial Passo a Passo da Tela"}
                </p>
              </div>
            </div>

            <button
              type="button"
              className="tutorial-close-btn"
              onClick={onClose}
              title="Fechar Tutorial (ESC)"
              aria-label="Fechar"
            >
              ✕
            </button>
          </div>

          {/* Barra de Progresso */}
          <div className="tutorial-progress-container" title={`Progresso: ${progressPercent}%`}>
            <div
              className="tutorial-progress-bar"
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          {/* Stepper / Pílulas dos Passos */}
          {totalPassos > 1 && (
            <div className="tutorial-stepper">
              {passos.map((p, idx) => {
                const isActive = idx === currentStepIndex;
                const isCompleted = idx < currentStepIndex;
                return (
                  <button
                    key={idx}
                    type="button"
                    className={`tutorial-step-pill ${isActive ? "active" : ""} ${isCompleted ? "completed" : ""}`}
                    onClick={() => setCurrentStepIndex(idx)}
                    title={`Ir para: ${p.titulo}`}
                  >
                    <span>{isCompleted ? "✓" : p.icone || idx + 1}</span>
                    <span>Passo {idx + 1}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Corpo do Conteúdo do Passo Ativo */}
          <div className="tutorial-body">
            <div className="tutorial-step-card">
              <div className="tutorial-step-card-header">
                <span className="tutorial-step-card-icon">{currentStep.icone || "📌"}</span>
                <h3 className="tutorial-step-card-title">{currentStep.titulo}</h3>
              </div>

              {currentStep.descricao && (
                <p className="tutorial-step-card-desc">{currentStep.descricao}</p>
              )}

              {/* Lista "Como Fazer / Processo" */}
              {Array.isArray(currentStep.comoFazer) && currentStep.comoFazer.length > 0 && (
                <div className="tutorial-how-to-box">
                  <div className="tutorial-how-to-title">
                    <span>⚡</span> Como Proceder e Realizar:
                  </div>
                  <ul className="tutorial-how-to-list">
                    {currentStep.comoFazer.map((item, i) => (
                      <li key={i} className="tutorial-how-to-item">
                        <span className="tutorial-how-to-bullet">▸</span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Dica de Ouro */}
              {currentStep.dica && (
                <div className="tutorial-tip-box">
                  <span className="tutorial-tip-icon">💡</span>
                  <div>
                    <strong>Dica Importante: </strong>
                    <span>{currentStep.dica}</span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Rodapé com Navegação */}
          <div className="tutorial-footer">
            <div className="tutorial-footer-left">
              <button
                type="button"
                className="tutorial-footer-btn-skip"
                onClick={onClose}
              >
                Pular Tutorial
              </button>
            </div>

            <div className="tutorial-footer-right">
              {!isFirst && (
                <button
                  type="button"
                  className="tutorial-btn tutorial-btn-prev"
                  onClick={handlePrev}
                >
                  <span>⬅️</span>
                  <span>Anterior</span>
                </button>
              )}

              <button
                type="button"
                className={`tutorial-btn ${isLast ? "tutorial-btn-finish" : "tutorial-btn-next"}`}
                onClick={handleNext}
              >
                <span>{isLast ? "Entendido, Concluir! ✅" : "Próximo Passo ➔"}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}

