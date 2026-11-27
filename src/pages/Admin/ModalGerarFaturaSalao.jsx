// src/pages/Admin/ModalGerarFaturaSalao.jsx
import React, { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import ModalPortal from '../../components/Visual Geral do Sistema/ModalPortal';
import {
  salvarFaturaSalao,
  listarFaturasSalao,
  obterDiaVencimentoSalao,
  obterValorMensalFixoSalao,
  salvarValorMensalFixoSalao,
  obterSolicitacaoUpgradeSalao,
  CHAVE_PIX_OFICIAL_JSA,
} from '../../services/salaoBelezaService';
import { salvarConta } from '../../services/contasService';
import { sendTelegramEvent } from '../../utils/telegram';

export default function ModalGerarFaturaSalao({ isOpen, onClose, onSucesso, salao, upgradeData = null }) {
  const [tipoCobranca, setTipoCobranca] = useState('manutencao'); // 'manutencao' | 'upgrade'
  const [solicitacaoUpgrade, setSolicitacaoUpgrade] = useState(null);

  const [valor, setValor] = useState('150.00');
  const [valorFixoMensal, setValorFixoMensal] = useState('150.00');
  const [descricao, setDescricao] = useState('');
  const [mesReferencia, setMesReferencia] = useState('');
  const [vencimento, setVencimento] = useState('');
  const [gerando, setGerando] = useState(false);

  // Informações de histórico e regras de cobrança
  const [totalFaturasEmitidas, setTotalFaturasEmitidas] = useState(0);
  const [diaVencimentoEscolhido, setDiaVencimentoEscolhido] = useState(null);

  useEffect(() => {
    if (isOpen && salao) {
      const hoje = new Date();
      const mesNomes = [
        'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
        'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
      ];
      const mesAnoStr = `${mesNomes[hoje.getMonth()]}/${hoje.getFullYear()}`;
      setMesReferencia(mesAnoStr);

      // Verifica se há solicitação de upgrade pendente
      const upg = upgradeData || obterSolicitacaoUpgradeSalao(salao.id);
      setSolicitacaoUpgrade(upg);

      if (upg) {
        setTipoCobranca('upgrade');
        setDescricao(`Aquisição / Upgrade de Módulo: ${upg.moduloNome} • ${salao.nome || 'Salão de Beleza'}`);
        setValor('80.00'); // Valor sugerido para o admin ajustar livremente
      } else {
        setTipoCobranca('manutencao');
        setDescricao(`Manutenção do Sistema JSA • ${salao.nome || 'Salão de Beleza'}`);
      }

      // 1. Carrega histórico de faturas deste salão
      const faturas = listarFaturasSalao(salao.id);
      const qtd = faturas.length;
      setTotalFaturasEmitidas(qtd);

      // 2. Verifica se o salão já escolheu seu dia de vencimento mensal
      const diaSalvo = obterDiaVencimentoSalao(salao.id);
      setDiaVencimentoEscolhido(diaSalvo);

      // 3. Verifica valor mensal fixo salvo para o salão
      const valorFixo = obterValorMensalFixoSalao(salao.id);
      if (valorFixo && Number(valorFixo) > 0) {
        setValorFixoMensal(Number(valorFixo).toFixed(2));
      } else {
        setValorFixoMensal('150.00');
      }

      // 4. Se for manutenção a partir da 3ª fatura (qtd >= 2) e já tiver valor fixo
      if (!upg) {
        if (qtd >= 2 && valorFixo && Number(valorFixo) > 0) {
          setValor(Number(valorFixo).toFixed(2));
        } else if (qtd === 0) {
          setValor('150.00');
        }
      }

      // 5. Calcula vencimento com base no dia escolhido ou 5 dias a frente
      const anoAtual = hoje.getFullYear();
      const mesAtual = hoje.getMonth() + 1;
      if (diaSalvo) {
        const ultDia = new Date(anoAtual, mesAtual, 0).getDate();
        const dAjustado = Math.min(Number(diaSalvo), ultDia);
        setVencimento(`${anoAtual}-${String(mesAtual).padStart(2, '0')}-${String(dAjustado).padStart(2, '0')}`);
      } else {
        const dataVenc = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);
        setVencimento(dataVenc);
      }
    }
  }, [isOpen, salao, upgradeData]);

  if (!isOpen || !salao) return null;

  const numProximaFatura = totalFaturasEmitidas + 1;
  const ehFaturaManual = numProximaFatura <= 2;
  const ehUpgrade = tipoCobranca === 'upgrade' && solicitacaoUpgrade;

  const handleSubmit = async (e) => {
    e.preventDefault();
    const valNum = Number(String(valor).replace(',', '.'));
    if (isNaN(valNum) || valNum <= 0) {
      toast.warn('⚠️ Informe um valor válido para a fatura.');
      return;
    }
    if (!vencimento) {
      toast.warn('⚠️ Informe a data de vencimento da fatura.');
      return;
    }

    setGerando(true);
    try {
      if (ehUpgrade) {
        // ==========================================
        // FLUXO DE EMISSÃO DE FATURA DE UPGRADE
        // ==========================================
        const faturaId = `FAT-UPG-${Date.now()}`;
        const contaId = Date.now();

        // 1. Cria Conta a Receber no Financeiro
        const novaContaReceber = {
          id: contaId,
          descricao: `Upgrade de Módulo (${solicitacaoUpgrade.moduloNome}) - ${salao.nome}`,
          tipo: 'Receber',
          categoria: 'Upgrade de Módulo / Sistema',
          valor: valNum,
          vencimento: vencimento,
          status: 'Pendente',
          cliente: salao.nome,
          salaoId: salao.id,
          faturaSalaoId: faturaId,
          chavePix: CHAVE_PIX_OFICIAL_JSA,
          observacao: `${descricao.trim()} • Ref: ${mesReferencia} • Módulo: ${solicitacaoUpgrade.moduloNome}`,
          editada: false,
          aguardandoValidacao: false,
          comprovanteUrl: null,
        };

        await salvarConta(novaContaReceber, { silencioso: true });

        // 2. Salva a Fatura ativa do Salão
        salvarFaturaSalao(salao.id, {
          id: faturaId,
          valor: valNum,
          descricao: descricao.trim() || `Upgrade de Módulo: ${solicitacaoUpgrade.moduloNome} • ${salao.nome}`,
          mesReferencia,
          vencimento,
          contaReceberId: contaId,
          salaoNome: salao.nome,
          status: 'pendente',
          tipo: 'upgrade',
          moduloLiberadoAposPagamento: solicitacaoUpgrade.moduloId,
          moduloNome: solicitacaoUpgrade.moduloNome,
          aguardandoDefinicaoDia: false,
        });

        // 3. Atualiza chamado correspondente em chamados_db
        const raw = localStorage.getItem('chamados_db');
        if (raw) {
          try {
            const lista = JSON.parse(raw);
            const chm = lista.find(
              (c) =>
                c.tipo === 'upgrade_modulo' &&
                c.salaoId === salao.id &&
                (!solicitacaoUpgrade.moduloId || c.moduloId === solicitacaoUpgrade.moduloId)
            );
            if (chm) {
              chm.status = 'Fatura Emitida';
              chm.faturaId = faturaId;
              chm.valorFatura = valNum;
              chm.respostas = chm.respostas || [];
              chm.respostas.push({
                autor: 'Administração JSA',
                texto: `💳 Fatura SYS_JSA de Upgrade emitida no valor de R$ ${valNum.toFixed(2).replace('.', ',')} com vencimento para ${vencimento.split('-').reverse().join('/')}. Efetue o pagamento via PIX para liberação imediata do módulo no seu sistema.`,
                data: new Date().toLocaleString('pt-BR'),
              });
              localStorage.setItem('chamados_db', JSON.stringify(lista));
            }
          } catch (e) {}
        }

        // 4. Notifica Telegram
        sendTelegramEvent({
          title: '💳 Fatura de Upgrade de Módulo Emitida pelo Admin',
          emoji: '💳',
          lines: [
            `Salão: ${salao.nome}`,
            `Módulo: ${solicitacaoUpgrade.moduloNome}`,
            `Valor Definido pelo Admin: R$ ${valNum.toFixed(2).replace('.', ',')}`,
            `Vencimento: ${vencimento.split('-').reverse().join('/')}`,
            `Chave PIX: ${CHAVE_PIX_OFICIAL_JSA}`,
          ],
        });

        toast.success(
          `💳 Fatura de Upgrade do módulo "${solicitacaoUpgrade.moduloNome}" gerada no valor de R$ ${valNum.toFixed(2).replace('.', ',')} para "${salao.nome}"!`
        );
      } else {
        // ==========================================
        // FLUXO DE EMISSÃO DE FATURA DE MANUTENÇÃO
        // ==========================================
        const valFixoNum = Number(String(valorFixoMensal).replace(',', '.'));
        if (!isNaN(valFixoNum) && valFixoNum > 0) {
          salvarValorMensalFixoSalao(salao.id, valFixoNum);
        }

        const faturaId = `FAT-${Date.now()}`;
        const contaId = Date.now();

        const novaContaReceber = {
          id: contaId,
          descricao: `Manutenção do Sistema - ${salao.nome}`,
          tipo: 'Receber',
          categoria: 'Mensalidade Salão / Sistema',
          valor: valNum,
          vencimento: vencimento,
          status: 'Pendente',
          cliente: salao.nome,
          salaoId: salao.id,
          faturaSalaoId: faturaId,
          chavePix: CHAVE_PIX_OFICIAL_JSA,
          observacao: `${descricao.trim()} • Ref: ${mesReferencia} • Vencimento: ${vencimento}${diaVencimentoEscolhido ? ` • Dia Venc: ${diaVencimentoEscolhido}` : ' • Aguardando escolha de dia pelo salão'}`,
          editada: false,
          aguardandoValidacao: false,
          comprovanteUrl: null,
        };

        await salvarConta(novaContaReceber, { silencioso: true });

        salvarFaturaSalao(salao.id, {
          id: faturaId,
          valor: valNum,
          descricao: descricao.trim() || `Manutenção do Sistema JSA • ${salao.nome}`,
          mesReferencia,
          vencimento,
          contaReceberId: contaId,
          salaoNome: salao.nome,
          status: 'pendente',
          tipo: 'manutencao',
          aguardandoDefinicaoDia: !diaVencimentoEscolhido,
        });

        sendTelegramEvent({
          title: `Fatura de Manutenção Emitida (${numProximaFatura}ª Fatura)`,
          emoji: '💳',
          lines: [
            `Salão: ${salao.nome}`,
            `Responsável: ${salao.responsavel || 'Não informado'}`,
            `Valor: R$ ${valNum.toFixed(2).replace('.', ',')}`,
            `Vencimento: ${vencimento.split('-').reverse().join('/')}`,
            `Tipo: ${ehFaturaManual ? 'Valor Manual (1ª/2ª fatura)' : 'Valor Recorrente Fixado'}`,
            `Valor Fixo Salvo: R$ ${valFixoNum.toFixed(2).replace('.', ',')}`,
            `Dia Vencimento: ${diaVencimentoEscolhido ? `Todo dia ${diaVencimentoEscolhido}` : 'Salão escolherá via modal'}`,
            `Chave PIX: ${CHAVE_PIX_OFICIAL_JSA}`,
          ],
        });

        toast.success(
          `💳 ${numProximaFatura}ª Fatura de R$ ${valNum.toFixed(2).replace('.', ',')} gerada com sucesso para o salão "${salao.nome}"!`
        );
      }

      if (onSucesso) onSucesso();
      onClose();
    } catch (err) {
      console.error('Erro ao gerar fatura do salão:', err);
      toast.error('Erro ao gerar fatura: ' + (err.message || 'Tente novamente.'));
    } finally {
      setGerando(false);
    }
  };

  return (
    <ModalPortal>
      <div
        className="modal-overlay"
        onClick={onClose}
        style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(0, 0, 0, 0.82)',
          backdropFilter: 'blur(6px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 999999,
          padding: '16px',
        }}
      >
        <div
          className="modal-content"
          onClick={(e) => e.stopPropagation()}
          style={{
            background: '#0d131f',
            border: ehUpgrade ? '1px solid #ec4899' : '1px solid rgba(236, 72, 153, 0.35)',
            borderRadius: '16px',
            width: '100%',
            maxWidth: '560px',
            boxShadow: ehUpgrade ? '0 20px 60px rgba(0,0,0,0.7), 0 0 35px rgba(236, 72, 153, 0.3)' : '0 20px 60px rgba(0, 0, 0, 0.6)',
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
            animation: 'fadeInModal 0.25s ease-out',
            maxHeight: '92vh',
          }}
        >
          {/* Header do Modal */}
          <div
            style={{
              padding: '16px 20px',
              background: ehUpgrade
                ? 'linear-gradient(135deg, rgba(236, 72, 153, 0.25) 0%, rgba(139, 92, 246, 0.2) 100%)'
                : 'linear-gradient(135deg, rgba(236, 72, 153, 0.15) 0%, rgba(139, 92, 246, 0.15) 100%)',
              borderBottom: '1px solid #1e293b',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <span style={{ fontSize: '24px' }}>{ehUpgrade ? '🚀' : '💳'}</span>
              <div>
                <h3 style={{ margin: 0, fontSize: '15.5px', color: '#f8fafc', fontWeight: 800 }}>
                  {ehUpgrade ? 'Emitir Fatura de Upgrade de Módulo' : 'Gerar Fatura de Manutenção do Salão'}
                </h3>
                <span style={{ fontSize: '11.5px', color: '#94a3b8' }}>
                  Salão: <strong style={{ color: '#ec4899' }}>{salao.nome}</strong>
                </span>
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
                lineHeight: 1,
              }}
            >
              ✕
            </button>
          </div>

          {/* Formulário com Scroll se necessário */}
          <form onSubmit={handleSubmit} style={{ padding: '20px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {/* Se houver solicitação de upgrade, exibe seletor de tipo */}
            {solicitacaoUpgrade && (
              <div style={{ display: 'flex', gap: '8px', background: '#090d16', padding: '4px', borderRadius: '10px', border: '1px solid rgba(255, 255, 255, 0.08)' }}>
                <button
                  type="button"
                  onClick={() => {
                    setTipoCobranca('upgrade');
                    setDescricao(`Aquisição / Upgrade de Módulo: ${solicitacaoUpgrade.moduloNome} • ${salao.nome}`);
                    setValor('80.00');
                  }}
                  style={{
                    flex: 1,
                    padding: '8px 12px',
                    borderRadius: '8px',
                    border: 'none',
                    background: tipoCobranca === 'upgrade' ? 'linear-gradient(135deg, #ec4899, #8b5cf6)' : 'transparent',
                    color: tipoCobranca === 'upgrade' ? '#ffffff' : '#94a3b8',
                    fontWeight: 800,
                    fontSize: '11.5px',
                    cursor: 'pointer',
                  }}
                >
                  🚀 Upgrade ({solicitacaoUpgrade.moduloNome})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTipoCobranca('manutencao');
                    setDescricao(`Manutenção do Sistema JSA • ${salao.nome}`);
                    setValor(valorFixoMensal || '150.00');
                  }}
                  style={{
                    flex: 1,
                    padding: '8px 12px',
                    borderRadius: '8px',
                    border: 'none',
                    background: tipoCobranca === 'manutencao' ? 'linear-gradient(135deg, #10b981, #059669)' : 'transparent',
                    color: tipoCobranca === 'manutencao' ? '#ffffff' : '#94a3b8',
                    fontWeight: 800,
                    fontSize: '11.5px',
                    cursor: 'pointer',
                  }}
                >
                  🔄 Manutenção Regular
                </button>
              </div>
            )}

            {/* Informações da Cobrança */}
            {ehUpgrade ? (
              <div
                style={{
                  padding: '12px 14px',
                  borderRadius: '10px',
                  background: 'linear-gradient(135deg, rgba(236, 72, 153, 0.15) 0%, rgba(139, 92, 246, 0.15) 100%)',
                  border: '1.5px solid #ec4899',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '4px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontSize: '18px' }}>🚀</span>
                  <strong style={{ color: '#f472b6', fontSize: '13px' }}>
                    Aquisição de Módulo: {solicitacaoUpgrade.moduloNome}
                  </strong>
                </div>
                <p style={{ margin: 0, fontSize: '12px', color: '#cbd5e1', lineHeight: '1.4' }}>
                  O salão solicitou a inclusão deste segmento. O valor abaixo será cobrado como <strong>Fatura SYS_JSA</strong> da diferença. Assim que o salão pagar, o módulo será ativado automaticamente.
                </p>
                {solicitacaoUpgrade.observacao && (
                  <span style={{ fontSize: '11.5px', color: '#38bdf8', marginTop: '2px', fontStyle: 'italic' }}>
                    Obs do cliente: "{solicitacaoUpgrade.observacao}"
                  </span>
                )}
              </div>
            ) : (
              <div
                style={{
                  padding: '12px 14px',
                  borderRadius: '10px',
                  background: ehFaturaManual
                    ? 'linear-gradient(135deg, rgba(245, 158, 11, 0.15) 0%, rgba(234, 179, 8, 0.2) 100%)'
                    : 'linear-gradient(135deg, rgba(16, 185, 129, 0.15) 0%, rgba(5, 150, 105, 0.2) 100%)',
                  border: `1.5px solid ${ehFaturaManual ? '#f59e0b' : '#10b981'}`,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '4px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontSize: '16px' }}>{ehFaturaManual ? '📍' : '🔄'}</span>
                  <strong style={{ color: ehFaturaManual ? '#fde047' : '#34d399', fontSize: '13px' }}>
                    {numProximaFatura}ª Fatura de Manutenção • {ehFaturaManual ? 'Inserção Manual de Valor' : 'Valor Fixo Automatizado'}
                  </strong>
                </div>
                <p style={{ margin: 0, fontSize: '12px', color: '#cbd5e1', lineHeight: '1.4' }}>
                  {ehFaturaManual
                    ? 'Regra do Sistema: As 2 primeiras faturas precisam que o Administrador insira o valor manualmente.'
                    : 'Regra do Sistema: A partir da 3ª fatura, o sistema gera as cobranças automaticamente todos os meses.'}
                </p>
              </div>
            )}

            {/* Informações da Chave e Estabelecimento */}
            <div
              style={{
                background: '#0a0f1d',
                border: '1px solid #1e293b',
                borderRadius: '10px',
                padding: '10px 14px',
                display: 'flex',
                flexDirection: 'column',
                gap: '4px',
                fontSize: '12px',
                color: '#cbd5e1',
              }}
            >
              <div><strong>🏢 Salão:</strong> {salao.nome} • <strong>👤 Resp:</strong> {salao.responsavel || 'Não informado'}</div>
              <div><strong>🔑 Chave PIX Oficial JSA:</strong> <code style={{ color: '#38bdf8', background: 'rgba(56, 189, 248, 0.15)', padding: '2px 6px', borderRadius: '4px' }}>{CHAVE_PIX_OFICIAL_JSA}</code></div>
            </div>

            {/* Grid de Valores */}
            <div style={{ display: 'grid', gridTemplateColumns: ehUpgrade ? '1fr' : '1fr 1fr', gap: '14px' }}>
              {/* Valor desta Fatura */}
              <div>
                <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 700, color: '#f8fafc', marginBottom: '6px' }}>
                  {ehUpgrade ? '💰 Valor da Diferença / Aquisição do Módulo (R$): *' : '💰 Valor Desta Fatura (R$): *'}
                </label>
                <div style={{ position: 'relative' }}>
                  <span style={{ position: 'absolute', left: '12px', top: '10px', color: ehUpgrade ? '#ec4899' : '#10b981', fontWeight: 800 }}>R$</span>
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    required
                    value={valor}
                    onChange={(e) => setValor(e.target.value)}
                    placeholder="80.00"
                    style={{
                      width: '100%',
                      padding: '10px 12px 10px 38px',
                      background: '#1e293b',
                      border: `1.5px solid ${ehUpgrade ? '#ec4899' : '#10b981'}`,
                      borderRadius: '8px',
                      color: '#ffffff',
                      fontSize: '15px',
                      fontWeight: 800,
                      outline: 'none',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>
                <span style={{ fontSize: '11px', color: '#94a3b8', display: 'block', marginTop: '4px' }}>
                  {ehUpgrade ? 'Valor estipulado pelo ADMIN para a aquisição deste módulo.' : ehFaturaManual ? 'Valor definido manualmente pelo Admin.' : 'Valor cobrado nesta emissão.'}
                </span>
              </div>

              {/* Valor Fixo Mensal a partir da 3ª Fatura (oculto no Upgrade) */}
              {!ehUpgrade && (
                <div>
                  <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 700, color: '#f8fafc', marginBottom: '6px' }}>
                    🔒 Fixar Valor Mensal (R$): *
                  </label>
                  <div style={{ position: 'relative' }}>
                    <span style={{ position: 'absolute', left: '12px', top: '10px', color: '#38bdf8', fontWeight: 800 }}>R$</span>
                    <input
                      type="number"
                      step="0.01"
                      min="1"
                      required
                      value={valorFixoMensal}
                      onChange={(e) => setValorFixoMensal(e.target.value)}
                      placeholder="150.00"
                      style={{
                        width: '100%',
                        padding: '10px 12px 10px 38px',
                        background: '#1e293b',
                        border: '1.5px solid #38bdf8',
                        borderRadius: '8px',
                        color: '#38bdf8',
                        fontSize: '15px',
                        fontWeight: 800,
                        outline: 'none',
                        boxSizing: 'border-box',
                      }}
                    />
                  </div>
                  <span style={{ fontSize: '11px', color: '#94a3b8', display: 'block', marginTop: '4px' }}>
                    Valor padrão das faturas mensais (a partir da 3ª).
                  </span>
                </div>
              )}
            </div>

            {/* Mês de Referência e Data de Vencimento */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                  🗓️ Mês de Referência:
                </label>
                <input
                  type="text"
                  required
                  value={mesReferencia}
                  onChange={(e) => setMesReferencia(e.target.value)}
                  placeholder="Ex: Novembro/2026"
                  style={{
                    width: '100%',
                    padding: '9px 12px',
                    background: '#1e293b',
                    border: '1px solid #334155',
                    borderRadius: '8px',
                    color: '#f8fafc',
                    fontSize: '13px',
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                  ⏰ Data de Vencimento: *
                </label>
                <input
                  type="date"
                  required
                  value={vencimento}
                  onChange={(e) => setVencimento(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '9px 12px',
                    background: '#1e293b',
                    border: '1px solid #334155',
                    borderRadius: '8px',
                    color: '#f8fafc',
                    fontSize: '13px',
                    boxSizing: 'border-box',
                  }}
                />
              </div>
            </div>

            {/* Descrição / Observação */}
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                📝 Descrição do Lançamento:
              </label>
              <input
                type="text"
                value={descricao}
                onChange={(e) => setDescricao(e.target.value)}
                placeholder="Ex: Upgrade de Módulo • Studio Cris Cândido"
                style={{
                  width: '100%',
                  padding: '9px 12px',
                  background: '#1e293b',
                  border: '1px solid #334155',
                  borderRadius: '8px',
                  color: '#f8fafc',
                  fontSize: '13px',
                  boxSizing: 'border-box',
                }}
              />
            </div>

            {/* Botões do Rodapé */}
            <div style={{ display: 'flex', gap: '10px', marginTop: '10px', borderTop: '1px solid #1e293b', paddingTop: '16px' }}>
              <button
                type="button"
                onClick={onClose}
                disabled={gerando}
                style={{
                  flex: 1,
                  padding: '10px',
                  borderRadius: '8px',
                  background: '#1e293b',
                  color: '#94a3b8',
                  border: '1px solid #334155',
                  cursor: gerando ? 'not-allowed' : 'pointer',
                  fontWeight: 700,
                  fontSize: '13px',
                }}
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={gerando}
                style={{
                  flex: 2,
                  padding: '10px',
                  borderRadius: '8px',
                  background: ehUpgrade
                    ? 'linear-gradient(135deg, #ec4899 0%, #8b5cf6 100%)'
                    : 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                  color: '#ffffff',
                  border: 'none',
                  cursor: gerando ? 'not-allowed' : 'pointer',
                  fontWeight: 800,
                  fontSize: '13.5px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  boxShadow: ehUpgrade ? '0 4px 14px rgba(236, 72, 153, 0.4)' : '0 4px 14px rgba(16, 185, 129, 0.35)',
                  opacity: gerando ? 0.7 : 1,
                }}
              >
                <span>{ehUpgrade ? '🚀' : '💳'}</span>
                <span>{gerando ? 'Gerando Fatura...' : ehUpgrade ? 'Gerar Fatura do Upgrade' : 'Gerar Fatura'}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </ModalPortal>
  );
}
