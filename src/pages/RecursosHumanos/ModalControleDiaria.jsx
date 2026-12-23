import ModalPortal from '../../components/Visual Geral do Sistema/ModalPortal.jsx';
// src/components/Modais/ModalControleDiaria.jsx
import React, { useState, useEffect, useMemo } from 'react';
import { toast } from 'react-toastify';
import { listarDiarias, salvarDiaria, excluirDiaria } from '../../services/recursosHumanosService';
import ModalConfirmacaoSistema from '../../components/Visual Geral do Sistema/ModalConfirmacaoSistema';
import '../../components/Visual Geral do Sistema/modal.css';

export default function ModalControleDiaria({
  isOpen,
  onClose,
  colaboradores = [],
  setores = [],
  cargos = [],
  funcoes = [],
  onAbrirRecibo = () => {},
}) {
  const hoje = new Date();
  const [colaboradorId, setColaboradorId] = useState('');
  const [nomeManual, setNomeManual] = useState('');
  const [cpfManual, setCpfManual] = useState('');
  const [setor, setSetor] = useState('');
  const [cargo, setCargo] = useState('');
  const [horaInicio, setHoraInicio] = useState('08:00');
  const [horaTermino, setHoraTermino] = useState('17:00');
  const [valorDiaria, setValorDiaria] = useState('150.00');
  const [dia, setDia] = useState(hoje.getDate());
  const [mes, setMes] = useState(hoje.getMonth() + 1);
  const [ano, setAno] = useState(hoje.getFullYear());
  const [formaPagamento, setFormaPagamento] = useState('PIX');
  const [observacao, setObservacao] = useState('');

  const [listaDiarias, setListaDiarias] = useState([]);
  const [salvando, setSalvando] = useState(false);
  const [modalConfirmacaoExclusao, setModalConfirmacaoExclusao] = useState({ isOpen: false, id: null });

  // Carregar histórico de diárias salvas
  const carregarDiarias = () => {
    const salvas = listarDiarias();
    setListaDiarias(salvas);
  };

  useEffect(() => {
    if (isOpen) {
      carregarDiarias();
      // Inicializa data atual
      const d = new Date();
      setDia(d.getDate());
      setMes(d.getMonth() + 1);
      setAno(d.getFullYear());
    }
  }, [isOpen]);

  // Colaborador selecionado
  const colaboradorSelecionado = useMemo(() => {
    return colaboradores.find((c) => String(c.id) === String(colaboradorId)) || null;
  }, [colaboradores, colaboradorId]);

  // Ao mudar de colaborador no select, preenche setor e cargo automaticamente
  const handleSelecionarColaborador = (id) => {
    setColaboradorId(id);
    if (!id) return;
    const colab = colaboradores.find((c) => String(c.id) === String(id));
    if (colab) {
      if (colab.setor) setSetor(colab.setor);
      if (colab.cargo || colab.funcao) setCargo(colab.cargo || colab.funcao);
    }
  };

  // Sincroniza quando o usuário escolhe via input de data
  const handleDataChange = (dataStr) => {
    if (!dataStr) return;
    const [a, m, d] = dataStr.split('-');
    setAno(parseInt(a, 10));
    setMes(parseInt(m, 10));
    setDia(parseInt(d, 10));
  };

  // Salvar Diária e Abrir Recibo
  const handleSalvarDiaria = (e) => {
    if (e) e.preventDefault();

    const nomeFinal = colaboradorSelecionado ? colaboradorSelecionado.nome : nomeManual.trim();
    const cpfFinal = colaboradorSelecionado ? colaboradorSelecionado.cpf : cpfManual.trim();

    if (!nomeFinal) {
      toast.warn('Por favor, selecione um colaborador ou informe o nome do diarista/prestador.');
      return;
    }

    if (!setor.trim()) {
      toast.warn('Por favor, selecione ou informe o setor onde a diária será realizada.');
      return;
    }

    if (!cargo.trim()) {
      toast.warn('Por favor, informe o cargo ou função a exercer.');
      return;
    }

    const valorFloat = parseFloat(valorDiaria);
    if (isNaN(valorFloat) || valorFloat <= 0) {
      toast.warn('Por favor, informe um valor válido para a diária.');
      return;
    }

    setSalvando(true);
    try {
      const novaDiaria = {
        colaboradorId: colaboradorSelecionado ? colaboradorSelecionado.id : null,
        colaboradorNome: nomeFinal,
        colaboradorCpf: cpfFinal || 'Não informado',
        colaboradorMatricula: colaboradorSelecionado?.matricula || '',
        setor: setor.trim(),
        cargo: cargo.trim(),
        horaInicio,
        horaTermino,
        valor: valorFloat.toFixed(2),
        dia: parseInt(dia, 10),
        mes: parseInt(mes, 10),
        ano: parseInt(ano, 10),
        dataCompleta: `${ano}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`,
        formaPagamento,
        observacao: observacao.trim(),
        status: 'Registrado',
      };

      const salva = salvarDiaria(novaDiaria);
      carregarDiarias();

      toast.success(`Diária de ${nomeFinal} salva com sucesso! Abrindo recibo...`);

      // REQUISITO: Ao clicar no botão Salvar Diária, abra um modal com um recibo referente ao colaborador
      onAbrirRecibo(salva);
    } catch (err) {
      console.error('Erro ao salvar diária:', err);
      toast.error('Erro ao salvar diária: ' + (err.message || 'Erro inesperado'));
    } finally {
      setSalvando(false);
    }
  };

  // Exclusão de diária
  const handleConfirmarExclusao = () => {
    if (modalConfirmacaoExclusao.id) {
      excluirDiaria(modalConfirmacaoExclusao.id);
      carregarDiarias();
      toast.info('Registro de diária removido.');
    }
    setModalConfirmacaoExclusao({ isOpen: false, id: null });
  };

  if (!isOpen) return null;

  const dataInputFmt = `${ano}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;

  return (
    <ModalPortal>
    <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true">
      <div
        className="modal-box modal-xl rh-modal-fit"
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: '1100px',
          width: '95vw',
          maxHeight: '94vh',
          background: '#0b1120',
          border: '1px solid #1e293b',
          boxShadow: '0 20px 60px rgba(0, 0, 0, 0.9), 0 0 35px rgba(16, 185, 129, 0.25)',
          borderRadius: '16px',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {/* CABEÇALHO DO MODAL */}
        <div
          style={{
            background: 'linear-gradient(135deg, #064e3b 0%, #0f172a 100%)',
            padding: '16px 24px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: '1px solid #6ee7b7',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <span style={{ fontSize: '28px' }}>💵</span>
            <div>
              <h2 style={{ margin: 0, color: '#ffffff', fontSize: '19px', fontWeight: 800 }}>
                Controle de Diária de Prestação de Serviços
              </h2>
              <span style={{ color: '#ecfdf5', fontSize: '12px', fontWeight: 600 }}>
                Preencha os dados da diária e gere o recibo formal para assinatura do colaborador
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            style={{
              background: 'rgba(0, 0, 0, 0.35)',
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

        {/* CORPO DO MODAL */}
        <div
          style={{
            flex: 1,
            overflowY: 'auto',
            padding: '24px 28px',
            background: '#070c18',
            display: 'flex',
            flexDirection: 'column',
            gap: '24px',
          }}
        >
          {/* FORMULÁRIO DE LANÇAMENTO DA DIÁRIA */}
          <form
            onSubmit={handleSalvarDiaria}
            style={{
              background: '#0f172a',
              border: '1px solid #1e293b',
              borderRadius: '14px',
              padding: '22px',
              boxShadow: '0 8px 24px rgba(0, 0, 0, 0.4)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '18px' }}>
              <span style={{ fontSize: '20px' }}>📝</span>
              <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 800, color: '#f8fafc' }}>
                Lançar Nova Diária de Trabalho
              </h3>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                gap: '16px',
              }}
            >
              {/* 1. SELEÇÃO DO COLABORADOR OU NOME */}
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                  👤 Colaborador Cadastrado:
                </label>
                <select
                  value={colaboradorId}
                  onChange={(e) => handleSelecionarColaborador(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '9px 12px',
                    borderRadius: '8px',
                    background: '#1e293b',
                    border: '1px solid #334155',
                    color: '#f8fafc',
                    fontSize: '13px',
                    outline: 'none',
                    cursor: 'pointer',
                  }}
                >
                  <option value="">-- Selecione ou digite avulso abaixo --</option>
                  {colaboradores.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nome} {c.matricula ? `(#${c.matricula})` : ''} - {c.setor || 'Sem Setor'}
                    </option>
                  ))}
                </select>
              </div>

              {/* OU Diarista Avulso / Prestador */}
              {!colaboradorId && (
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                    ✍️ Ou Nome do Diarista / Prestador:
                  </label>
                  <input
                    type="text"
                    value={nomeManual}
                    onChange={(e) => setNomeManual(e.target.value)}
                    placeholder="Ex: João da Silva Santos"
                    style={{
                      width: '100%',
                      padding: '9px 12px',
                      borderRadius: '8px',
                      background: '#1e293b',
                      border: '1px solid #334155',
                      color: '#f8fafc',
                      fontSize: '13px',
                      outline: 'none',
                    }}
                  />
                </div>
              )}

              {/* CPF do Diarista se for manual */}
              {!colaboradorId && (
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                    📄 CPF do Diarista:
                  </label>
                  <input
                    type="text"
                    value={cpfManual}
                    onChange={(e) => setCpfManual(e.target.value)}
                    placeholder="000.000.000-00"
                    style={{
                      width: '100%',
                      padding: '9px 12px',
                      borderRadius: '8px',
                      background: '#1e293b',
                      border: '1px solid #334155',
                      color: '#f8fafc',
                      fontSize: '13px',
                      outline: 'none',
                    }}
                  />
                </div>
              )}

              {/* 2. SETOR */}
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                  🏢 Setor de Atuação:
                </label>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <input
                    type="text"
                    value={setor}
                    onChange={(e) => setSetor(e.target.value)}
                    placeholder="Ex: Mercearia, Hortifruti, Carga..."
                    style={{
                      flex: 1,
                      padding: '9px 12px',
                      borderRadius: '8px',
                      background: '#1e293b',
                      border: '1px solid #334155',
                      color: '#f8fafc',
                      fontSize: '13px',
                      outline: 'none',
                    }}
                  />
                  {setores.length > 0 && (
                    <select
                      onChange={(e) => {
                        if (e.target.value) setSetor(e.target.value);
                      }}
                      style={{
                        padding: '9px 8px',
                        borderRadius: '8px',
                        background: '#1e293b',
                        border: '1px solid #334155',
                        color: '#94a3b8',
                        fontSize: '12px',
                        cursor: 'pointer',
                      }}
                      title="Escolher setor cadastrado"
                    >
                      <option value="">Lista</option>
                      {setores.map((s) => (
                        <option key={s.id || s.nome} value={s.nome}>
                          {s.nome}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>

              {/* 3. CARGO A EXERCER */}
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                  💼 Cargo a Exercer na Diária:
                </label>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <input
                    type="text"
                    value={cargo}
                    onChange={(e) => setCargo(e.target.value)}
                    placeholder="Ex: Repositor, Ajudante Geral..."
                    style={{
                      flex: 1,
                      padding: '9px 12px',
                      borderRadius: '8px',
                      background: '#1e293b',
                      border: '1px solid #334155',
                      color: '#f8fafc',
                      fontSize: '13px',
                      outline: 'none',
                    }}
                  />
                  {funcoes.length > 0 && (
                    <select
                      onChange={(e) => {
                        if (e.target.value) setCargo(e.target.value);
                      }}
                      style={{
                        padding: '9px 8px',
                        borderRadius: '8px',
                        background: '#1e293b',
                        border: '1px solid #334155',
                        color: '#94a3b8',
                        fontSize: '12px',
                        cursor: 'pointer',
                      }}
                      title="Escolher cargo/função cadastrada"
                    >
                      <option value="">Lista</option>
                      {funcoes.map((f) => (
                        <option key={f.id || f.nome} value={f.nome}>
                          {f.nome}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>

              {/* 4. DATA (DIA, MÊS, ANO) */}
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                  📅 Data da Diária (Dia / Mês / Ano):
                </label>
                <input
                  type="date"
                  value={dataInputFmt}
                  onChange={(e) => handleDataChange(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    borderRadius: '8px',
                    background: '#1e293b',
                    border: '1px solid #334155',
                    color: '#f8fafc',
                    fontSize: '13px',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                />
              </div>

              {/* 5. HORA INÍCIO */}
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#38bdf8', marginBottom: '6px' }}>
                  ⏰ Hora Início:
                </label>
                <input
                  type="time"
                  value={horaInicio}
                  onChange={(e) => setHoraInicio(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    borderRadius: '8px',
                    background: '#1e293b',
                    border: '1px solid #334155',
                    color: '#f8fafc',
                    fontSize: '13px',
                    fontWeight: 700,
                    textAlign: 'center',
                  }}
                />
              </div>

              {/* 6. HORA TÉRMINO */}
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#38bdf8', marginBottom: '6px' }}>
                  ⏰ Hora Término:
                </label>
                <input
                  type="time"
                  value={horaTermino}
                  onChange={(e) => setHoraTermino(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    borderRadius: '8px',
                    background: '#1e293b',
                    border: '1px solid #334155',
                    color: '#f8fafc',
                    fontSize: '13px',
                    fontWeight: 700,
                    textAlign: 'center',
                  }}
                />
              </div>

              {/* 7. VALOR DA DIÁRIA */}
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#34d399', marginBottom: '6px' }}>
                  💰 Valor da Diária (R$):
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={valorDiaria}
                  onChange={(e) => setValorDiaria(e.target.value)}
                  placeholder="150.00"
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    borderRadius: '8px',
                    background: '#1e293b',
                    border: '1px solid #10b981',
                    color: '#34d399',
                    fontSize: '15px',
                    fontWeight: 900,
                    outline: 'none',
                  }}
                />
              </div>

              {/* FORMA DE PAGAMENTO */}
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                  💳 Forma de Pagamento:
                </label>
                <select
                  value={formaPagamento}
                  onChange={(e) => setFormaPagamento(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '9px 12px',
                    borderRadius: '8px',
                    background: '#1e293b',
                    border: '1px solid #334155',
                    color: '#f8fafc',
                    fontSize: '13px',
                    cursor: 'pointer',
                  }}
                >
                  <option value="PIX">PIX</option>
                  <option value="Dinheiro em Espécie">Dinheiro em Espécie</option>
                  <option value="Transferência Bancária (TED)">Transferência Bancária (TED)</option>
                  <option value="Depósito em Conta">Depósito em Conta</option>
                </select>
              </div>

              {/* OBSERVAÇÃO / MOTIVO */}
              <div style={{ gridColumn: '1 / -1' }}>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                  📝 Observação / Descrição do Serviço Prestado (Opcional):
                </label>
                <input
                  type="text"
                  value={observacao}
                  onChange={(e) => setObservacao(e.target.value)}
                  placeholder="Ex: Apoio na reposição do feriado, descarregamento de carreta, plantão emergencial..."
                  style={{
                    width: '100%',
                    padding: '9px 12px',
                    borderRadius: '8px',
                    background: '#1e293b',
                    border: '1px solid #334155',
                    color: '#f8fafc',
                    fontSize: '13px',
                    outline: 'none',
                  }}
                />
              </div>
            </div>

            {/* BOTÃO SALVAR DIÁRIA */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '20px' }}>
              <button
                type="submit"
                disabled={salvando}
                style={{
                  background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                  border: '1px solid #34d399',
                  color: '#ffffff',
                  padding: '11px 28px',
                  borderRadius: '10px',
                  fontSize: '14px',
                  fontWeight: 800,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  boxShadow: '0 4px 18px rgba(16, 185, 129, 0.45)',
                  transition: 'all 0.2s',
                }}
              >
                <span>💾</span> {salvando ? 'Salvando...' : 'Salvar Diária & Abrir Recibo'}
              </button>
            </div>
          </form>

          {/* LISTA / HISTÓRICO DE DIÁRIAS LANÇADAS */}
          <div
            style={{
              background: '#0f172a',
              border: '1px solid #1e293b',
              borderRadius: '14px',
              padding: '22px',
              boxShadow: '0 8px 24px rgba(0, 0, 0, 0.4)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ fontSize: '20px' }}>📋</span>
                <h3 style={{ margin: 0, fontSize: '15.5px', fontWeight: 800, color: '#f8fafc' }}>
                  Histórico de Diárias Registradas ({listaDiarias.length})
                </h3>
              </div>
            </div>

            {listaDiarias.length === 0 ? (
              <div style={{ padding: '24px', textAlign: 'center', color: '#94a3b8', fontSize: '13px' }}>
                Nenhuma diária lançada até o momento. Preencha o formulário acima para registrar a primeira diária.
              </div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px', color: '#f8fafc' }}>
                  <thead>
                    <tr style={{ background: '#131d31', borderBottom: '2px solid #334155' }}>
                      <th style={{ padding: '8px 10px', textAlign: 'left' }}>Data</th>
                      <th style={{ padding: '8px 10px', textAlign: 'left' }}>Colaborador / Diarista</th>
                      <th style={{ padding: '8px 10px', textAlign: 'left' }}>Setor</th>
                      <th style={{ padding: '8px 10px', textAlign: 'left' }}>Cargo a Exercer</th>
                      <th style={{ padding: '8px 10px', textAlign: 'center' }}>Horário</th>
                      <th style={{ padding: '8px 10px', textAlign: 'right' }}>Valor Diária</th>
                      <th style={{ padding: '8px 10px', textAlign: 'center' }}>Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {listaDiarias.map((d) => (
                      <tr
                        key={d.id}
                        style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.05)', transition: 'background 0.15s' }}
                      >
                        <td style={{ padding: '10px 10px', whiteSpace: 'nowrap', fontWeight: 700, color: '#fbbf24' }}>
                          📅 {String(d.dia).padStart(2, '0')}/{String(d.mes).padStart(2, '0')}/{d.ano}
                        </td>
                        <td style={{ padding: '10px 10px' }}>
                          <strong style={{ color: '#ffffff' }}>{d.colaboradorNome}</strong>
                          {d.colaboradorCpf && (
                            <div style={{ fontSize: '11px', color: '#94a3b8' }}>CPF: {d.colaboradorCpf}</div>
                          )}
                        </td>
                        <td style={{ padding: '10px 10px', color: '#38bdf8' }}>{d.setor}</td>
                        <td style={{ padding: '10px 10px', color: '#cbd5e1' }}>{d.cargo}</td>
                        <td style={{ padding: '10px 10px', textAlign: 'center', color: '#94a3b8' }}>
                          ⏰ {d.horaInicio} às {d.horaTermino}
                        </td>
                        <td style={{ padding: '10px 10px', textAlign: 'right', fontWeight: 900, color: '#34d399' }}>
                          R$ {Number(d.valor).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                        </td>
                        <td style={{ padding: '10px 10px', textAlign: 'center' }}>
                          <div style={{ display: 'inline-flex', gap: '6px' }}>
                            <button
                              type="button"
                              onClick={() => onAbrirRecibo(d)}
                              style={{
                                background: 'rgba(245, 158, 11, 0.15)',
                                border: '1px solid #f59e0b',
                                color: '#fbbf24',
                                padding: '4px 10px',
                                borderRadius: '6px',
                                fontSize: '11.5px',
                                fontWeight: 700,
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                              }}
                              title="Visualizar e imprimir recibo formal com campo de assinatura"
                            >
                              🧾 Recibo
                            </button>

                            <button
                              type="button"
                              onClick={() => setModalConfirmacaoExclusao({ isOpen: true, id: d.id })}
                              style={{
                                background: 'rgba(239, 68, 68, 0.15)',
                                border: '1px solid rgba(239, 68, 68, 0.4)',
                                color: '#fca5a5',
                                padding: '4px 8px',
                                borderRadius: '6px',
                                fontSize: '12px',
                                cursor: 'pointer',
                              }}
                              title="Excluir lançamento de diária"
                            >
                              🗑️
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* RODAPÉ DO MODAL */}
        <div
          style={{
            background: '#0f172a',
            padding: '14px 24px',
            borderTop: '1px solid #1e293b',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <span style={{ fontSize: '12.5px', color: '#94a3b8' }}>
            Big Master • Sistema Integrado de Gestão de Diárias e Recibos
          </span>

          <button
            type="button"
            onClick={onClose}
            style={{
              background: '#1e293b',
              border: '1px solid #475569',
              color: '#cbd5e1',
              padding: '9px 20px',
              borderRadius: '8px',
              fontSize: '13px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Fechar
          </button>
        </div>

              </div>
    </div>

    {/* MODAL DE CONFIRMAÇÃO DO PRÓPRIO SISTEMA PARA EXCLUSÃO */}
    <ModalConfirmacaoSistema
      isOpen={modalConfirmacaoExclusao.isOpen}
      onClose={() => setModalConfirmacaoExclusao({ isOpen: false, id: null })}
      onConfirmar={handleConfirmarExclusao}
      titulo="Excluir Lançamento de Diária"
      mensagem="Deseja realmente excluir este lançamento de diária? Esta ação removerá o registro do histórico."
      textoConfirmar="Sim, Excluir"
      textoCancelar="Cancelar"
      tipo="perigo"
    />
  </ModalPortal>
  );
}
