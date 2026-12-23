import ModalPortal from '../../components/Visual Geral do Sistema/ModalPortal.jsx';
// src/components/Modais/ModalCadastrarColaborador.jsx
import React, { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import '../../components/Visual Geral do Sistema/modal.css';

const TIPOS_CONTRATO = ['CLT', 'Estágio', 'Jovem Aprendiz', 'PJ', 'Temporário'];
const TURNOS_TRABALHO = [
  'Comercial 5x2 (08h às 17h • Seg a Sex)',
  'Manhã 5x2 (07h às 16h • Seg a Sex)',
  'Tarde 5x2 (13h às 22h • Seg a Sex)',
  'Noite / Madrugada 5x2 (22h às 06h • Seg a Sex)',
  'Escala 12x36',
  'Personalizado',
];
const STATUS_COLABORADOR = ['Ativo', 'Em Férias', 'Afastado', 'Desligado'];

export default function ModalCadastrarColaborador({
  isOpen,
  onClose,
  onSalvar,
  colaboradorEdicao = null,
  setores = [],
  cargos = [],
  funcoes = [],
  onAbrirCadastrarSetor,
  onAbrirCadastrarFuncao,
  onAbrirCadastrarCargo,
  ultimoSetorCriado,
  ultimaFuncaoCriada,
  ultimoCargoCriado,
}) {
  const [formData, setFormData] = useState({
    nome: '',
    matricula: '',
    cpf: '',
    rg: '',
    dataNascimento: '',
    telefone: '',
    email: '',
    setor: '',
    cargo: '',
    funcao: '',
    tipoContrato: 'CLT',
    dataAdmissao: new Date().toISOString().split('T')[0],
    salario: '',
    turno: 'Comercial 5x2 (08h às 17h • Seg a Sex)',
    escala: '5x2 (Seg a Sex • 40h)',
    status: 'Ativo',
    observacoes: '',
  });

  const [salvando, setSalvando] = useState(false);
  const [turnoPersonalizado, setTurnoPersonalizado] = useState('');

  useEffect(() => {
    if (ultimoSetorCriado?.nome) {
      setFormData((prev) => ({ ...prev, setor: ultimoSetorCriado.nome }));
    }
  }, [ultimoSetorCriado]);

  useEffect(() => {
    if (ultimoCargoCriado?.nome) {
      setFormData((prev) => ({ ...prev, cargo: ultimoCargoCriado.nome }));
    }
  }, [ultimoCargoCriado]);

  useEffect(() => {
    if (ultimaFuncaoCriada?.nome) {
      setFormData((prev) => ({ ...prev, funcao: ultimaFuncaoCriada.nome }));
    }
  }, [ultimaFuncaoCriada]);

  useEffect(() => {
    if (colaboradorEdicao) {
      const turnoAtual = colaboradorEdicao.turno || '';
      const isPredefinido = TURNOS_TRABALHO.filter((t) => t !== 'Personalizado').includes(turnoAtual);
      const isCustom = turnoAtual && !isPredefinido;

      setFormData({
        nome: colaboradorEdicao.nome || '',
        matricula: colaboradorEdicao.matricula || '',
        cpf: colaboradorEdicao.cpf || '',
        rg: colaboradorEdicao.rg || '',
        dataNascimento: colaboradorEdicao.dataNascimento || '',
        telefone: colaboradorEdicao.telefone || '',
        email: colaboradorEdicao.email || '',
        setor: colaboradorEdicao.setor || (setores[0]?.nome || ''),
        cargo: colaboradorEdicao.cargo || (cargos[0]?.nome || ''),
        funcao: colaboradorEdicao.funcao || (funcoes[0]?.nome || ''),
        tipoContrato: colaboradorEdicao.tipoContrato || 'CLT',
        dataAdmissao: colaboradorEdicao.dataAdmissao || new Date().toISOString().split('T')[0],
        salario: colaboradorEdicao.salario || '',
        turno: isCustom ? 'Personalizado' : (turnoAtual || 'Manhã (07h às 15h20)'),
        status: colaboradorEdicao.status || 'Ativo',
        observacoes: colaboradorEdicao.observacoes || '',
      });
      setTurnoPersonalizado(isCustom ? turnoAtual : '');
    } else {
      setFormData({
        nome: '',
        matricula: '',
        cpf: '',
        rg: '',
        dataNascimento: '',
        telefone: '',
        email: '',
        setor: setores[0]?.nome || 'Hortifruti',
        cargo: cargos[0]?.nome || 'Operacional',
        funcao: funcoes[0]?.nome || 'Operador(a) de Caixa',
        tipoContrato: 'CLT',
        dataAdmissao: new Date().toISOString().split('T')[0],
        salario: '',
        turno: 'Comercial 5x2 (08h às 17h • Seg a Sex)',
    escala: '5x2 (Seg a Sex • 40h)',
        status: 'Ativo',
        observacoes: '',
      });
      setTurnoPersonalizado('');
    }
  }, [colaboradorEdicao, isOpen, setores, cargos, funcoes]);

  if (!isOpen) return null;

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleCpfChange = (e) => {
    let v = e.target.value.replace(/\D/g, '').slice(0, 11);
    if (v.length > 9) v = `${v.slice(0, 3)}.${v.slice(3, 6)}.${v.slice(6, 9)}-${v.slice(9)}`;
    else if (v.length > 6) v = `${v.slice(0, 3)}.${v.slice(3, 6)}.${v.slice(6)}`;
    else if (v.length > 3) v = `${v.slice(0, 3)}.${v.slice(3)}`;
    setFormData((prev) => ({ ...prev, cpf: v }));
  };

  const handleTelefoneChange = (e) => {
    let v = e.target.value.replace(/\D/g, '').slice(0, 11);
    if (v.length > 10) v = `(${v.slice(0, 2)}) ${v.slice(2, 7)}-${v.slice(7)}`;
    else if (v.length > 6) v = `(${v.slice(0, 2)}) ${v.slice(2, 6)}-${v.slice(6)}`;
    else if (v.length > 2) v = `(${v.slice(0, 2)}) ${v.slice(2)}`;
    setFormData((prev) => ({ ...prev, telefone: v }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.nome.trim()) {
      toast.warn('Por favor, informe o nome completo do colaborador.');
      return;
    }

    if (formData.turno === 'Personalizado' && !turnoPersonalizado.trim()) {
      toast.warn('Por favor, digite o horário do turno personalizado.');
      return;
    }

    setSalvando(true);
    try {
      await onSalvar({
        ...(colaboradorEdicao ? { id: colaboradorEdicao.id } : {}),
        ...formData,
        turno: formData.turno === 'Personalizado' ? turnoPersonalizado.trim() : formData.turno,
      });
      toast.success(colaboradorEdicao ? 'Colaborador atualizado com sucesso!' : 'Colaborador cadastrado com sucesso!');
      onClose();
    } catch (err) {
      toast.error('Erro ao salvar colaborador: ' + (err.message || 'Erro inesperado'));
    } finally {
      setSalvando(false);
    }
  };

  return (
    <ModalPortal>
    <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true">
      <div
        className="modal-box modal-lg rh-modal-fit"
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: '780px',
          background: '#0f172a',
          border: '1px solid #1e293b',
          boxShadow: '0 20px 50px rgba(0, 0, 0, 0.8), 0 0 0 1px rgba(255, 255, 255, 0.05)',
          borderRadius: '14px',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          maxHeight: '90vh',
        }}
      >
        {/* CABEÇALHO */}
        <div
          style={{
            background: 'linear-gradient(135deg, #064e3b 0%, #0f172a 100%)',
            padding: '16px 20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: '1px solid #059669',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontSize: '26px' }}>👤</span>
            <div>
              <h2 style={{ margin: 0, color: '#ffffff', fontSize: '18px', fontWeight: 800 }}>
                {colaboradorEdicao ? 'Editar Colaborador' : 'Cadastrar Novo Colaborador'}
              </h2>
              <span style={{ color: '#a7f3d0', fontSize: '12px' }}>
                Recursos Humanos • Big Master Supermercados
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
        <form onSubmit={handleSubmit} style={{ overflowY: 'auto', padding: '20px 24px', flex: 1 }}>
          {/* Seção 1: Dados Pessoais */}
          <div style={{ marginBottom: '18px' }}>
            <h4 style={{ margin: '0 0 12px 0', color: '#34d399', fontSize: '13px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              📌 Dados Pessoais & Documentação
            </h4>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12.5px', color: '#cbd5e1', marginBottom: '5px', fontWeight: 600 }}>
                  Nome Completo *
                </label>
                <input
                  type="text"
                  name="nome"
                  value={formData.nome}
                  onChange={handleChange}
                  placeholder="Ex: Carlos Eduardo de Oliveira"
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
                  CPF
                </label>
                <input
                  type="text"
                  name="cpf"
                  value={formData.cpf}
                  onChange={handleCpfChange}
                  placeholder="000.000.000-00"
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
                  RG
                </label>
                <input
                  type="text"
                  name="rg"
                  value={formData.rg}
                  onChange={handleChange}
                  placeholder="00.000.000-0"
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
                  Data de Nascimento
                </label>
                <input
                  type="date"
                  name="dataNascimento"
                  value={formData.dataNascimento}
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
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12.5px', color: '#cbd5e1', marginBottom: '5px', fontWeight: 600 }}>
                  WhatsApp / Telefone
                </label>
                <input
                  type="text"
                  name="telefone"
                  value={formData.telefone}
                  onChange={handleTelefoneChange}
                  placeholder="(00) 00000-0000"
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
                  E-mail
                </label>
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  placeholder="colaborador@email.com"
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
          </div>

          {/* Seção 2: Dados Contratuais e Alocação */}
          <div style={{ marginBottom: '18px' }}>
            <h4 style={{ margin: '0 0 12px 0', color: '#38bdf8', fontSize: '13px', textTransform: 'uppercase', letterSpacing: '0.5px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              💼 Alocação, Cargo & Contrato
            </h4>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12.5px', color: '#cbd5e1', marginBottom: '5px', fontWeight: 600 }}>
                  Matrícula (opcional)
                </label>
                <input
                  type="text"
                  name="matricula"
                  value={formData.matricula}
                  onChange={handleChange}
                  placeholder="Automática se vazio"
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

              <div style={{ gridColumn: 'span 2' }}>
                <label style={{ display: 'block', fontSize: '12.5px', color: '#cbd5e1', marginBottom: '6px', fontWeight: 600 }}>
                  Setor / Departamento *
                </label>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <select
                    name="setor"
                    value={formData.setor}
                    onChange={handleChange}
                    style={{
                      flex: 1,
                      height: '38px',
                      padding: '0 12px',
                      borderRadius: '8px',
                      background: '#1e293b',
                      border: '1px solid #334155',
                      color: '#f8fafc',
                      fontSize: '13px',
                    }}
                  >
                    <option value="">Selecione o Setor</option>
                    {setores.map((s) => (
                      <option key={s.id || s.nome} value={s.nome}>
                        {s.nome}
                      </option>
                    ))}
                  </select>
                  {onAbrirCadastrarSetor && (
                    <button
                      type="button"
                      onClick={onAbrirCadastrarSetor}
                      style={{
                        background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                        border: '1px solid #38bdf8',
                        color: '#ffffff',
                        borderRadius: '8px',
                        padding: '0 14px',
                        height: '38px',
                        fontSize: '12px',
                        fontWeight: 700,
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        boxShadow: '0 2px 8px rgba(2, 132, 199, 0.35)',
                      }}
                      title="Cadastrar novo setor caso não exista na lista"
                    >
                      <span>🏢</span> + Cadastrar Setor
                    </button>
                  )}
                </div>
              </div>

              <div style={{ gridColumn: 'span 2' }}>
                <label style={{ display: 'block', fontSize: '12.5px', color: '#cbd5e1', marginBottom: '6px', fontWeight: 600 }}>
                  Cargo *
                </label>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <select
                    name="cargo"
                    value={formData.cargo}
                    onChange={handleChange}
                    style={{
                      flex: 1,
                      height: '38px',
                      padding: '0 12px',
                      borderRadius: '8px',
                      background: '#1e293b',
                      border: '1px solid #334155',
                      color: '#f8fafc',
                      fontSize: '13px',
                    }}
                  >
                    <option value="">Selecione o Cargo</option>
                    {cargos.map((c) => (
                      <option key={c.id || c.nome} value={c.nome}>
                        {c.nome} ({c.nivel})
                      </option>
                    ))}
                  </select>
                  {onAbrirCadastrarCargo && (
                    <button
                      type="button"
                      onClick={onAbrirCadastrarCargo}
                      style={{
                        background: 'linear-gradient(135deg, #d97706 0%, #b45309 100%)',
                        border: '1px solid #fbbf24',
                        color: '#ffffff',
                        borderRadius: '8px',
                        padding: '0 14px',
                        height: '38px',
                        fontSize: '12px',
                        fontWeight: 700,
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        boxShadow: '0 2px 8px rgba(217, 119, 6, 0.35)',
                      }}
                      title="Cadastrar novo cargo caso não exista na lista"
                    >
                      <span>💼</span> + Cadastrar Cargo
                    </button>
                  )}
                </div>
              </div>

              <div style={{ gridColumn: 'span 2' }}>
                <label style={{ display: 'block', fontSize: '12.5px', color: '#cbd5e1', marginBottom: '6px', fontWeight: 600 }}>
                  Função Operacional *
                </label>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <select
                    name="funcao"
                    value={formData.funcao}
                    onChange={handleChange}
                    style={{
                      flex: 1,
                      height: '38px',
                      padding: '0 12px',
                      borderRadius: '8px',
                      background: '#1e293b',
                      border: '1px solid #334155',
                      color: '#f8fafc',
                      fontSize: '13px',
                    }}
                  >
                    <option value="">Selecione a Função</option>
                    {funcoes.map((f) => (
                      <option key={f.id || f.nome} value={f.nome}>
                        {f.nome}
                      </option>
                    ))}
                  </select>
                  {onAbrirCadastrarFuncao && (
                    <button
                      type="button"
                      onClick={onAbrirCadastrarFuncao}
                      style={{
                        background: 'linear-gradient(135deg, #7c3aed 0%, #6d28d9 100%)',
                        border: '1px solid #a78bfa',
                        color: '#ffffff',
                        borderRadius: '8px',
                        padding: '0 14px',
                        height: '38px',
                        fontSize: '12px',
                        fontWeight: 700,
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        boxShadow: '0 2px 8px rgba(124, 58, 237, 0.35)',
                      }}
                      title="Cadastrar nova função caso não exista na lista"
                    >
                      <span>📋</span> + Cadastrar Função
                    </button>
                  )}
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12.5px', color: '#cbd5e1', marginBottom: '5px', fontWeight: 600 }}>
                  Data de Admissão
                </label>
                <input
                  type="date"
                  name="dataAdmissao"
                  value={formData.dataAdmissao}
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
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12.5px', color: '#cbd5e1', marginBottom: '5px', fontWeight: 600 }}>
                  Tipo de Contrato
                </label>
                <select
                  name="tipoContrato"
                  value={formData.tipoContrato}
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
                  {TIPOS_CONTRATO.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12.5px', color: '#cbd5e1', marginBottom: '5px', fontWeight: 600 }}>
                  Salário Base (R$)
                </label>
                <input
                  type="number"
                  step="0.01"
                  name="salario"
                  value={formData.salario}
                  onChange={handleChange}
                  placeholder="Ex: 1800.00"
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
                  Turno de Trabalho
                </label>
                <select
                  name="turno"
                  value={formData.turno}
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
                  {TURNOS_TRABALHO.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>

                {formData.turno === 'Personalizado' && (
                  <div style={{ marginTop: '8px' }}>
                    <label style={{ display: 'block', fontSize: '12px', color: '#38bdf8', marginBottom: '4px', fontWeight: 600 }}>
                      Digite o Horário Manualmente *
                    </label>
                    <input
                      type="text"
                      name="turnoPersonalizado"
                      value={turnoPersonalizado}
                      onChange={(e) => setTurnoPersonalizado(e.target.value)}
                      placeholder="Ex: 08h00 às 12h00 e 14h00 às 18h00"
                      required
                      style={{
                        width: '100%',
                        padding: '9px 12px',
                        borderRadius: '8px',
                        background: '#1e293b',
                        border: '1px solid #38bdf8',
                        color: '#f8fafc',
                        fontSize: '13px',
                        boxShadow: '0 0 0 2px rgba(56, 189, 248, 0.2)',
                      }}
                    />
                  </div>
                )}
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12.5px', color: '#cbd5e1', marginBottom: '5px', fontWeight: 600 }}>
                  Status Atual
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
                  {STATUS_COLABORADOR.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Seção 3: Observações */}
          <div>
            <label style={{ display: 'block', fontSize: '12.5px', color: '#cbd5e1', marginBottom: '5px', fontWeight: 600 }}>
              Observações Gerais / Anotações de RH
            </label>
            <textarea
              name="observacoes"
              value={formData.observacoes}
              onChange={handleChange}
              rows="3"
              placeholder="Anotações internas, escala especial, restrições ou detalhes adicionais..."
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

          {/* RODAPÉ DO FORMULÁRIO */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'flex-end',
              gap: '10px',
              marginTop: '20px',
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
                background: 'linear-gradient(135deg, #059669 0%, #047857 100%)',
                border: '1px solid #10b981',
                color: '#ffffff',
                padding: '9px 22px',
                borderRadius: '8px',
                fontSize: '13px',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                boxShadow: '0 4px 14px rgba(16, 185, 129, 0.4)',
              }}
            >
              <span>💾</span>
              {salvando ? 'Salvando...' : colaboradorEdicao ? 'Atualizar Colaborador' : 'Confirmar Cadastro'}
            </button>
          </div>
        </form>
      </div>
    </div>
    </ModalPortal>
  );
}
