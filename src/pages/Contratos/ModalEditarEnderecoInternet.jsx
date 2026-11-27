// src/components/Modais/ModalEditarEnderecoInternet.jsx
import React, { useState, useEffect } from 'react';
import '../../components/Visual Geral do Sistema/modal.css';

export default function ModalEditarEnderecoInternet({
  isOpen,
  onClose,
  onSave,
  contrato,
}) {
  const [endereco, setEndereco] = useState('');
  const [bairro, setBairro] = useState('');
  const [cidade, setCidade] = useState('');
  const [complemento, setComplemento] = useState('');
  const [telefone, setTelefone] = useState('');

  useEffect(() => {
    if (isOpen && contrato) {
      setEndereco(contrato.endereco || '');
      setBairro(contrato.bairro || '');
      setCidade(contrato.cidade || 'Cuiabá - MT');
      setComplemento(contrato.complemento || '');
      setTelefone(contrato.telefone || '');
    }
  }, [isOpen, contrato]);

  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === 'Escape' && isOpen) onClose?.();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  if (!isOpen || !contrato) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!endereco.trim()) return;

    onSave?.({
      ...contrato,
      endereco: endereco.trim(),
      bairro: bairro.trim(),
      cidade: cidade.trim(),
      complemento: complemento.trim(),
      telefone: telefone.trim(),
      updatedAt: new Date().toISOString(),
    });
    onClose?.();
  };

  return (
    <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '480px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px', borderBottom: '1px solid #1e293b', paddingBottom: '12px' }}>
          <div style={{ width: '40px', height: '40px', borderRadius: '8px', background: 'rgba(16, 185, 129, 0.2)', color: '#34d399', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '20px' }}>
            📍
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.2rem', color: '#f8fafc' }}>Editar Endereço de Instalação</h2>
            <span style={{ fontSize: '12px', color: '#94a3b8' }}>
              Cliente: {contrato.nome} ({contrato.cpf || 'Sem CPF'})
            </span>
          </div>
        </div>

        <form className="modal-form" onSubmit={handleSubmit}>
          <div className="form-row">
            <label className="required">📍 Logradouro / Rua e Número:</label>
            <input
              type="text"
              required
              autoFocus
              value={endereco}
              onChange={(e) => setEndereco(e.target.value)}
              placeholder="Ex: Av. Brasil, nº 1234"
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <div className="form-row">
              <label>Bairro:</label>
              <input
                type="text"
                value={bairro}
                onChange={(e) => setBairro(e.target.value)}
                placeholder="Ex: Centro"
              />
            </div>

            <div className="form-row">
              <label>Cidade / UF:</label>
              <input
                type="text"
                value={cidade}
                onChange={(e) => setCidade(e.target.value)}
                placeholder="Ex: Cuiabá - MT"
              />
            </div>
          </div>

          <div className="form-row">
            <label>Complemento / Ponto de Referência:</label>
            <input
              type="text"
              value={complemento}
              onChange={(e) => setComplemento(e.target.value)}
              placeholder="Ex: Apto 204, Próximo ao mercado..."
            />
          </div>

          <div className="form-row">
            <label>📞 Telefone / WhatsApp de Contato no Local:</label>
            <input
              type="text"
              value={telefone}
              onChange={(e) => setTelefone(e.target.value)}
              placeholder="(65) 99999-9999"
            />
          </div>

          <div className="modal-actions" style={{ marginTop: '20px' }}>
            <button
              type="button"
              className="btn-cancel"
              onClick={onClose}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="btn-save"
              style={{ background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)', borderColor: '#34d399' }}
            >
              📍 Atualizar Endereço
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
