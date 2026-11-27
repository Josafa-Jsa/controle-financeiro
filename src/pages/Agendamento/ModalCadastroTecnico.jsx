// src/components/Modais/ModalCadastroTecnico.jsx
import React, { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import {
  ESPECIALIDADES_TECNICOS,
  STATUS_TECNICOS,
  salvarTecnico,
} from '../../services/tecnicoService';

const FILIAIS_BASE = [
  'Todas as Filiais',
  'Filial 1',
  'Filial 2',
  'Filial 3',
  'Filial 4',
  'Filial 5',
  'Filial 6',
  'Filial 7',
  'Matriz / Central TI',
];

const formatTelefone = (value) => {
  const digits = String(value || '').replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 2) return digits ? `(${digits}` : '';
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7, 11)}`;
};

const formatCPF = (value) => {
  const digits = String(value || '').replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 3)}.${digits.slice(3)}`;
  if (digits.length <= 9) return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9, 11)}`;
};

export default function ModalCadastroTecnico({
  isOpen,
  onClose,
  tecnicoParaEditar = null,
  onSaveSuccess = null,
}) {
  const isEditing = Boolean(tecnicoParaEditar);

  const [nome, setNome] = useState('');
  const [especialidade, setEspecialidade] = useState(ESPECIALIDADES_TECNICOS[0]);
  const [especialidadeCustom, setEspecialidadeCustom] = useState('');
  const [telefone, setTelefone] = useState('');
  const [email, setEmail] = useState('');
  const [cpf, setCpf] = useState('');
  const [status, setStatus] = useState('Ativo');
  const [filial, setFilial] = useState('Todas as Filiais');
  const [observacoes, setObservacoes] = useState('');
  const [foto, setFoto] = useState(null);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (isOpen) {
      if (tecnicoParaEditar) {
        setNome(tecnicoParaEditar.nome || '');
        if (ESPECIALIDADES_TECNICOS.includes(tecnicoParaEditar.especialidade)) {
          setEspecialidade(tecnicoParaEditar.especialidade);
          setEspecialidadeCustom('');
        } else {
          setEspecialidade('Outra');
          setEspecialidadeCustom(tecnicoParaEditar.especialidade || '');
        }
        setTelefone(formatTelefone(tecnicoParaEditar.telefone || ''));
        setEmail(tecnicoParaEditar.email || '');
        setCpf(formatCPF(tecnicoParaEditar.cpf || ''));
        setStatus(tecnicoParaEditar.status || 'Ativo');
        setFilial(tecnicoParaEditar.filial || 'Todas as Filiais');
        setObservacoes(tecnicoParaEditar.observacoes || '');
        setFoto(tecnicoParaEditar.foto || null);
      } else {
        setNome('');
        setEspecialidade(ESPECIALIDADES_TECNICOS[0]);
        setEspecialidadeCustom('');
        setTelefone('');
        setEmail('');
        setCpf('');
        setStatus('Ativo');
        setFilial('Todas as Filiais');
        setObservacoes('');
        setFoto(null);
      }
    }
  }, [isOpen, tecnicoParaEditar]);

  if (!isOpen) return null;

  const handleFotoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast.error('Por favor, selecione um arquivo de imagem válido.');
      return;
    }

    if (file.size > 8 * 1024 * 1024) {
      toast.error('A imagem não pode ultrapassar 8MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setFoto(reader.result);
      toast.success('Foto carregada!');
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!nome.trim()) {
      toast.warn('Informe o nome completo do técnico.');
      return;
    }

    const especialidadeFinal =
      especialidade === 'Outra' ? (especialidadeCustom.trim() || 'Técnico Especialista') : especialidade;

    const payload = {
      ...(tecnicoParaEditar?.id ? { id: tecnicoParaEditar.id } : {}),
      nome: nome.trim(),
      especialidade: especialidadeFinal,
      telefone: telefone.trim(),
      email: email.trim(),
      cpf: cpf.trim(),
      status,
      filial,
      observacoes: observacoes.trim(),
      foto,
    };

    setSalvando(true);
    try {
      const salvo = await salvarTecnico(payload);
      toast.success(
        isEditing
          ? `Técnico "${salvo.nome}" atualizado com sucesso!`
          : `Técnico "${salvo.nome}" cadastrado com sucesso!`
      );
      if (onSaveSuccess) {
        onSaveSuccess(salvo);
      }
      onClose();
    } catch (err) {
      console.error(err);
      toast.error('Erro ao salvar técnico.');
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div className="agd-modal-backdrop" onClick={onClose}>
      <div
        className="agd-modal-container"
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: '640px' }}
      >
        <div className="agd-modal-header">
          <h2>
            <span>👨‍🔧 {isEditing ? 'Editar Técnico' : 'Cadastrar Novo Técnico'}</span>
          </h2>
          <button type="button" className="agd-modal-close" onClick={onClose} title="Fechar">
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="agd-modal-body">
          <div className="agd-form-grid">
            {/* Foto / Avatar do Técnico */}
            <div className="agd-form-group col-span-2" style={{ display: 'flex', alignItems: 'center', gap: '16px', background: 'rgba(30, 41, 59, 0.4)', padding: '12px', borderRadius: '8px' }}>
              <div
                style={{
                  width: '74px',
                  height: '74px',
                  borderRadius: '50%',
                  background: 'rgba(15, 23, 42, 0.8)',
                  border: '2px dashed rgba(56, 189, 248, 0.5)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  overflow: 'hidden',
                  flexShrink: 0,
                }}
              >
                {foto ? (
                  <img
                    src={foto}
                    alt="Foto Técnico"
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                ) : (
                  <span style={{ fontSize: '1.8rem', color: '#94a3b8' }}>👤</span>
                )}
              </div>

              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <span style={{ fontSize: '0.86rem', fontWeight: 600, color: '#f8fafc' }}>
                  Foto do Técnico (Crachá / Perfil)
                </span>
                <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                  Anexe uma foto nítida para identificação rápida nas ordens de serviço.
                </span>
                <div style={{ display: 'flex', gap: '8px', marginTop: '2px' }}>
                  <label
                    style={{
                      background: 'rgba(56, 189, 248, 0.15)',
                      border: '1px solid rgba(56, 189, 248, 0.4)',
                      color: '#38bdf8',
                      padding: '4px 10px',
                      borderRadius: '6px',
                      fontSize: '0.78rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    📷 {foto ? 'Trocar Foto' : 'Adicionar Foto'}
                    <input
                      type="file"
                      accept="image/*"
                      style={{ display: 'none' }}
                      onChange={handleFotoUpload}
                    />
                  </label>
                  {foto && (
                    <button
                      type="button"
                      onClick={() => setFoto(null)}
                      style={{
                        background: 'rgba(239, 68, 68, 0.15)',
                        border: '1px solid rgba(239, 68, 68, 0.3)',
                        color: '#f87171',
                        padding: '4px 10px',
                        borderRadius: '6px',
                        fontSize: '0.78rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      Remover
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Nome Completo */}
            <div className="agd-form-group col-span-2">
              <label className="agd-form-label">
                Nome Completo do Técnico <span className="req">*</span>
              </label>
              <input
                type="text"
                className="agd-form-input"
                placeholder="Ex: Carlos Eduardo Santos"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                required
                autoFocus
              />
            </div>

            {/* Especialidade / Área */}
            <div className="agd-form-group">
              <label className="agd-form-label">
                Especialidade Principal <span className="req">*</span>
              </label>
              <select
                className="agd-form-select"
                value={especialidade}
                onChange={(e) => setEspecialidade(e.target.value)}
              >
                {ESPECIALIDADES_TECNICOS.map((esp) => (
                  <option key={esp} value={esp}>
                    {esp}
                  </option>
                ))}
                <option value="Outra">Outra Especialidade...</option>
              </select>
            </div>

            {/* Status */}
            <div className="agd-form-group">
              <label className="agd-form-label">
                Status Operacional <span className="req">*</span>
              </label>
              <select
                className="agd-form-select"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                {STATUS_TECNICOS.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            {/* Especialidade Customizada */}
            {especialidade === 'Outra' && (
              <div className="agd-form-group col-span-2">
                <label className="agd-form-label">Descreva a Especialidade</label>
                <input
                  type="text"
                  className="agd-form-input"
                  placeholder="Ex: Especialista em Nobreaks e Geradores"
                  value={especialidadeCustom}
                  onChange={(e) => setEspecialidadeCustom(e.target.value)}
                />
              </div>
            )}

            {/* Telefone / WhatsApp */}
            <div className="agd-form-group">
              <label className="agd-form-label">Telefone / WhatsApp</label>
              <input
                type="text"
                className="agd-form-input"
                placeholder="(11) 98888-7777"
                value={telefone}
                onChange={(e) => setTelefone(formatTelefone(e.target.value))}
              />
            </div>

            {/* E-mail */}
            <div className="agd-form-group">
              <label className="agd-form-label">E-mail Corporativo</label>
              <input
                type="email"
                className="agd-form-input"
                placeholder="tecnico@jsa.com.br"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            {/* CPF */}
            <div className="agd-form-group">
              <label className="agd-form-label">CPF (Opcional)</label>
              <input
                type="text"
                className="agd-form-input"
                placeholder="000.000.000-00"
                value={cpf}
                onChange={(e) => setCpf(formatCPF(e.target.value))}
              />
            </div>

            {/* Filial / Base */}
            <div className="agd-form-group">
              <label className="agd-form-label">Base / Filial Preferencial</label>
              <select
                className="agd-form-select"
                value={filial}
                onChange={(e) => setFilial(e.target.value)}
              >
                {FILIAIS_BASE.map((fb) => (
                  <option key={fb} value={fb}>
                    {fb}
                  </option>
                ))}
              </select>
            </div>

            {/* Observações / Certificações */}
            <div className="agd-form-group col-span-2">
              <label className="agd-form-label">Observações, Habilitações e Certificados</label>
              <textarea
                className="agd-form-textarea"
                rows="2"
                placeholder="Ex: CNH B, NR-10 em dia, certificação Mikrotik, plantonista nas quintas."
                value={observacoes}
                onChange={(e) => setObservacoes(e.target.value)}
              />
            </div>
          </div>

          <div className="agd-modal-footer" style={{ marginTop: '16px' }}>
            <button
              type="button"
              className="btn-agd-secondary"
              onClick={onClose}
              disabled={salvando}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="btn-agd-primary"
              disabled={salvando}
            >
              {salvando ? 'Salvando...' : isEditing ? '💾 Atualizar Técnico' : '➕ Cadastrar Técnico'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
