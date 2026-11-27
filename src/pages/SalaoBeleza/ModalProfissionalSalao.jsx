// src/pages/SalaoBeleza/ModalProfissionalSalao.jsx
import React, { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import { salvarProfissional } from '../../services/salaoBelezaService';

const AVATARES_SUGERIDOS = ['👩‍🦰', '💅', '💈', '✨', '💇‍♀️', '🧔', '🧖‍♀️', '💄', '🎨', '👨‍🦱', '👑', '✂️'];

const CORES_SUGERIDAS = [
  { cor: '#ec4899', nome: 'Rosa Glamour' },
  { cor: '#a855f7', nome: 'Roxo Vip' },
  { cor: '#3b82f6', nome: 'Azul Barbearia' },
  { cor: '#10b981', nome: 'Verde Esmeralda' },
  { cor: '#f59e0b', nome: 'Âmbar Ouro' },
  { cor: '#06b6d4', nome: 'Ciano Spa' },
  { cor: '#e11d48', nome: 'Rubi Intenso' },
  { cor: '#8b5cf6', nome: 'Violeta' },
];

const ESPECIALIDADES_SUGERIDAS = [
  'Cabeleireira & Colorista',
  'Manicure & Nail Designer',
  'Barbeiro & Visagista',
  'Esteticista & Sobrancelhas',
  'Maquiadora & Makers HD',
  'Massoterapeuta & Spa',
  'Designer de Cílios (Lash)',
  'Terapeuta Capilar',
];

export default function ModalProfissionalSalao({
  isOpen,
  onClose,
  onSucesso,
  profissionalEdicao = null,
}) {
  const [nome, setNome] = useState('');
  const [especialidade, setEspecialidade] = useState('');
  const [telefone, setTelefone] = useState('');
  const [avatar, setAvatar] = useState('👩‍🦰');
  const [cor, setCor] = useState('#ec4899');
  const [ativo, setAtivo] = useState(true);

  useEffect(() => {
    if (profissionalEdicao) {
      setNome(profissionalEdicao.nome || '');
      setEspecialidade(profissionalEdicao.especialidade || '');
      setTelefone(profissionalEdicao.telefone || '');
      setAvatar(profissionalEdicao.avatar || '👩‍🦰');
      setCor(profissionalEdicao.cor || '#ec4899');
      setAtivo(profissionalEdicao.ativo !== false);
    } else {
      setNome('');
      setEspecialidade('Cabeleireira & Colorista');
      setTelefone('');
      setAvatar('👩‍🦰');
      setCor('#ec4899');
      setAtivo(true);
    }
  }, [profissionalEdicao, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!nome.trim()) {
      toast.warn('⚠️ Informe o nome do atendente/profissional.');
      return;
    }

    const payload = {
      ...(profissionalEdicao || {}),
      nome: nome.trim(),
      especialidade: especialidade.trim() || 'Atendente Especialista',
      telefone: telefone.trim(),
      avatar,
      cor,
      ativo,
    };

    salvarProfissional(payload);
    toast.success(
      profissionalEdicao
        ? `💇‍♀️ Dados do atendente "${payload.nome}" atualizados com sucesso!`
        : `🎉 Novo atendente "${payload.nome}" cadastrado na equipe!`
    );

    if (onSucesso) onSucesso(payload);
    onClose();
  };

  return (
    <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true">
      <div
        className="modal-card"
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: '560px',
          width: '95%',
          background: '#0d131f',
          border: '1.5px solid rgba(236, 72, 153, 0.45)',
          borderRadius: '16px',
          padding: '24px 26px',
          boxShadow: '0 25px 60px rgba(0, 0, 0, 0.85)',
        }}
      >
        {/* Cabeçalho */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: '1px solid #1e293b',
            paddingBottom: '14px',
            marginBottom: '18px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
              style={{
                width: '42px',
                height: '42px',
                borderRadius: '12px',
                background: cor || 'linear-gradient(135deg, #ec4899 0%, #a855f7 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '22px',
                boxShadow: `0 4px 14px ${cor}40`,
              }}
            >
              {avatar || '👩‍🎨'}
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 800, color: '#ffffff' }}>
                {profissionalEdicao ? 'Editar Atendente / Profissional' : 'Cadastrar Novo Atendente'}
              </h2>
              <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: '#94a3b8' }}>
                Adicione membros à equipe para vinculação de serviços e agendamentos
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{
              background: 'transparent',
              border: 'none',
              color: '#94a3b8',
              fontSize: '20px',
              cursor: 'pointer',
              padding: '4px 8px',
            }}
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {/* Nome */}
          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
              👤 Nome Completo do Atendente / Colaborador: *
            </label>
            <input
              type="text"
              required
              placeholder="Ex: Beatriz Albuquerque"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              style={{
                width: '100%',
                padding: '10px 12px',
                background: '#1e293b',
                border: '1px solid #334155',
                borderRadius: '8px',
                color: '#f8fafc',
                fontSize: '13.5px',
                fontWeight: 700,
                boxSizing: 'border-box',
              }}
            />
          </div>

          {/* Especialidade com sugestões */}
          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
              ✂️ Especialidade / Cargo: *
            </label>
            <input
              type="text"
              required
              placeholder="Ex: Cabeleireira & Colorista"
              value={especialidade}
              onChange={(e) => setEspecialidade(e.target.value)}
              style={{
                width: '100%',
                padding: '10px 12px',
                background: '#1e293b',
                border: '1px solid #334155',
                borderRadius: '8px',
                color: '#f8fafc',
                fontSize: '13px',
                boxSizing: 'border-box',
                marginBottom: '6px',
              }}
            />
            {/* Chips de atalho */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '4px' }}>
              {ESPECIALIDADES_SUGERIDAS.slice(0, 4).map((esp) => (
                <button
                  key={esp}
                  type="button"
                  onClick={() => setEspecialidade(esp)}
                  style={{
                    background: especialidade === esp ? 'rgba(236, 72, 153, 0.25)' : '#1e293b',
                    color: especialidade === esp ? '#f472b6' : '#94a3b8',
                    border: especialidade === esp ? '1px solid #ec4899' : '1px solid #334155',
                    borderRadius: '6px',
                    padding: '3px 8px',
                    fontSize: '11px',
                    cursor: 'pointer',
                  }}
                >
                  {esp}
                </button>
              ))}
            </div>
          </div>

          {/* Telefone / WhatsApp */}
          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
              📱 Telefone WhatsApp de Contato:
            </label>
            <input
              type="text"
              placeholder="(66) 99999-0000"
              value={telefone}
              onChange={(e) => setTelefone(e.target.value)}
              style={{
                width: '100%',
                padding: '10px 12px',
                background: '#1e293b',
                border: '1px solid #334155',
                borderRadius: '8px',
                color: '#f8fafc',
                fontSize: '13px',
                boxSizing: 'border-box',
              }}
            />
          </div>

          {/* Escolha do Avatar / Emoji */}
          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
              🎨 Avatar / Ícone Representativo:
            </label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {AVATARES_SUGERIDOS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => setAvatar(emoji)}
                  style={{
                    width: '38px',
                    height: '38px',
                    borderRadius: '8px',
                    background: avatar === emoji ? 'rgba(236, 72, 153, 0.3)' : '#1e293b',
                    border: avatar === emoji ? '2px solid #ec4899' : '1px solid #334155',
                    fontSize: '18px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                  }}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>

          {/* Escolha da Cor de Identificação na Grade */}
          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
              🏷️ Cor de Destaque na Agenda:
            </label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {CORES_SUGERIDAS.map((item) => (
                <button
                  key={item.cor}
                  type="button"
                  onClick={() => setCor(item.cor)}
                  style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '8px',
                    background: item.cor,
                    border: cor === item.cor ? '3px solid #ffffff' : '2px solid transparent',
                    cursor: 'pointer',
                    boxShadow: cor === item.cor ? `0 0 10px ${item.cor}` : 'none',
                    transition: 'all 0.15s ease',
                  }}
                  title={item.nome}
                />
              ))}
            </div>
          </div>

          {/* Status na Grade */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              background: '#1e293b',
              padding: '10px 14px',
              borderRadius: '8px',
              marginTop: '4px',
            }}
          >
            <input
              type="checkbox"
              id="ativoCheck"
              checked={ativo}
              onChange={(e) => setAtivo(e.target.checked)}
              style={{ width: '16px', height: '16px', cursor: 'pointer', accentColor: '#10b981' }}
            />
            <label htmlFor="ativoCheck" style={{ fontSize: '13px', color: '#f8fafc', fontWeight: 600, cursor: 'pointer' }}>
              Grade Ativa (Disponível para agendamento presencial e autônomo pelo Robô IA)
            </label>
          </div>

          {/* Botões do Rodapé */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'flex-end',
              gap: '10px',
              borderTop: '1px solid #1e293b',
              paddingTop: '16px',
              marginTop: '8px',
            }}
          >
            <button
              type="button"
              className="btn-salao-secondary"
              onClick={onClose}
              style={{ background: '#334155' }}
            >
              Cancelar
            </button>
            <button type="submit" className="btn-salao-primary">
              <span>💾</span> {profissionalEdicao ? 'Salvar Alterações' : 'Cadastrar Atendente'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
