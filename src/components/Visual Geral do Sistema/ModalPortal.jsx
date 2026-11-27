import React from 'react';
import { createPortal } from 'react-dom';

/**
 * Componente Portal para garantir que qualquer modal seja renderizado
 * diretamente no elemento <body> do documento, ficando completamente
 * imune a transforms, overflows, margens ou offsets de containers pais.
 */
export default function ModalPortal({ children }) {
  if (typeof document === 'undefined') {
    return <>{children}</>;
  }
  return createPortal(children, document.body);
}
