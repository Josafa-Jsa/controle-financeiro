// src/components/Modais/ModalEnvioEmMassa.jsx
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { toast } from 'react-toastify';
import ModalAdicionarItemEnvio from './ModalAdicionarItemEnvio';
import ModalPortal from '../../components/Visual Geral do Sistema/ModalPortal';
import { gerarGuiaTransferenciaUniformePDF } from '../../utils/gerarGuiaTransferenciaUniformePDF';
import { getUser, isAdmin } from '../../auth/auth';
import {
  gerarProximoNumeroEnvio,
  salvarRascunhoUniforme,
  excluirRascunhoUniforme,
  consultarProximoProtocoloUniforme,
  reservarProximoProtocoloUniforme,
  concluirFichaImpressaUniforme,
} from '../../services/uniformesService';
import '../../components/Visual Geral do Sistema/modal.css';
import './uniformes.css';

export const FILIAIS_BASE = [
  'Filial 1',
  'Filial 2',
  'Filial 3',
  'Filial 4',
  'Filial 5',
  'Filial 6',
  'Filial 7',
];

export function getFiliaisDisponiveis(user) {
  const isAdm = isAdmin(user);
  if (isAdm) {
    return [...FILIAIS_BASE, 'Filial Particular'];
  }
  return FILIAIS_BASE;
}

export default function ModalEnvioEmMassa({
  isOpen,
  onClose,
  estoque = [],
  onConfirmarEnvio,
  rascunhoAtivo,
  onRascunhosChange,
  fichaImpressaAtiva = null,
  onFichaImpressaConcluida,
}) {
  const user = getUser();
  const usuarioNomePadrao = user?.name || user?.nome || 'Operador';
  const filiaisDisponiveis = useMemo(() => getFiliaisDisponiveis(user), [user]);

  const [numeroEnvio, setNumeroEnvio] = useState('');
  const [filial, setFilial] = useState('Filial 1');
  const [enviadoPor, setEnviadoPor] = useState(usuarioNomePadrao);
  const [quemIraReceber, setQuemIraReceber] = useState('');
  const [funcaoRecebedor, setFuncaoRecebedor] = useState('');
  const [motorista, setMotorista] = useState('');
  const [observacoes, setObservacoes] = useState('');
  const [itens, setItens] = useState([]);
  const [modalItemAberto, setModalItemAberto] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [protocoloGlobalAtual, setProtocoloGlobalAtual] = useState('');
  const draftIdRef = useRef(null);
  const foiFinalizadoRef = useRef(false);

  const temDadosEnvio = () =>
    Boolean(
      quemIraReceber.trim() ||
      funcaoRecebedor.trim() ||
      motorista.trim() ||
      observacoes.trim() ||
      itens.length > 0
    );

  useEffect(() => {
    if (isOpen) {
      foiFinalizadoRef.current = false;
      const u = getUser();
      if (fichaImpressaAtiva) {
        const d = rascunhoAtivo?.dados || {};
        draftIdRef.current = rascunhoAtivo?.id || `draft_ficha_${fichaImpressaAtiva.protocolo || Date.now()}`;
        setNumeroEnvio(d.numeroEnvio || fichaImpressaAtiva.codigoRegistro || fichaImpressaAtiva.protocolo || gerarProximoNumeroEnvio());
        setProtocoloGlobalAtual(fichaImpressaAtiva.protocolo || '');
        setFilial(d.filial || '');
        setEnviadoPor(d.enviadoPor || '');
        setQuemIraReceber(d.quemIraReceber || '');
        setFuncaoRecebedor(d.funcaoRecebedor || '');
        setMotorista(d.motorista || '');
        setObservacoes(d.observacoes || '');
        setItens(Array.isArray(d.itens) ? d.itens : []);
      } else if (rascunhoAtivo && rascunhoAtivo.dados) {
        draftIdRef.current = rascunhoAtivo.id;
        const d = rascunhoAtivo.dados;
        setNumeroEnvio(d.numeroEnvio || gerarProximoNumeroEnvio());
        setFilial(d.filial || 'Filial 1');
        setEnviadoPor(d.enviadoPor || u?.name || u?.nome || 'Operador');
        setQuemIraReceber(d.quemIraReceber || '');
        setFuncaoRecebedor(d.funcaoRecebedor || '');
        setMotorista(d.motorista || '');
        setObservacoes(d.observacoes || '');
        setItens(Array.isArray(d.itens) ? d.itens : []);
      } else {
        draftIdRef.current = `draft_envio_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
        setNumeroEnvio(gerarProximoNumeroEnvio());
        consultarProximoProtocoloUniforme()
          .then((info) => {
            if (info?.proximoCodigoRegistro) setNumeroEnvio(info.proximoCodigoRegistro);
            if (info?.proximoProtocoloFicha) setProtocoloGlobalAtual(info.proximoProtocoloFicha);
          })
          .catch(() => {});
        setFilial('Filial 1');
        setEnviadoPor(u?.name || u?.nome || 'Operador');
        setQuemIraReceber('');
        setFuncaoRecebedor('');
        setMotorista('');
        setObservacoes('');
        setItens([]);
      }
      setModalItemAberto(false);
    }
  }, [isOpen, rascunhoAtivo, fichaImpressaAtiva]);

  // Auto-salva rascunho do envio em massa no banco para compartilhamento com a filial
  useEffect(() => {
    if (!isOpen || foiFinalizadoRef.current) return;
    if (!temDadosEnvio()) return;

    const timer = setTimeout(() => {
      const total = itens.reduce((acc, i) => acc + (Number(i.quantidade) || 0), 0);
      salvarRascunhoUniforme({
        id: draftIdRef.current,
        tipo: 'ENVIO_MASSA',
        identificador: `Envio p/ ${filial}${quemIraReceber.trim() ? ` (${quemIraReceber.trim()})` : ''}`,
        detalhes: `${itens.length} item(ns) • ${total} peça(s)`,
        dados: {
          numeroEnvio,
          filial,
          enviadoPor,
          quemIraReceber,
          funcaoRecebedor,
          motorista,
          observacoes,
          itens,
        },
      });
      onRascunhosChange?.();
    }, 650);

    return () => clearTimeout(timer);
  }, [isOpen, numeroEnvio, filial, enviadoPor, quemIraReceber, funcaoRecebedor, motorista, observacoes, itens, onRascunhosChange]);

  const handleFechar = () => {
    if (!foiFinalizadoRef.current && temDadosEnvio()) {
      const total = itens.reduce((acc, i) => acc + (Number(i.quantidade) || 0), 0);
      salvarRascunhoUniforme({
        id: draftIdRef.current,
        tipo: 'ENVIO_MASSA',
        identificador: `Envio p/ ${filial}${quemIraReceber.trim() ? ` (${quemIraReceber.trim()})` : ''}`,
        detalhes: `${itens.length} item(ns) • ${total} peça(s)`,
        dados: {
          numeroEnvio,
          filial,
          enviadoPor,
          quemIraReceber,
          funcaoRecebedor,
          motorista,
          observacoes,
          itens,
        },
      });
      onRascunhosChange?.();
      toast.info('Envio em andamento salvo em rascunho para sua filial.');
    }
    onClose();
  };

  useEffect(() => {
    const onEsc = (e) => e.key === 'Escape' && isOpen && !modalItemAberto && handleFechar();
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [isOpen, modalItemAberto, numeroEnvio, filial, enviadoPor, quemIraReceber, funcaoRecebedor, motorista, observacoes, itens]);

  if (!isOpen) return null;

  const handleAdicionarItem = (novoItem) => {
    setItens((prev) => {
      // Se já existe o mesmo departamento, tamanho e estado, soma a quantidade
      const idx = prev.findIndex(
        (i) =>
          i.departamento === novoItem.departamento &&
          i.tamanho === novoItem.tamanho &&
          i.estado === novoItem.estado
      );
      if (idx !== -1) {
        const atualizados = [...prev];
        atualizados[idx].quantidade += novoItem.quantidade;
        return atualizados;
      }
      return [...prev, novoItem];
    });
  };

  const handleRemoverItem = (index) => {
    setItens((prev) => prev.filter((_, idx) => idx !== index));
  };

  const totalPecas = itens.reduce((acc, i) => acc + (Number(i.quantidade) || 0), 0);

  const validarCamposGerais = () => {
    if (!filial || !filial.trim()) {
      toast.warn('Selecione a filial de destino anotada na ficha impressa.');
      return false;
    }
    if (!enviadoPor.trim()) {
      toast.warn('Informe quem está enviando os uniformes.');
      return false;
    }
    if (!quemIraReceber.trim()) {
      toast.warn('Informe quem irá receber os uniformes na filial de destino.');
      return false;
    }
    if (itens.length === 0) {
      toast.warn('Adicione ao menos um uniforme ao lote de envio.');
      return false;
    }
    return true;
  };

  const handleImprimirGuia = async () => {
    if (!validarCamposGerais()) return;
    const numOficial = (numeroEnvio || '').trim() || gerarProximoNumeroEnvio();
    const dadosParaPDF = {
      numero: numOficial,
      numeroEnvio: numOficial,
      filial,
      enviadoPor: enviadoPor.trim(),
      quemIraReceber: quemIraReceber.trim(),
      funcaoRecebedor: funcaoRecebedor.trim(),
      motorista: motorista.trim() || 'Logística / Próprio',
      observacoes: observacoes.trim(),
      responsavel: enviadoPor.trim(),
      itens,
    };
    const doc = await gerarGuiaTransferenciaUniformePDF(dadosParaPDF);
    doc.save(`Guia_Transferencia_${numOficial.replace(/\W+/g, '_')}_${filial.replace(/\s+/g, '_')}.pdf`);
    toast.info('📄 Guia de Transferência e Romaneio gerado com sucesso!');
  };

  const handleConfirmar = async () => {
    if (!validarCamposGerais()) return;

    const numOficial = (numeroEnvio || '').trim() || gerarProximoNumeroEnvio();
    setSalvando(true);
    try {
      await onConfirmarEnvio({
        numeroEnvio: numOficial,
        filialOrigem: user?.filial || 'Filial 1',
        filial,
        enviadoPor: enviadoPor.trim(),
        quemIraReceber: quemIraReceber.trim(),
        funcaoRecebedor: funcaoRecebedor.trim(),
        motorista: motorista.trim(),
        observacoes: fichaImpressaAtiva
          ? `[Ficha Impressa ${fichaImpressaAtiva.protocolo}] ${observacoes.trim()}`.trim()
          : observacoes.trim(),
        responsavel: enviadoPor.trim(),
        itens,
      });

      if (fichaImpressaAtiva?.protocolo) {
        await concluirFichaImpressaUniforme(fichaImpressaAtiva.protocolo, {
          numeroEnvio: numOficial,
          filial,
          totalPecas,
        });
        onFichaImpressaConcluida?.(fichaImpressaAtiva);
      }

      // Gera e baixa automaticamente a Guia oficial de Romaneio com o número e QR code
      try {
        const dadosParaPDF = {
          numero: numOficial,
          numeroEnvio: numOficial,
          filial,
          enviadoPor: enviadoPor.trim(),
          quemIraReceber: quemIraReceber.trim(),
          funcaoRecebedor: funcaoRecebedor.trim(),
          motorista: motorista.trim() || 'Logística / Próprio',
          observacoes: observacoes.trim(),
          responsavel: enviadoPor.trim(),
          itens,
        };
        const doc = await gerarGuiaTransferenciaUniformePDF(dadosParaPDF);
        doc.save(`Guia_Transferencia_${numOficial.replace(/\W+/g, '_')}_${filial.replace(/\s+/g, '_')}.pdf`);
      } catch (pdfErr) {
        console.warn('Erro ao auto-baixar PDF da guia:', pdfErr);
      }

      foiFinalizadoRef.current = true;
      if (draftIdRef.current) {
        excluirRascunhoUniforme(draftIdRef.current);
      }
      onRascunhosChange?.();
      toast.success(`Envio #${numOficial} com ${totalPecas} peça(s) registrado com sucesso! Alerta de carga a caminho emitido para ${filial}.`);
      onClose();
    } catch (err) {
      console.error('Erro ao processar envio em massa de uniformes:', err);
      toast.error('Erro ao registrar o envio em massa.');
    } finally {
      setSalvando(false);
    }
  };

  return (
    <ModalPortal>
      <div className="modal-overlay" onClick={handleFechar} role="dialog" aria-modal="true">
      <div
        className="modal-box uniformes-modal-box"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabeçalho */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '10px',
            borderBottom: '1px solid #1e293b',
            paddingBottom: '10px',
          }}
        >
          <div style={{ width: '100%' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
              <h2 style={{ margin: 0, fontSize: '18px', color: '#f8fafc', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span>🚚</span> Envio de Uniformes em Massa (Transferência para Filiais)
              </h2>
              {(fichaImpressaAtiva?.protocolo || protocoloGlobalAtual) && (
                <span
                  style={{
                    background: 'rgba(14, 165, 233, 0.14)',
                    border: '1px solid rgba(56, 189, 248, 0.45)',
                    color: '#38bdf8',
                    padding: '3px 9px',
                    borderRadius: '999px',
                    fontSize: '11px',
                    fontWeight: 800,
                  }}
                >
                  📋 Protocolo: {fichaImpressaAtiva?.protocolo || protocoloGlobalAtual}
                </span>
              )}
            </div>
            <p style={{ margin: '3px 0 0', fontSize: '12px', color: '#94a3b8' }}>
              Configure a transferência de lotes de uniformes para Filial 2, Filial 3, Filial 5 ou outras unidades
            </p>
          </div>
        </div>

        {fichaImpressaAtiva && (
          <div
            style={{
              background: 'rgba(139, 92, 246, 0.16)',
              border: '1.5px solid #a78bfa',
              borderRadius: '8px',
              padding: '10px 12px',
              marginBottom: '10px',
              fontSize: '12px',
              color: '#ede9fe',
              lineHeight: 1.45,
            }}
          >
            <strong style={{ color: '#c4b5fd', display: 'block', marginBottom: '2px' }}>
              📄 Lançamento de Ficha Impressa • Protocolo {fichaImpressaAtiva.protocolo} ({fichaImpressaAtiva.codigoRegistro})
            </strong>
            Preencha todos os dados e adicione os itens anotados manualmente na ficha de envio para dar <strong>baixa no estoque de origem</strong> e registrar a remessa.
          </div>
        )}

        {/* Banner com Número Oficial do Envio e Alerta de Integração */}
        <div
          style={{
            background: 'linear-gradient(135deg, rgba(30, 41, 59, 0.7), rgba(15, 23, 42, 0.9))',
            border: '1.5px solid #3b82f6',
            borderRadius: '8px',
            padding: '10px 14px',
            marginBottom: '12px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '8px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontSize: '22px' }}>🏷️</span>
            <div>
              <strong style={{ fontSize: '13px', color: '#93c5fd', display: 'block' }}>
                Número Oficial do Envio / Romaneio de Transferência:
              </strong>
              <span style={{ fontSize: '11.5px', color: '#94a3b8' }}>
                Este número sairá na Guia e será <strong>exigido</strong> na filial de destino para liberar e integrar a carga.
              </span>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <input
              type="text"
              value={numeroEnvio}
              onChange={(e) => setNumeroEnvio(e.target.value.toUpperCase())}
              style={{
                background: '#0f172a',
                border: '1.5px solid #38bdf8',
                borderRadius: '6px',
                color: '#38bdf8',
                fontFamily: 'monospace',
                fontSize: '15px',
                fontWeight: 800,
                padding: '6px 12px',
                width: '180px',
                textAlign: 'center',
                letterSpacing: '0.5px',
              }}
              title="Número oficial do envio"
              required
            />
          </div>
        </div>

        {/* Linha 1: Filial e Motorista */}
        <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1.2fr', gap: '12px', marginBottom: '10px' }}>
          <div className="form-row">
            <label className="required" style={{ fontSize: '12px', color: '#fed7aa', fontWeight: 600 }}>
              🏢 Filial de Destino:
            </label>
            <select
              value={filial}
              onChange={(e) => setFilial(e.target.value)}
              style={{ height: '38px', fontSize: '13.5px', fontWeight: 700 }}
              required
            >
              {fichaImpressaAtiva && <option value="">-- Selecione a filial de destino da ficha --</option>}
              {filiaisDisponiveis.map((f) => (
                <option key={f} value={f}>
                  {f === 'Filial Particular' ? '⭐ ' : '🏢 '}{f}
                </option>
              ))}
            </select>
          </div>

          <div className="form-row">
            <label style={{ fontSize: '12px', color: '#cbd5e1' }}>
              🚛 Motorista / Transportador (Opcional):
            </label>
            <input
              type="text"
              placeholder="Ex: Carlos Logística / Veículo Placa ABC-1234"
              value={motorista}
              onChange={(e) => setMotorista(e.target.value)}
              style={{ height: '38px', fontSize: '13px' }}
            />
          </div>
        </div>

        {/* Linha 2: Quem está Enviando, Quem irá Receber e Função do Recebedor */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px', marginBottom: '14px' }}>
          <div className="form-row">
            <label className="required" style={{ fontSize: '12px', color: '#fed7aa', fontWeight: 600 }}>
              📤 Remetente (Enviado por):
            </label>
            <input
              type="text"
              placeholder="Ex: Nathalia Girardi"
              value={enviadoPor}
              onChange={(e) => setEnviadoPor(e.target.value)}
              style={{ height: '38px', fontSize: '13px' }}
              required
            />
          </div>

          <div className="form-row">
            <label className="required" style={{ fontSize: '12px', color: '#fed7aa', fontWeight: 600 }}>
              📥 Destinatário (Quem irá receber):
            </label>
            <input
              type="text"
              placeholder="Ex: Marcos Santos"
              value={quemIraReceber}
              onChange={(e) => setQuemIraReceber(e.target.value)}
              style={{ height: '38px', fontSize: '13px' }}
              required
            />
          </div>

          <div className="form-row">
            <label style={{ fontSize: '12px', color: '#cbd5e1', fontWeight: 500 }}>
              📋 Função / Cargo (Opcional):
            </label>
            <input
              type="text"
              placeholder="Ex: Gerente, Líder..."
              value={funcaoRecebedor}
              onChange={(e) => setFuncaoRecebedor(e.target.value)}
              style={{ height: '38px', fontSize: '13px' }}
            />
          </div>
        </div>

        {/* Container com o Botão Adicionar Uniformes e Lista */}
        <div
          style={{
            background: '#0b0f19',
            border: '1px solid #1e293b',
            borderRadius: '8px',
            padding: '10px 12px',
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
            minHeight: '150px',
            maxHeight: '220px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '14px', color: '#f8fafc', fontWeight: 700 }}>
                📋 Relação de Uniformes do Lote:
              </span>
              <span style={{ background: '#1e293b', color: '#38bdf8', padding: '2px 8px', borderRadius: '4px', fontSize: '11.5px', fontWeight: 700 }}>
                {totalPecas} peça(s)
              </span>
            </div>

            <button
              type="button"
              onClick={() => setModalItemAberto(true)}
              style={{
                background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                color: '#fff',
                border: 'none',
                padding: '6px 14px',
                borderRadius: '6px',
                fontSize: '12.5px',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                boxShadow: '0 2px 8px rgba(2, 132, 199, 0.35)',
              }}
            >
              <span>➕</span> Adicionar Uniformes
            </button>
          </div>

          {/* Tabela de Itens */}
          <div style={{ overflowY: 'auto', flex: 1, border: '1px solid #1e293b', borderRadius: '6px' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px', textAlign: 'left' }}>
              <thead>
                <tr style={{ background: '#1e293b', color: '#94a3b8', fontSize: '11px', textTransform: 'uppercase' }}>
                  <th style={{ padding: '8px 10px' }}>Departamento</th>
                  <th style={{ padding: '8px 10px', textAlign: 'center' }}>Tamanho</th>
                  <th style={{ padding: '8px 10px', textAlign: 'center' }}>Estado</th>
                  <th style={{ padding: '8px 10px', textAlign: 'center' }}>Qtd.</th>
                  <th style={{ padding: '8px 10px', textAlign: 'right' }}>Ação</th>
                </tr>
              </thead>
              <tbody>
                {itens.length === 0 ? (
                  <tr>
                    <td colSpan="5" style={{ textAlign: 'center', padding: '28px', color: '#94a3b8' }}>
                      Nenhum uniforme adicionado ao lote. Clique em <strong>"Adicionar Uniformes"</strong> acima para incluir departamentos e quantidades.
                    </td>
                  </tr>
                ) : (
                  itens.map((item, idx) => (
                    <tr key={item.id || idx} style={{ borderBottom: '1px solid rgba(51, 65, 85, 0.3)' }}>
                      <td style={{ padding: '8px 10px', fontWeight: 600, color: '#f8fafc' }}>
                        {item.departamento}
                      </td>
                      <td style={{ padding: '8px 10px', textAlign: 'center' }}>
                        <span style={{ background: '#1e293b', padding: '2px 6px', borderRadius: '3px', fontFamily: 'monospace', fontWeight: 700 }}>
                          {item.tamanho}
                        </span>
                      </td>
                      <td style={{ padding: '8px 10px', textAlign: 'center' }}>
                        <span style={{ color: item.estado === 'Novo' ? '#34d399' : '#fbbf24', fontWeight: 700 }}>
                          {item.estado}
                        </span>
                      </td>
                      <td style={{ padding: '8px 10px', textAlign: 'center', fontWeight: 800, color: '#38bdf8', fontSize: '13px' }}>
                        {item.quantidade} un
                      </td>
                      <td style={{ padding: '8px 10px', textAlign: 'right' }}>
                        <button
                          type="button"
                          onClick={() => handleRemoverItem(idx)}
                          style={{
                            background: 'rgba(239, 68, 68, 0.15)',
                            border: '1px solid #ef4444',
                            color: '#f87171',
                            padding: '3px 8px',
                            borderRadius: '4px',
                            fontSize: '11px',
                            cursor: 'pointer',
                          }}
                        >
                          ✕ Remover
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Linha de Observações */}
        <div className="form-row" style={{ marginTop: '10px' }}>
          <label style={{ fontSize: '11.5px', color: '#cbd5e1' }}>
            📝 Observações da Transferência (Opcional):
          </label>
          <input
            type="text"
            placeholder="Ex: Lote de uniformes novos para suprimento do 2º semestre..."
            value={observacoes}
            onChange={(e) => setObservacoes(e.target.value)}
            style={{ height: '34px', fontSize: '12.5px' }}
          />
        </div>

        {/* Rodapé de Ações */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderTop: '1px solid #1e293b',
            paddingTop: '12px',
            marginTop: '10px',
          }}
        >
          <button
            type="button"
            onClick={handleFechar}
            disabled={salvando}
            style={{
              background: '#242b35',
              border: '1px solid #334155',
              color: '#cbd5e1',
              borderRadius: '6px',
              padding: '8px 16px',
              fontSize: '12.5px',
              cursor: 'pointer',
            }}
          >
            Fechar
          </button>

          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              type="button"
              onClick={handleImprimirGuia}
              disabled={salvando || itens.length === 0}
              style={{
                background: '#1e293b',
                border: '1px solid #38bdf8',
                color: '#38bdf8',
                padding: '8px 14px',
                borderRadius: '6px',
                fontSize: '12.5px',
                fontWeight: 600,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <span>🖨️</span> Imprimir Romaneio / Guia
            </button>

            <button
              type="button"
              onClick={handleConfirmar}
              disabled={salvando || itens.length === 0}
              style={{
                background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                color: '#fff',
                border: 'none',
                padding: '8px 18px',
                fontSize: '12.5px',
                borderRadius: '6px',
                cursor: 'pointer',
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                boxShadow: '0 2px 10px rgba(2, 132, 199, 0.35)',
              }}
            >
              {salvando ? 'Processando Envio...' : '🚀 Confirmar Envio em Massa'}
            </button>
          </div>
        </div>

              </div>
    </div>

    {/* Sub-Modal para Adicionar Itens de Uniforme */}
    <ModalAdicionarItemEnvio
      isOpen={modalItemAberto}
      onClose={() => setModalItemAberto(false)}
      estoque={estoque}
      onAdicionar={handleAdicionarItem}
    />
  </ModalPortal>
);
}
