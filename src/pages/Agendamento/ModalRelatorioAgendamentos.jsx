// src/components/Modais/ModalRelatorioAgendamentos.jsx
import React, { useState, useMemo } from 'react';
import { toast } from 'react-toastify';
import { calcularTempoManutencao } from '../../services/agendamentoService';
import AmpulhetaProgressoRelatorio from '../../components/Visual Geral do Sistema/AmpulhetaProgressoRelatorio';
import { FILIAIS } from './ModalAgendamentoForm';

export default function ModalRelatorioAgendamentos({
  isOpen,
  onClose,
  agendamentos = [],
  tecnicos = [],
}) {
  if (!isOpen) return null;

  // Filtros
  const [filtroStatus, setFiltroStatus] = useState('Todos');
  const [filtroTecnico, setFiltroTecnico] = useState('Todos');
  const [filtroFilial, setFiltroFilial] = useState('Todas');
  const [filtroPeriodo, setFiltroPeriodo] = useState('Todos'); // 'Todos' | 'Hoje' | 'Semana' | 'Mes' | 'Custom'
  const [dataInicio, setDataInicio] = useState('');
  const [dataFim, setDataFim] = useState('');
  const [termoBusca, setTermoBusca] = useState('');
  const [gerandoRelatorio, setGerandoRelatorio] = useState(false);

  const formatDateBR = (iso) => {
    if (!iso) return '-';
    try {
      const [ano, mes, dia] = iso.slice(0, 10).split('-');
      return `${dia}/${mes}/${ano}`;
    } catch {
      return iso;
    }
  };

  // Filtragem dos agendamentos
  const agendamentosFiltrados = useMemo(() => {
    const hoje = new Date().toISOString().slice(0, 10);

    return agendamentos.filter((item) => {
      // 1. Status
      if (filtroStatus !== 'Todos') {
        if (filtroStatus === 'Pendentes' && item.status !== 'Agendado' && item.status !== 'Reagendado') return false;
        if (filtroStatus === 'Em Andamento' && item.status !== 'Em Andamento') return false;
        if (filtroStatus === 'Concluídos' && item.status !== 'Concluído') return false;
        if (filtroStatus === 'Cancelados' && item.status !== 'Cancelado') return false;
      }

      // 2. Técnico
      if (filtroTecnico !== 'Todos') {
        const tecItem = String(item.tecnicoResponsavel || '').toLowerCase();
        const tecFin = String(item.tecnicoFinalizador || '').toLowerCase();
        const tecAlvo = filtroTecnico.toLowerCase();
        if (!tecItem.includes(tecAlvo) && !tecFin.includes(tecAlvo)) return false;
      }

      // 3. Filial
      if (filtroFilial !== 'Todas' && item.filial !== filtroFilial) return false;

      // 4. Período
      if (filtroPeriodo === 'Hoje' && item.dataAgendamento !== hoje) return false;
      if (filtroPeriodo === 'Custom') {
        if (dataInicio && item.dataAgendamento < dataInicio) return false;
        if (dataFim && item.dataAgendamento > dataFim) return false;
      }

      // 5. Busca textual
      if (termoBusca.trim()) {
        const b = termoBusca.toLowerCase();
        const match =
          (item.protocolo && item.protocolo.toLowerCase().includes(b)) ||
          (item.clienteNome && item.clienteNome.toLowerCase().includes(b)) ||
          (item.servicoTipo && item.servicoTipo.toLowerCase().includes(b)) ||
          (item.relatoResolucao && item.relatoResolucao.toLowerCase().includes(b)) ||
          (item.tecnicoResponsavel && item.tecnicoResponsavel.toLowerCase().includes(b));
        if (!match) return false;
      }

      return true;
    });
  }, [agendamentos, filtroStatus, filtroTecnico, filtroFilial, filtroPeriodo, dataInicio, dataFim, termoBusca]);

  // Métricas calculadas
  const metricas = useMemo(() => {
    let pendentes = 0;
    let emAndamento = 0;
    let concluidos = 0;
    let cancelados = 0;
    let totalMinutosConcluidos = 0;
    let countMinutosValidos = 0;

    agendamentosFiltrados.forEach((item) => {
      if (item.status === 'Agendado' || item.status === 'Reagendado') pendentes++;
      else if (item.status === 'Em Andamento') emAndamento++;
      else if (item.status === 'Concluído') {
        concluidos++;
        if (item.concluidoEm && item.dataAgendamento) {
          const ini = new Date(`${item.dataAgendamento}T${item.horario || '09:00'}:00`).getTime();
          const fim = new Date(item.concluidoEm).getTime();
          if (!isNaN(ini) && !isNaN(fim) && fim >= ini) {
            const diffMin = Math.round((fim - ini) / 60000);
            totalMinutosConcluidos += diffMin;
            countMinutosValidos++;
          }
        }
      } else if (item.status === 'Cancelado') cancelados++;
    });

    let tempoMedioStr = '-';
    if (countMinutosValidos > 0) {
      const avgMin = Math.round(totalMinutosConcluidos / countMinutosValidos);
      const h = Math.floor(avgMin / 60);
      const m = avgMin % 60;
      tempoMedioStr = h > 0 ? `${h}h ${m}m` : `${m} min`;
    } else if (concluidos > 0) {
      tempoMedioStr = '~1h 30m (médio)';
    }

    return {
      total: agendamentosFiltrados.length,
      pendentes,
      emAndamento,
      concluidos,
      cancelados,
      tempoMedioStr,
    };
  }, [agendamentosFiltrados]);

  // Exportar para CSV (Excel)
  const handleExportarCSV = () => {
    if (agendamentosFiltrados.length === 0) {
      toast.warning('Nenhum serviço disponível para exportação.');
      return;
    }

    const headers = [
      'Protocolo',
      'Data',
      'Horário',
      'Status',
      'Cliente',
      'Telefone',
      'Filial',
      'Serviço Solicitado',
      'Técnico Responsável',
      'Técnico Finalizador',
      'Tempo de Manutenção',
      'Serviço Executado / Resolução',
      'Concluído Em',
    ];

    const rows = agendamentosFiltrados.map((item) => {
      const tempoManutencao = calcularTempoManutencao(item);
      const relato = item.relatoResolucao ? item.relatoResolucao.replace(/"/g, '""') : '';
      const concluidoEmFmt = item.concluidoEm ? new Date(item.concluidoEm).toLocaleString('pt-BR') : '';

      return [
        `"${item.protocolo || ''}"`,
        `"${formatDateBR(item.dataAgendamento)}"`,
        `"${item.horario || ''}"`,
        `"${item.status || ''}"`,
        `"${(item.clienteNome || '').replace(/"/g, '""')}"`,
        `"${item.clienteTelefone || ''}"`,
        `"${item.filial || ''}"`,
        `"${(item.servicoTipo || '').replace(/"/g, '""')}"`,
        `"${(item.tecnicoResponsavel || '').replace(/"/g, '""')}"`,
        `"${(item.tecnicoFinalizador || '').replace(/"/g, '""')}"`,
        `"${tempoManutencao}"`,
        `"${relato}"`,
        `"${concluidoEmFmt}"`,
      ].join(';');
    });

    const csvContent = '\uFEFF' + [headers.join(';'), ...rows].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `Relatorio_Servicos_JSA_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success('Relatório CSV exportado com sucesso!');
  };

  // Impressão Oficial do Relatório
  const handleImprimir = () => {
    if (agendamentosFiltrados.length === 0) {
      toast.warning('Nenhum dado para imprimir.');
      return;
    }
    setGerandoRelatorio(true);
  };

  const executarImpressao = () => {
    setGerandoRelatorio(false);
    const win = window.open('', '_blank');
    if (!win) {
      toast.warning('Bloqueador de popups impediu a abertura da impressão.');
      return;
    }

    const dataAtual = new Date().toLocaleDateString('pt-BR');
    const horaAtual = new Date().toLocaleTimeString('pt-BR');

    win.document.write(`
      <html>
        <head>
          <title>Relatório de Serviços e Atendimentos - JSA</title>
          <style>
            @page { size: A4 portrait; margin: 12mm 10mm; }
            body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; padding: 0; margin: 0; color: #1e293b; line-height: 1.4; font-size: 11px; }
            .header { border-bottom: 2px solid #0284c7; padding-bottom: 10px; margin-bottom: 12px; display: flex; justify-content: space-between; align-items: flex-end; }
            .brand { font-size: 18px; font-weight: 800; color: #0284c7; letter-spacing: -0.5px; }
            .sub { font-size: 11px; color: #64748b; margin-top: 2px; }
            .meta-header { text-align: right; font-size: 10px; color: #64748b; }
            
            /* KPIs */
            .kpi-row { display: grid; grid-template-columns: repeat(6, 1fr); gap: 8px; margin-bottom: 14px; }
            .kpi-box { border: 1px solid #cbd5e1; border-radius: 6px; padding: 6px 8px; text-align: center; background: #f8fafc; }
            .kpi-lbl { font-size: 9px; text-transform: uppercase; color: #64748b; font-weight: 700; }
            .kpi-num { font-size: 15px; font-weight: 800; margin-top: 2px; }
            
            /* Tabela */
            table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 10px; }
            th { background: #0f172a; color: #ffffff; text-align: left; padding: 6px 8px; font-weight: 700; text-transform: uppercase; font-size: 9px; }
            td { padding: 6px 8px; border-bottom: 1px solid #e2e8f0; vertical-align: top; }
            tr:nth-child(even) td { background: #f8fafc; }
            
            /* Badges de Status */
            .badge { display: inline-block; padding: 2px 6px; border-radius: 4px; font-weight: 700; font-size: 9px; text-transform: uppercase; }
            .badge-concluido { background: #dcfce7; color: #15803d; }
            .badge-andamento { background: #fef3c7; color: #b45309; }
            .badge-pendente { background: #e0f2fe; color: #0369a1; }
            .badge-cancelado { background: #fee2e2; color: #b91c1c; }
            
            .servico-exec { font-size: 9.5px; color: #0f172a; margin-top: 2px; line-height: 1.3; font-weight: 500; }
            .servico-relato { color: #065f46; background: #ecfdf5; padding: 4px 6px; border-radius: 4px; margin-top: 4px; font-size: 9px; border-left: 2px solid #10b981; }

            .footer { margin-top: 24px; padding-top: 10px; border-top: 1px dashed #cbd5e1; display: flex; justify-content: space-between; font-size: 9px; color: #64748b; }
            .assinaturas { display: grid; grid-template-columns: 1fr 1fr; gap: 40px; margin-top: 36px; padding: 0 40px; }
            .linha-ass { border-top: 1px solid #94a3b8; text-align: center; padding-top: 4px; font-size: 10px; font-weight: 600; color: #334155; }
            @media print { body { padding: 0; } }
          </style>
        </head>
        <body>
          <div class="header">
            <div>
              <div class="brand">JSA SOLUÇÕES TECNOLÓGICAS</div>
              <div class="sub">Relatório Consolidado de Serviços e Atendimentos Técnicos</div>
            </div>
            <div class="meta-header">
              <div><strong>Emissão:</strong> ${dataAtual} às ${horaAtual}</div>
              <div><strong>Total Registros:</strong> ${agendamentosFiltrados.length}</div>
            </div>
          </div>

          <div class="kpi-row">
            <div class="kpi-box">
              <div class="kpi-lbl">Total Serviços</div>
              <div class="kpi-num" style="color: #0f172a;">${metricas.total}</div>
            </div>
            <div class="kpi-box">
              <div class="kpi-lbl">Concluídos</div>
              <div class="kpi-num" style="color: #16a34a;">${metricas.concluidos}</div>
            </div>
            <div class="kpi-box">
              <div class="kpi-lbl">Em Andamento</div>
              <div class="kpi-num" style="color: #d97706;">${metricas.emAndamento}</div>
            </div>
            <div class="kpi-box">
              <div class="kpi-lbl">Pendentes</div>
              <div class="kpi-num" style="color: #0284c7;">${metricas.pendentes}</div>
            </div>
            <div class="kpi-box">
              <div class="kpi-lbl">Cancelados</div>
              <div class="kpi-num" style="color: #dc2626;">${metricas.cancelados}</div>
            </div>
            <div class="kpi-box">
              <div class="kpi-lbl">Tempo Médio</div>
              <div class="kpi-num" style="color: #4f46e5; font-size: 13px;">${metricas.tempoMedioStr}</div>
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <th style="width: 75px;">Protocolo</th>
                <th style="width: 80px;">Data/Hora</th>
                <th>Cliente / Filial</th>
                <th style="width: 95px;">Status</th>
                <th>Técnico Responsável</th>
                <th style="width: 110px;">Tempo Manutenção</th>
                <th style="width: 35%;">Serviço Solicitado / Executado</th>
              </tr>
            </thead>
            <tbody>
              ${agendamentosFiltrados.map((item) => {
                const tempo = calcularTempoManutencao(item);
                let badgeClass = 'badge-pendente';
                if (item.status === 'Concluído') badgeClass = 'badge-concluido';
                else if (item.status === 'Em Andamento') badgeClass = 'badge-andamento';
                else if (item.status === 'Cancelado') badgeClass = 'badge-cancelado';

                return `
                  <tr>
                    <td><strong>${item.protocolo}</strong></td>
                    <td>${formatDateBR(item.dataAgendamento)}<br/><span style="color:#64748b;">${item.horario || '-'}</span></td>
                    <td>
                      <strong>${item.clienteNome}</strong><br/>
                      <span style="color: #475569; font-size: 9px;">${item.filial}</span>
                    </td>
                    <td><span class="badge ${badgeClass}">${item.status}</span></td>
                    <td>
                      <strong>${item.tecnicoResponsavel || 'Técnico JSA'}</strong>
                      ${item.tecnicoFinalizador && item.tecnicoFinalizador !== item.tecnicoResponsavel ? `<br/><span style="font-size: 8.5px; color: #16a34a;">Finalizado por: ${item.tecnicoFinalizador}</span>` : ''}
                    </td>
                    <td><strong>${tempo}</strong></td>
                    <td>
                      <div class="servico-exec">🔧 <strong>${item.servicoTipo}</strong></div>
                      ${item.relatoResolucao ? `
                        <div class="servico-relato">
                          <strong>Solução Executada:</strong> ${item.relatoResolucao}
                        </div>
                      ` : ''}
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>

          <div class="assinaturas">
            <div class="linha-ass">Coordenação Técnica JSA</div>
            <div class="linha-ass">Gestão Operacional / Supervisão</div>
          </div>

          <div class="footer">
            <div>JSA Soluções Tecnológicas • Sistema de Gestão Financeira & Operacional</div>
            <div>Página 1 de 1 • Emitido eletronicamente</div>
          </div>
        </body>
      </html>
    `);

    win.document.close();
    win.focus();
    setTimeout(() => {
      win.print();
    }, 450);
  };

  return (
    <div className="agd-modal-backdrop" onClick={onClose}>
      <div
        className="agd-modal-container"
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: '960px', width: '95vw', maxHeight: '90vh' }}
      >
        {/* Header */}
        <div className="agd-modal-header">
          <div>
            <h2>
              <span>📊 Relatório Geral de Serviços & Atendimentos</span>
            </h2>
            <p style={{ margin: '2px 0 0 0', fontSize: '0.8rem', color: '#94a3b8' }}>
              Histórico detalhado de atendimentos, técnicos, tempo de manutenção e serviços executados
            </p>
          </div>
          <button type="button" className="agd-modal-close" onClick={onClose} title="Fechar">
            ✕
          </button>
        </div>

        <div className="agd-modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Barra de Filtros */}
          <div
            style={{
              background: 'rgba(15, 23, 42, 0.6)',
              border: '1px solid rgba(56, 189, 248, 0.2)',
              borderRadius: '8px',
              padding: '12px',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
              gap: '10px',
              alignItems: 'flex-end',
            }}
          >
            {/* Status */}
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', color: '#94a3b8', fontWeight: 600, marginBottom: '4px' }}>
                Status do Serviço
              </label>
              <select
                className="agd-form-select"
                value={filtroStatus}
                onChange={(e) => setFiltroStatus(e.target.value)}
                style={{ height: '36px', fontSize: '0.82rem' }}
              >
                <option value="Todos">Todos os Status</option>
                <option value="Concluídos">✅ Concluídos</option>
                <option value="Em Andamento">⏳ Em Andamento</option>
                <option value="Pendentes">📅 Pendentes (Agendados)</option>
                <option value="Cancelados">❌ Cancelados</option>
              </select>
            </div>

            {/* Técnico */}
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', color: '#94a3b8', fontWeight: 600, marginBottom: '4px' }}>
                Técnico Responsável
              </label>
              <select
                className="agd-form-select"
                value={filtroTecnico}
                onChange={(e) => setFiltroTecnico(e.target.value)}
                style={{ height: '36px', fontSize: '0.82rem' }}
              >
                <option value="Todos">Todos os Técnicos</option>
                {tecnicos.map((tec) => (
                  <option key={tec.id || tec.nome} value={tec.nome}>
                    {tec.nome}
                  </option>
                ))}
              </select>
            </div>

            {/* Filial */}
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', color: '#94a3b8', fontWeight: 600, marginBottom: '4px' }}>
                Filial / Unidade
              </label>
              <select
                className="agd-form-select"
                value={filtroFilial}
                onChange={(e) => setFiltroFilial(e.target.value)}
                style={{ height: '36px', fontSize: '0.82rem' }}
              >
                <option value="Todas">Todas as Filiais</option>
                {FILIAIS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>

            {/* Período */}
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', color: '#94a3b8', fontWeight: 600, marginBottom: '4px' }}>
                Período
              </label>
              <select
                className="agd-form-select"
                value={filtroPeriodo}
                onChange={(e) => setFiltroPeriodo(e.target.value)}
                style={{ height: '36px', fontSize: '0.82rem' }}
              >
                <option value="Todos">Todo o Período</option>
                <option value="Hoje">Hoje</option>
                <option value="Custom">Personalizado...</option>
              </select>
            </div>

            {/* Busca livre */}
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', color: '#94a3b8', fontWeight: 600, marginBottom: '4px' }}>
                Buscar Cliente / Serviço
              </label>
              <input
                type="text"
                className="agd-form-input"
                placeholder="Ex: Supermercado, CFTV..."
                value={termoBusca}
                onChange={(e) => setTermoBusca(e.target.value)}
                style={{ height: '36px', fontSize: '0.82rem' }}
              />
            </div>
          </div>

          {/* Datas personalizadas quando ativo */}
          {filtroPeriodo === 'Custom' && (
            <div style={{ display: 'flex', gap: '10px', alignItems: 'center', background: 'rgba(30, 41, 59, 0.4)', padding: '8px 12px', borderRadius: '6px' }}>
              <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>Filtrar entre:</span>
              <input
                type="date"
                className="agd-form-input"
                value={dataInicio}
                onChange={(e) => setDataInicio(e.target.value)}
                style={{ width: '150px', height: '32px', fontSize: '0.8rem' }}
              />
              <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>até</span>
              <input
                type="date"
                className="agd-form-input"
                value={dataFim}
                onChange={(e) => setDataFim(e.target.value)}
                style={{ width: '150px', height: '32px', fontSize: '0.8rem' }}
              />
            </div>
          )}

          {/* KPI CARDS RESUMO DO RELATÓRIO */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '8px' }}>
            <div className="agd-kpi-card" style={{ padding: '8px 12px' }}>
              <span className="agd-kpi-label">Total Serviços</span>
              <span className="agd-kpi-val" style={{ fontSize: '1.2rem', color: '#f8fafc' }}>
                {metricas.total}
              </span>
            </div>

            <div className="agd-kpi-card" style={{ padding: '8px 12px', borderColor: 'rgba(16, 185, 129, 0.3)' }}>
              <span className="agd-kpi-label" style={{ color: '#34d399' }}>✅ Concluídos</span>
              <span className="agd-kpi-val" style={{ fontSize: '1.2rem', color: '#34d399' }}>
                {metricas.concluidos}
              </span>
            </div>

            <div className="agd-kpi-card" style={{ padding: '8px 12px', borderColor: 'rgba(245, 158, 11, 0.3)' }}>
              <span className="agd-kpi-label" style={{ color: '#fbbf24' }}>⏳ Em Andamento</span>
              <span className="agd-kpi-val" style={{ fontSize: '1.2rem', color: '#fbbf24' }}>
                {metricas.emAndamento}
              </span>
            </div>

            <div className="agd-kpi-card" style={{ padding: '8px 12px', borderColor: 'rgba(56, 189, 248, 0.3)' }}>
              <span className="agd-kpi-label" style={{ color: '#38bdf8' }}>📅 Pendentes</span>
              <span className="agd-kpi-val" style={{ fontSize: '1.2rem', color: '#38bdf8' }}>
                {metricas.pendentes}
              </span>
            </div>

            <div className="agd-kpi-card" style={{ padding: '8px 12px', borderColor: 'rgba(239, 68, 68, 0.3)' }}>
              <span className="agd-kpi-label" style={{ color: '#f87171' }}>❌ Cancelados</span>
              <span className="agd-kpi-val" style={{ fontSize: '1.2rem', color: '#f87171' }}>
                {metricas.cancelados}
              </span>
            </div>

            <div className="agd-kpi-card" style={{ padding: '8px 12px', borderColor: 'rgba(129, 140, 248, 0.3)' }}>
              <span className="agd-kpi-label" style={{ color: '#a5b4fc' }}>⏱️ Tempo Médio</span>
              <span className="agd-kpi-val" style={{ fontSize: '1.05rem', color: '#a5b4fc' }}>
                {metricas.tempoMedioStr}
              </span>
            </div>
          </div>

          {/* Tabela de Visualização */}
          <div
            style={{
              maxHeight: '380px',
              overflowY: 'auto',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              borderRadius: '8px',
            }}
          >
            {agendamentosFiltrados.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '30px', color: '#94a3b8' }}>
                Nenhum serviço encontrado com os filtros selecionados.
              </div>
            ) : (
              <table className="agd-table" style={{ fontSize: '0.85rem' }}>
                <thead>
                  <tr>
                    <th>Protocolo</th>
                    <th>Status</th>
                    <th>Cliente / Filial</th>
                    <th>Data & Horário</th>
                    <th>Técnico Responsável</th>
                    <th>Tempo de Manutenção</th>
                    <th>Serviço Executado / Solução</th>
                  </tr>
                </thead>
                <tbody>
                  {agendamentosFiltrados.map((item) => {
                    const tempoManutencao = calcularTempoManutencao(item);
                    return (
                      <tr key={item.id}>
                        <td>
                          <span style={{ fontFamily: 'monospace', fontWeight: 700, color: '#38bdf8' }}>
                            {item.protocolo}
                          </span>
                        </td>
                        <td>
                          <span
                            style={{
                              display: 'inline-block',
                              padding: '2px 8px',
                              borderRadius: '4px',
                              fontSize: '0.74rem',
                              fontWeight: 700,
                              background:
                                item.status === 'Concluído'
                                  ? 'rgba(16, 185, 129, 0.15)'
                                  : item.status === 'Em Andamento'
                                  ? 'rgba(245, 158, 11, 0.15)'
                                  : item.status === 'Cancelado'
                                  ? 'rgba(239, 68, 68, 0.15)'
                                  : 'rgba(56, 189, 248, 0.15)',
                              color:
                                item.status === 'Concluído'
                                  ? '#34d399'
                                  : item.status === 'Em Andamento'
                                  ? '#fbbf24'
                                  : item.status === 'Cancelado'
                                  ? '#f87171'
                                  : '#38bdf8',
                            }}
                          >
                            ● {item.status}
                          </span>
                        </td>
                        <td>
                          <strong>{item.clienteNome}</strong>
                          <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>{item.filial}</div>
                        </td>
                        <td>
                          {formatDateBR(item.dataAgendamento)}
                          <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>{item.horario || '-'}</div>
                        </td>
                        <td>
                          <span style={{ color: '#34d399', fontWeight: 600 }}>
                            👨‍🔧 {item.tecnicoResponsavel || 'Técnico JSA'}
                          </span>
                          {item.tecnicoFinalizador && item.tecnicoFinalizador !== item.tecnicoResponsavel && (
                            <div style={{ fontSize: '0.72rem', color: '#6ee7b7' }}>
                              Finalizado por: {item.tecnicoFinalizador}
                            </div>
                          )}
                        </td>
                        <td>
                          <span
                            style={{
                              fontFamily: 'monospace',
                              fontWeight: 700,
                              color: item.status === 'Concluído' ? '#a5b4fc' : '#94a3b8',
                            }}
                          >
                            ⏱️ {tempoManutencao}
                          </span>
                        </td>
                        <td style={{ maxWidth: '280px' }}>
                          <div style={{ fontWeight: 600, color: '#f1f5f9' }}>🔧 {item.servicoTipo}</div>
                          {item.relatoResolucao ? (
                            <div
                              style={{
                                fontSize: '0.78rem',
                                color: '#6ee7b7',
                                background: 'rgba(5, 150, 105, 0.1)',
                                padding: '4px 8px',
                                borderRadius: '4px',
                                marginTop: '4px',
                                borderLeft: '2px solid #10b981',
                              }}
                            >
                              <strong>Resolução:</strong> {item.relatoResolucao}
                            </div>
                          ) : (
                            <div style={{ fontSize: '0.75rem', color: '#64748b', fontStyle: 'italic', marginTop: '2px' }}>
                              Aguardando conclusão do serviço
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* Footer com botões de exportação */}
        <div className="agd-modal-footer" style={{ justifyContent: 'space-between' }}>
          <div style={{ fontSize: '0.82rem', color: '#94a3b8' }}>
            Mostrando <strong>{agendamentosFiltrados.length}</strong> de {agendamentos.length} serviços
          </div>

          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              type="button"
              className="btn-agd-secondary"
              onClick={handleExportarCSV}
              title="Baixar planilha CSV compatível com Excel"
            >
              📥 Exportar Excel (CSV)
            </button>
            <button
              type="button"
              className="btn-agd-primary"
              onClick={handleImprimir}
              title="Visualizar e Imprimir Relatório Oficial em PDF"
            >
              🖨️ Imprimir / Salvar PDF
            </button>
          </div>
        </div>

        {gerandoRelatorio && (
          <AmpulhetaProgressoRelatorio
            isOverlay={true}
            duracaoMs={1500}
            titulo="Gerando Relatório de Agendamentos & Serviços..."
            subtitulo="Consolidando atendimentos técnicos, métricas e ordem cronológica..."
            onConcluido={executarImpressao}
          />
        )}
      </div>
    </div>
  );
}
