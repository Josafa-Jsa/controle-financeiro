import ModalPortal from '../../components/Visual Geral do Sistema/ModalPortal.jsx';
// src/components/Modais/ModalCadastrarCargo.jsx
import React, { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import '../../components/Visual Geral do Sistema/modal.css';

const NIVEIS_HIERARQUICOS = [
  'Operacional',
  'Técnico',
  'Liderança',
  'Gestão',
  'Diretoria',
];

const CARGAS_HORARIAS = [
  '40h Semanais (Escala 5x2)',
  '36h Semanais (Escala 5x2)',
  '30h Semanais (Escala 5x2)',
  '20h Semanais',
  '44h Semanais (Legado)',
];

export default function ModalCadastrarCargo({
  isOpen,
  onClose,
  onSalvar,
  cargoEdicao = null,
}) {
  const [formData, setFormData] = useState({
    nome: '',
    nivel: 'Operacional',
    cargaHoraria: '40h Semanais (Escala 5x2)',
    salarioBase: '',
    requisitos: '',
    status: 'Ativo',
  });

  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (cargoEdicao) {
      setFormData({
        nome: cargoEdicao.nome || '',
        nivel: cargoEdicao.nivel || 'Operacional',
        cargaHoraria: cargoEdicao.cargaHoraria || '40h Semanais (Escala 5x2)',
        salarioBase: cargoEdicao.salarioBase || '',
        requisitos: cargoEdicao.requisitos || '',
        status: cargoEdicao.status || 'Ativo',
      });
    } else {
      setFormData({
        nome: '',
        nivel: 'Operacional',
        cargaHoraria: '40h Semanais (Escala 5x2)',
        salarioBase: '',
        requisitos: '',
        status: 'Ativo',
      });
    }
  }, [cargoEdicao, isOpen]);

  if (!isOpen) return null;

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.nome.trim()) {
      toast.warn('Por favor, informe o nome do cargo.');
      return;
    }

    setSalvando(true);
    try {
      await onSalvar({
        ...(cargoEdicao ? { id: cargoEdicao.id } : {}),
        ...formData,
      });
      toast.success(cargoEdicao ? 'Cargo atualizado com sucesso!' : 'Cargo cadastrado com sucesso!');
      onClose();
    } catch (err) {
      toast.error('Erro ao salvar cargo: ' + (err.message || 'Erro inesperado'));
    } finally {
      setSalvando(false);
    }
  };

  return (
    <ModalPortal>
    <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true">
      <div
        className="modal-box modal-md rh-modal-fit"
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: '560px',
          background: '#0f172a',
          border: '1px solid #1e293b',
          boxShadow: '0 10px 40px rgba(0, 0, 0, 0.7), 0 0 20px rgba(245, 158, 11, 0.25)',
          borderRadius: '14px',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {/* CABEÇALHO */}
        <div
          style={{
            background: 'linear-gradient(135deg, #451a03 0%, #0f172a 100%)',
            padding: '16px 20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: '1px solid #d97706',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontSize: '26px' }}>💼</span>
            <div>
              <h2 style={{ margin: 0, color: '#ffffff', fontSize: '18px', fontWeight: 800 }}>
                {cargoEdicao ? 'Editar Cargo' : 'Cadastrar Novo Cargo'}
              </h2>
              <span style={{ color: '#fde68a', fontSize: '12px' }}>
                Níveis & Hierarquia • Big Master Supermercados
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{
              background: 'rgba(0, 0, 0, 0.25)',
              border: 'none',
              color: '#ffffff',
              width: '32px',
              height: '32px',
              borderRadius: '8px',
              cursor: 'pointer',
              fontSize: '16px',
              fontWeight: 'bold',
            }}
          >
            ✕
          </button>
        </div>

        {/* FORMULÁRIO */}
        <form onSubmit={handleSubmit} style={{ padding: '20px 24px' }}>
          <div style={{ marginBottom: '14px' }}>
            <label style={{ display: 'block', fontSize: '12.5px', color: '#cbd5e1', marginBottom: '5px', fontWeight: 600 }}>
              Nome do Cargo *
            </label>
            <input
              type="text"
              name="nome"
              value={formData.nome}
              onChange={handleChange}
              placeholder="Ex: Operacional, Encarregado de Setor, Gerente..."
              required
              style={{
                width: '100%',
                padding: '9px 12px',
                borderRadius: '8px',
                background: '#1e293b',
                border: '1px solid #334155',
                color: '#f8fafc',
                fontSize: '13px',
              }}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', marginBottom: '14px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '12.5px', color: '#cbd5e1', marginBottom: '5px', fontWeight: 600 }}>
                Nível Hierárquico
              </label>
              <select
                name="nivel"
                value={formData.nivel}
                onChange={handleChange}
                style={{
                  width: '100%',
                  padding: '9px 12px',
                  borderRadius: '8px',
                  background: '#1e293b',
                  border: '1px solid #334155',
                  color: '#f8fafc',
                  fontSize: '13px',
                }}
              >
                {NIVEIS_HIERARQUICOS.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12.5px', color: '#cbd5e1', marginBottom: '5px', fontWeight: 600 }}>
                Carga Horária Semanal
              </label>
              <select
                name="cargaHoraria"
                value={formData.cargaHoraria}
                onChange={handleChange}
                style={{
                  width: '100%',
                  padding: '9px 12px',
                  borderRadius: '8px',
                  background: '#1e293b',
                  border: '1px solid #334155',
                  color: '#f8fafc',
                  fontSize: '13px',
                }}
              >
                {CARGAS_HORARIAS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', marginBottom: '14px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '12.5px', color: '#cbd5e1', marginBottom: '5px', fontWeight: 600 }}>
                Piso Salarial Estimado (R$)
              </label>
              <input
                type="number"
                step="0.01"
                name="salarioBase"
                value={formData.salarioBase}
                onChange={handleChange}
                placeholder="Ex: 2400.00"
                style={{
                  width: '100%',
                  padding: '9px 12px',
                  borderRadius: '8px',
                  background: '#1e293b',
                  border: '1px solid #334155',
                  color: '#f8fafc',
                  fontSize: '13px',
                }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12.5px', color: '#cbd5e1', marginBottom: '5px', fontWeight: 600 }}>
                Status
              </label>
              <select
                name="status"
                value={formData.status}
                onChange={handleChange}
                style={{
                  width: '100%',
                  padding: '9px 12px',
                  borderRadius: '8px',
                  background: '#1e293b',
                  border: '1px solid #334155',
                  color: '#f8fafc',
                  fontSize: '13px',
                }}
              >
                <option value="Ativo">Ativo</option>
                <option value="Inativo">Inativo</option>
              </select>
            </div>
          </div>

          <div style={{ marginBottom: '14px' }}>
            <label style={{ display: 'block', fontSize: '12.5px', color: '#cbd5e1', marginBottom: '5px', fontWeight: 600 }}>
              Requisitos / Perfil Desejado
            </label>
            <textarea
              name="requisitos"
              value={formData.requisitos}
              onChange={handleChange}
              rows="3"
              placeholder="Experiência prévia, competências de liderança, certificações necessárias..."
              style={{
                width: '100%',
                padding: '9px 12px',
                borderRadius: '8px',
                background: '#1e293b',
                border: '1px solid #334155',
                color: '#f8fafc',
                fontSize: '13px',
                resize: 'vertical',
              }}
            />
          </div>

          {/* RODAPÉ */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'flex-end',
              gap: '10px',
              marginTop: '18px',
              paddingTop: '16px',
              borderTop: '1px solid #1e293b',
            }}
          >
            <button
              type="button"
              onClick={onClose}
              disabled={salvando}
              style={{
                background: '#1e293b',
                border: '1px solid #475569',
                color: '#cbd5e1',
                padding: '9px 18px',
                borderRadius: '8px',
                fontSize: '13px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={salvando}
              style={{
                background: 'linear-gradient(135deg, #d97706 0%, #b45309 100%)',
                border: '1px solid #d97706',
                color: '#ffffff',
                padding: '9px 22px',
                borderRadius: '8px',
                fontSize: '13px',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                boxShadow: '0 4px 14px rgba(245, 158, 11, 0.4)',
              }}
            >
              <span>💾</span>
              {salvando ? 'Salvando...' : cargoEdicao ? 'Atualizar Cargo' : 'Cadastrar Cargo'}
            </button>
          </div>
        </form>
      </div>
    </div>
    </ModalPortal>
  );
}
