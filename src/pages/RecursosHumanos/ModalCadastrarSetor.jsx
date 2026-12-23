import ModalPortal from '../../components/Visual Geral do Sistema/ModalPortal.jsx';
// src/components/Modais/ModalCadastrarSetor.jsx
import React, { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import '../../components/Visual Geral do Sistema/modal.css';

const CORES_DISPONIVEIS = [
  '#0284c7', // Azul Sky
  '#10b981', // Verde Esmeralda
  '#8b5cf6', // Roxo Violeta
  '#ef4444', // Vermelho Coral
  '#f59e0b', // Âmbar Dourado
  '#ec4899', // Rosa
  '#14b8a6', // Turquesa
  '#64748b', // Slate
];

export default function ModalCadastrarSetor({
  isOpen,
  onClose,
  onSalvar,
  setorEdicao = null,
}) {
  const [formData, setFormData] = useState({
    nome: '',
    sigla: '',
    gestor: '',
    ramal: '',
    cor: '#0284c7',
    status: 'Ativo',
    descricao: '',
  });

  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (setorEdicao) {
      setFormData({
        nome: setorEdicao.nome || '',
        sigla: setorEdicao.sigla || '',
        gestor: setorEdicao.gestor || '',
        ramal: setorEdicao.ramal || '',
        cor: setorEdicao.cor || '#0284c7',
        status: setorEdicao.status || 'Ativo',
        descricao: setorEdicao.descricao || '',
      });
    } else {
      setFormData({
        nome: '',
        sigla: '',
        gestor: '',
        ramal: '',
        cor: '#0284c7',
        status: 'Ativo',
        descricao: '',
      });
    }
  }, [setorEdicao, isOpen]);

  if (!isOpen) return null;

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.nome.trim()) {
      toast.warn('Por favor, informe o nome do setor.');
      return;
    }

    setSalvando(true);
    try {
      await onSalvar({
        ...(setorEdicao ? { id: setorEdicao.id } : {}),
        ...formData,
      });
      toast.success(setorEdicao ? 'Setor atualizado com sucesso!' : 'Setor cadastrado com sucesso!');
      onClose();
    } catch (err) {
      toast.error('Erro ao salvar setor: ' + (err.message || 'Erro inesperado'));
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
          boxShadow: '0 10px 40px rgba(0, 0, 0, 0.7), 0 0 20px rgba(2, 132, 199, 0.25)',
          borderRadius: '14px',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {/* CABEÇALHO */}
        <div
          style={{
            background: 'linear-gradient(135deg, #0c4a6e 0%, #0f172a 100%)',
            padding: '16px 20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: '1px solid #0284c7',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontSize: '26px' }}>🏢</span>
            <div>
              <h2 style={{ margin: 0, color: '#ffffff', fontSize: '18px', fontWeight: 800 }}>
                {setorEdicao ? 'Editar Setor' : 'Cadastrar Novo Setor'}
              </h2>
              <span style={{ color: '#bae6fd', fontSize: '12px' }}>
                Organograma • Big Master Supermercados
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
          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '14px', marginBottom: '14px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '12.5px', color: '#cbd5e1', marginBottom: '5px', fontWeight: 600 }}>
                Nome do Setor / Departamento *
              </label>
              <input
                type="text"
                name="nome"
                value={formData.nome}
                onChange={handleChange}
                placeholder="Ex: Açougue, Hortifruti, Caixa..."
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

            <div>
              <label style={{ display: 'block', fontSize: '12.5px', color: '#cbd5e1', marginBottom: '5px', fontWeight: 600 }}>
                Sigla / Código
              </label>
              <input
                type="text"
                name="sigla"
                value={formData.sigla}
                onChange={(e) => setFormData((prev) => ({ ...prev, sigla: e.target.value.toUpperCase() }))}
                placeholder="Ex: ACQ, HRT"
                maxLength="6"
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
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '14px', marginBottom: '14px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '12.5px', color: '#cbd5e1', marginBottom: '5px', fontWeight: 600 }}>
                Gestor / Encarregado Responsável
              </label>
              <input
                type="text"
                name="gestor"
                value={formData.gestor}
                onChange={handleChange}
                placeholder="Ex: Roberto Mendes"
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
                Ramal Interno
              </label>
              <input
                type="text"
                name="ramal"
                value={formData.ramal}
                onChange={handleChange}
                placeholder="Ex: 104"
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
          </div>

          {/* Cor e Status */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', marginBottom: '14px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '12.5px', color: '#cbd5e1', marginBottom: '5px', fontWeight: 600 }}>
                Cor de Identificação
              </label>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginTop: '6px' }}>
                {CORES_DISPONIVEIS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setFormData((prev) => ({ ...prev, cor: c }))}
                    style={{
                      width: '26px',
                      height: '26px',
                      borderRadius: '50%',
                      background: c,
                      border: formData.cor === c ? '2.5px solid #ffffff' : '1px solid rgba(255,255,255,0.2)',
                      cursor: 'pointer',
                      boxShadow: formData.cor === c ? `0 0 10px ${c}` : 'none',
                      transition: 'all 0.2s',
                    }}
                  />
                ))}
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12.5px', color: '#cbd5e1', marginBottom: '5px', fontWeight: 600 }}>
                Status do Setor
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
              Descrição das Atividades do Setor
            </label>
            <textarea
              name="descricao"
              value={formData.descricao}
              onChange={handleChange}
              rows="3"
              placeholder="Descreva as responsabilidades e atribuições deste setor..."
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
                background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                border: '1px solid #38bdf8',
                color: '#ffffff',
                padding: '9px 22px',
                borderRadius: '8px',
                fontSize: '13px',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                boxShadow: '0 4px 14px rgba(2, 132, 199, 0.4)',
              }}
            >
              <span>💾</span>
              {salvando ? 'Salvando...' : setorEdicao ? 'Atualizar Setor' : 'Cadastrar Setor'}
            </button>
          </div>
        </form>
      </div>
    </div>
    </ModalPortal>
  );
}
