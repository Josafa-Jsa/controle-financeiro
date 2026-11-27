// src/pages/SalaoBeleza/ModalAnamneseLash.jsx
/**
 * MODAL DE PRONTUÁRIO DIGITAL, ANAMNESE OCULAR & MAPPING LASH DESIGN
 * Questionário de saúde ocular, ficha técnica de mapping, assinatura digital
 * em tela (canvas) e fotos de Antes & Depois.
 * JSA Soluções Tecnológicas © 2026
 */

import React, { useState, useEffect, useRef } from 'react';
import { toast } from 'react-toastify';
import {
  salvarAnamneseSalao,
  CURVATURAS_LASH,
  ESPESSURAS_LASH,
  ESTILOS_MAPPING,
} from '../../services/salaoBelezaService';

export default function ModalAnamneseLash({
  isOpen,
  onClose,
  onSucesso,
  fichaEdicao = null,
  clientePreenchido = null,
  salaoId,
  configSalao,
}) {
  // Aba ativa dentro do modal de prontuário
  const [abaModal, setAbaModal] = useState('saude'); // 'saude' | 'mapping' | 'fotos' | 'termo'

  // Dados Pessoais
  const [clienteNome, setClienteNome] = useState('');
  const [clienteTelefone, setClienteTelefone] = useState('');
  const [clienteEmail, setClienteEmail] = useState('');
  const [dataNascimento, setDataNascimento] = useState('');
  const [profissao, setProfissao] = useState('');

  // Saúde & Anamnese Ocular
  const [temAlergiaCianoacrilato, setTemAlergiaCianoacrilato] = useState(false);
  const [alergias, setAlergias] = useState('');
  const [usaLentesContato, setUsaLentesContato] = useState(false);
  const [fezCirurgiaOcularRecente, setFezCirurgiaOcularRecente] = useState(false);
  const [descricaoCirurgia, setDescricaoCirurgia] = useState('');
  const [gestanteOuLactante, setGestanteOuLactante] = useState(false);
  const [problemaTireoide, setProblemaTireoide] = useState(false);
  const [dormeDeBrucos, setDormeDeBrucos] = useState(false);
  const [olhosSensiveisOuLacrimejam, setOlhosSensiveisOuLacrimejam] = useState(false);
  const [usaMascaraProvaDagua, setUsaMascaraProvaDagua] = useState(false);
  const [observacoesSaude, setObservacoesSaude] = useState('');

  // Ficha Técnica de Mapping
  const [tecnicaUtilizada, setTecnicaUtilizada] = useState('Volume Brasileiro (Fios Y)');
  const [estiloMapping, setEstiloMapping] = useState('gatinho');
  const [curvatura, setCurvatura] = useState('D');
  const [espessura, setEspessura] = useState('0.07mm');
  const [tamanhos, setTamanhos] = useState('Canto Int: 8-9mm | Meio: 10-12mm | Canto Ext: 13mm');
  const [adesivoCola, setAdesivoCola] = useState('Sobelle Master Elite Black');
  const [loteCola, setLoteCola] = useState('');
  const [temperaturaAmbiente, setTemperaturaAmbiente] = useState('23°C');
  const [umidadeAmbiente, setUmidadeAmbiente] = useState('55%');

  // Galeria Antes & Depois
  const [fotoAntes, setFotoAntes] = useState(null);
  const [fotoDepois, setFotoDepois] = useState(null);

  // Termo e Assinatura Digital
  const [termoAceito, setTermoAceito] = useState(true);
  const [assinaturaDataUrl, setAssinaturaDataUrl] = useState(null);
  const [salvando, setSalvando] = useState(false);

  // Canvas para Assinatura Digital na Tela
  const canvasRef = useRef(null);
  const [desenhando, setDesenhando] = useState(false);

  useEffect(() => {
    if (isOpen) {
      if (fichaEdicao) {
        setClienteNome(fichaEdicao.clienteNome || '');
        setClienteTelefone(fichaEdicao.clienteTelefone || '');
        setClienteEmail(fichaEdicao.clienteEmail || '');
        setDataNascimento(fichaEdicao.dataNascimento || '');
        setProfissao(fichaEdicao.profissao || '');

        setTemAlergiaCianoacrilato(Boolean(fichaEdicao.temAlergiaCianoacrilato));
        setAlergias(fichaEdicao.alergias || '');
        setUsaLentesContato(Boolean(fichaEdicao.usaLentesContato));
        setFezCirurgiaOcularRecente(Boolean(fichaEdicao.fezCirurgiaOcularRecente));
        setDescricaoCirurgia(fichaEdicao.descricaoCirurgia || '');
        setGestanteOuLactante(Boolean(fichaEdicao.gestanteOuLactante));
        setProblemaTireoide(Boolean(fichaEdicao.problemaTireoide));
        setDormeDeBrucos(Boolean(fichaEdicao.dormeDeBrucos));
        setOlhosSensiveisOuLacrimejam(Boolean(fichaEdicao.olhosSensiveisOuLacrimejam));
        setUsaMascaraProvaDagua(Boolean(fichaEdicao.usaMascaraProvaDagua));
        setObservacoesSaude(fichaEdicao.observacoesSaude || '');

        setTecnicaUtilizada(fichaEdicao.tecnicaUtilizada || 'Volume Brasileiro (Fios Y)');
        setEstiloMapping(fichaEdicao.estiloMapping || 'gatinho');
        setCurvatura(fichaEdicao.curvatura || 'D');
        setEspessura(fichaEdicao.espessura || '0.07mm');
        setTamanhos(fichaEdicao.tamanhos || 'Canto Int: 8-9mm | Meio: 10-12mm | Canto Ext: 13mm');
        setAdesivoCola(fichaEdicao.adesivoCola || 'Sobelle Master Elite Black');
        setLoteCola(fichaEdicao.loteCola || '');
        setTemperaturaAmbiente(fichaEdicao.temperaturaAmbiente || '23°C');
        setUmidadeAmbiente(fichaEdicao.umidadeAmbiente || '55%');

        setFotoAntes(fichaEdicao.fotoAntes || null);
        setFotoDepois(fichaEdicao.fotoDepois || null);
        setTermoAceito(fichaEdicao.termoAceito !== false);
        setAssinaturaDataUrl(fichaEdicao.assinaturaDigital || null);
      } else {
        // Novo cadastro
        setClienteNome(clientePreenchido?.nome || clientePreenchido?.clienteNome || '');
        setClienteTelefone(clientePreenchido?.telefone || clientePreenchido?.clienteTelefone || '');
        setClienteEmail(clientePreenchido?.email || '');
        setDataNascimento('');
        setProfissao('');

        setTemAlergiaCianoacrilato(false);
        setAlergias('');
        setUsaLentesContato(false);
        setFezCirurgiaOcularRecente(false);
        setDescricaoCirurgia('');
        setGestanteOuLactante(false);
        setProblemaTireoide(false);
        setDormeDeBrucos(false);
        setOlhosSensiveisOuLacrimejam(false);
        setUsaMascaraProvaDagua(false);
        setObservacoesSaude('');

        setTecnicaUtilizada('Volume Brasileiro (Fios Y)');
        setEstiloMapping('gatinho');
        setCurvatura('D');
        setEspessura('0.07mm');
        setTamanhos('Canto Int: 8-9mm | Meio: 10-12mm | Canto Ext: 13mm');
        setAdesivoCola('Sobelle Master Elite Black');
        setLoteCola('');
        setTemperaturaAmbiente('23°C');
        setUmidadeAmbiente('55%');

        setFotoAntes(null);
        setFotoDepois(null);
        setTermoAceito(true);
        setAssinaturaDataUrl(null);
      }
      setAbaModal('saude');
    }
  }, [isOpen, fichaEdicao, clientePreenchido]);

  // Inicialização do Canvas de Assinatura
  useEffect(() => {
    if (abaModal === 'termo' && canvasRef.current) {
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#38bdf8';

      // Se já tinha assinatura salva, desenha
      if (assinaturaDataUrl) {
        const img = new Image();
        img.onload = () => ctx.drawImage(img, 0, 0);
        img.src = assinaturaDataUrl;
      }
    }
  }, [abaModal, assinaturaDataUrl]);

  if (!isOpen) return null;

  // Manipuladores de Desenho da Assinatura no Canvas
  const getCoordinates = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    if (e.touches && e.touches[0]) {
      return {
        x: e.touches[0].clientX - rect.left,
        y: e.touches[0].clientY - rect.top,
      };
    }
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  const handleStartDraw = (e) => {
    e.preventDefault();
    setDesenhando(true);
    const { x, y } = getCoordinates(e);
    const ctx = canvasRef.current.getContext('2d');
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const handleDrawMove = (e) => {
    if (!desenhando) return;
    e.preventDefault();
    const { x, y } = getCoordinates(e);
    const ctx = canvasRef.current.getContext('2d');
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const handleStopDraw = () => {
    if (desenhando && canvasRef.current) {
      setDesenhando(false);
      setAssinaturaDataUrl(canvasRef.current.toDataURL('image/png'));
    }
  };

  const handleLimparAssinatura = () => {
    if (canvasRef.current) {
      const ctx = canvasRef.current.getContext('2d');
      ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
      setAssinaturaDataUrl(null);
    }
  };

  // Upload de Fotos Antes & Depois
  const handleUploadFoto = (tipo, e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 4 * 1024 * 1024) {
      toast.warning('A foto deve ter no máximo 4MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (ev) => {
      if (tipo === 'antes') setFotoAntes(ev.target.result);
      if (tipo === 'depois') setFotoDepois(ev.target.result);
      toast.success(`Foto de ${tipo} anexada com sucesso!`);
    };
    reader.readAsDataURL(file);
  };

  // Salvar Prontuário
  const handleSalvarFicha = (e) => {
    e.preventDefault();
    if (!clienteNome.trim()) {
      toast.warning('Informe o nome da cliente.');
      setAbaModal('saude');
      return;
    }

    setSalvando(true);
    try {
      salvarAnamneseSalao(salaoId, {
        id: fichaEdicao?.id,
        clienteNome,
        clienteTelefone,
        clienteEmail,
        dataNascimento,
        profissao,
        temAlergiaCianoacrilato,
        alergias,
        usaLentesContato,
        fezCirurgiaOcularRecente,
        descricaoCirurgia,
        gestanteOuLactante,
        problemaTireoide,
        dormeDeBrucos,
        olhosSensiveisOuLacrimejam,
        usaMascaraProvaDagua,
        observacoesSaude,
        tecnicaUtilizada,
        estiloMapping,
        curvatura,
        espessura,
        tamanhos,
        adesivoCola,
        loteCola,
        temperaturaAmbiente,
        umidadeAmbiente,
        fotoAntes,
        fotoDepois,
        termoAceito,
        assinaturaDigital: assinaturaDataUrl,
        dataAssinatura: new Date().toISOString(),
      });

      toast.success(`Prontuário de ${clienteNome} gravado com sucesso!`);
      if (onSucesso) onSucesso();
      onClose();
    } catch (err) {
      console.error('Erro ao salvar anamnese:', err);
      toast.error('Erro ao gravar prontuário digital.');
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div
      className="modal-overlay"
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(5, 7, 15, 0.88)',
        backdropFilter: 'blur(8px)',
        zIndex: 10000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
      }}
    >
      <div
        className="modal-container dark-neon-card"
        style={{
          width: '100%',
          maxWidth: '920px',
          maxHeight: '92vh',
          background: 'linear-gradient(145deg, #0c101c 0%, #151d33 100%)',
          borderRadius: '20px',
          border: '1px solid rgba(236, 72, 153, 0.4)',
          boxShadow: '0 25px 60px rgba(0, 0, 0, 0.85), 0 0 30px rgba(236, 72, 153, 0.2)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          animation: 'fadeInUp 0.25s ease-out',
        }}
      >
        {/* Cabeçalho */}
        <div
          style={{
            padding: '18px 24px',
            borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            background: 'linear-gradient(90deg, rgba(236, 72, 153, 0.18) 0%, transparent 100%)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <span style={{ fontSize: '26px' }}>👁️</span>
            <div>
              <h3 style={{ margin: 0, color: '#f8fafc', fontSize: '1.2rem', fontWeight: 800 }}>
                {fichaEdicao ? `Prontuário & Mapping: ${fichaEdicao.clienteNome}` : 'Novo Prontuário & Anamnese Lash Design'}
              </h3>
              <p style={{ margin: 0, color: '#94a3b8', fontSize: '0.8rem' }}>
                Ficha Ocular Segura • Termo de Consentimento com Assinatura • Mapping Técnico
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            type="button"
            style={{
              background: 'rgba(255, 255, 255, 0.05)',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              borderRadius: '8px',
              color: '#94a3b8',
              width: '32px',
              height: '32px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '16px',
            }}
          >
            ✕
          </button>
        </div>

        {/* Abas do Prontuário */}
        <div
          style={{
            display: 'flex',
            gap: '8px',
            padding: '12px 24px 0 24px',
            borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
            background: 'rgba(15, 23, 42, 0.5)',
            overflowX: 'auto',
          }}
        >
          {[
            { id: 'saude', label: '🩺 Anamnese & Saúde Ocular', icone: '🩺' },
            { id: 'mapping', label: '📐 Ficha Técnica de Mapping', icone: '📐' },
            { id: 'fotos', label: '📸 Fotos Antes & Depois', icone: '📸' },
            { id: 'termo', label: '✍️ Termo & Assinatura Digital', icone: '✍️' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setAbaModal(tab.id)}
              style={{
                padding: '10px 16px',
                borderRadius: '10px 10px 0 0',
                border: 'none',
                background: abaModal === tab.id ? 'rgba(236, 72, 153, 0.2)' : 'transparent',
                borderBottom: abaModal === tab.id ? '2px solid #ec4899' : '2px solid transparent',
                color: abaModal === tab.id ? '#f472b6' : '#94a3b8',
                fontWeight: abaModal === tab.id ? 700 : 500,
                fontSize: '0.85rem',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                transition: 'all 0.2s',
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Conteúdo do Formulário */}
        <form onSubmit={handleSalvarFicha} style={{ display: 'flex', flexDirection: 'column', flex: 1, overflowY: 'auto' }}>
          <div style={{ padding: '24px', flex: 1 }}>
            {/* ABA 1: SAÚDE & ANAMNESE OCULAR */}
            {abaModal === 'saude' && (
              <div style={{ animation: 'fadeIn 0.2s ease' }}>
                <h4 style={{ margin: '0 0 16px 0', color: '#ec4899', fontSize: '0.95rem', fontWeight: 700 }}>
                  1. Dados da Cliente
                </h4>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px', marginBottom: '24px' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', marginBottom: '6px', fontWeight: 600 }}>
                      Nome Completo da Cliente: *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Ex: Amanda Albuquerque"
                      value={clienteNome}
                      onChange={(e) => setClienteNome(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '10px 14px',
                        borderRadius: '10px',
                        background: 'rgba(15, 23, 42, 0.8)',
                        border: '1px solid rgba(255, 255, 255, 0.15)',
                        color: '#f8fafc',
                        fontSize: '0.9rem',
                        boxSizing: 'border-box',
                      }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', marginBottom: '6px', fontWeight: 600 }}>
                      WhatsApp / Telefone:
                    </label>
                    <input
                      type="text"
                      placeholder="(66) 99999-0000"
                      value={clienteTelefone}
                      onChange={(e) => setClienteTelefone(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '10px 14px',
                        borderRadius: '10px',
                        background: 'rgba(15, 23, 42, 0.8)',
                        border: '1px solid rgba(255, 255, 255, 0.15)',
                        color: '#f8fafc',
                        fontSize: '0.9rem',
                        boxSizing: 'border-box',
                      }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', marginBottom: '6px', fontWeight: 600 }}>
                      Data de Nascimento:
                    </label>
                    <input
                      type="date"
                      value={dataNascimento}
                      onChange={(e) => setDataNascimento(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '10px 14px',
                        borderRadius: '10px',
                        background: 'rgba(15, 23, 42, 0.8)',
                        border: '1px solid rgba(255, 255, 255, 0.15)',
                        color: '#f8fafc',
                        fontSize: '0.9rem',
                        boxSizing: 'border-box',
                      }}
                    />
                  </div>
                </div>

                <h4 style={{ margin: '0 0 16px 0', color: '#ec4899', fontSize: '0.95rem', fontWeight: 700 }}>
                  2. Questionário Médico & Fatores de Risco Ocular
                </h4>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '12px', marginBottom: '20px' }}>
                  {[
                    { state: temAlergiaCianoacrilato, set: setTemAlergiaCianoacrilato, label: '⚠️ Alergia a Cianoacrilato / Esmalte / Látex', alerta: true },
                    { state: usaLentesContato, set: setUsaLentesContato, label: '👓 Usa Lentes de Contato (remover no ato)' },
                    { state: fezCirurgiaOcularRecente, set: setFezCirurgiaOcularRecente, label: '🏥 Cirurgia Ocular Recente (Blefaro/Lasik)', alerta: true },
                    { state: gestanteOuLactante, set: setGestanteOuLactante, label: '🤰 Gestante ou Lactante' },
                    { state: problemaTireoide, set: setProblemaTireoide, label: '🦋 Problemas de Tireoide (afeta retenção)' },
                    { state: dormeDeBrucos, set: setDormeDeBrucos, label: '🛌 Costuma dormir de bruços / de lado' },
                    { state: olhosSensiveisOuLacrimejam, set: setOlhosSensiveisOuLacrimejam, label: '💧 Olhos muito sensíveis / Lacrimejamento fácil' },
                    { state: usaMascaraProvaDagua, set: setUsaMascaraProvaDagua, label: '💄 Usa Máscara de Cílios à prova d\'água' },
                  ].map((q, idx) => (
                    <label
                      key={idx}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        padding: '12px 14px',
                        borderRadius: '10px',
                        background: q.state ? (q.alerta ? 'rgba(239, 68, 68, 0.15)' : 'rgba(236, 72, 153, 0.15)') : 'rgba(15, 23, 42, 0.6)',
                        border: q.state ? (q.alerta ? '1px solid #ef4444' : '1px solid #ec4899') : '1px solid rgba(255, 255, 255, 0.08)',
                        cursor: 'pointer',
                        transition: 'all 0.2s',
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={q.state}
                        onChange={(e) => q.set(e.target.checked)}
                        style={{ width: '18px', height: '18px', accentColor: '#ec4899' }}
                      />
                      <span style={{ fontSize: '0.85rem', color: q.state ? '#fff' : '#cbd5e1', fontWeight: q.state ? 700 : 500 }}>
                        {q.label}
                      </span>
                    </label>
                  ))}
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', marginBottom: '6px', fontWeight: 600 }}>
                    Observações Médicas / Outras Alergias Declaradas:
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Ex: Apresentou vermelhidão leve na última extensão em outro espaço; relata olho direito mais lacrimejante..."
                    value={observacoesSaude}
                    onChange={(e) => setObservacoesSaude(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '10px 14px',
                      borderRadius: '10px',
                      background: 'rgba(15, 23, 42, 0.8)',
                      border: '1px solid rgba(255, 255, 255, 0.15)',
                      color: '#f8fafc',
                      fontSize: '0.88rem',
                      boxSizing: 'border-box',
                      resize: 'vertical',
                    }}
                  />
                </div>
              </div>
            )}

            {/* ABA 2: FICHA TÉCNICA DE MAPPING */}
            {abaModal === 'mapping' && (
              <div style={{ animation: 'fadeIn 0.2s ease' }}>
                <div
                  style={{
                    padding: '14px 18px',
                    borderRadius: '12px',
                    background: 'rgba(56, 189, 248, 0.1)',
                    border: '1px solid rgba(56, 189, 248, 0.3)',
                    marginBottom: '20px',
                    fontSize: '0.85rem',
                    color: '#bae6fd',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                  }}
                >
                  <span style={{ fontSize: '22px' }}>💡</span>
                  <span>
                    Anotar o Mapping, Curvatura e Lote do Adesivo garante que a cliente receba exatamente o mesmo resultado perfeito em cada manutenção!
                  </span>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '16px', marginBottom: '20px' }}>
                  {/* Técnica */}
                  <div>
                    <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', marginBottom: '6px', fontWeight: 600 }}>
                      Técnica Aplicada:
                    </label>
                    <select
                      value={tecnicaUtilizada}
                      onChange={(e) => setTecnicaUtilizada(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '10px 14px',
                        borderRadius: '10px',
                        background: 'rgba(15, 23, 42, 0.8)',
                        border: '1px solid rgba(255, 255, 255, 0.15)',
                        color: '#f8fafc',
                        fontSize: '0.9rem',
                        boxSizing: 'border-box',
                      }}
                    >
                      <option value="Fio a Fio Clássico">Fio a Fio Clássico</option>
                      <option value="Volume Brasileiro (Fios Y)">Volume Brasileiro (Fios Y)</option>
                      <option value="Volume Russo Artesanal">Volume Russo Artesanal (3D-6D)</option>
                      <option value="Mega Volume VIP">Mega Volume VIP (8D-15D)</option>
                      <option value="Volume Híbrido">Volume Híbrido</option>
                      <option value="Lash Lifting + Botox">Lash Lifting + Botox</option>
                    </select>
                  </div>

                  {/* Estilo de Mapping */}
                  <div>
                    <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', marginBottom: '6px', fontWeight: 600 }}>
                      Estilo de Mapping:
                    </label>
                    <select
                      value={estiloMapping}
                      onChange={(e) => setEstiloMapping(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '10px 14px',
                        borderRadius: '10px',
                        background: 'rgba(15, 23, 42, 0.8)',
                        border: '1px solid rgba(255, 255, 255, 0.15)',
                        color: '#f8fafc',
                        fontSize: '0.9rem',
                        boxSizing: 'border-box',
                      }}
                    >
                      {ESTILOS_MAPPING.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.nome}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Curvatura */}
                  <div>
                    <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', marginBottom: '6px', fontWeight: 600 }}>
                      Curvatura dos Fios:
                    </label>
                    <select
                      value={curvatura}
                      onChange={(e) => setCurvatura(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '10px 14px',
                        borderRadius: '10px',
                        background: 'rgba(15, 23, 42, 0.8)',
                        border: '1px solid rgba(255, 255, 255, 0.15)',
                        color: '#f8fafc',
                        fontSize: '0.9rem',
                        boxSizing: 'border-box',
                      }}
                    >
                      {CURVATURAS_LASH.map((c) => (
                        <option key={c} value={c}>
                          Curvatura {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Espessura */}
                  <div>
                    <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', marginBottom: '6px', fontWeight: 600 }}>
                      Espessura do Fio:
                    </label>
                    <select
                      value={espessura}
                      onChange={(e) => setEspessura(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '10px 14px',
                        borderRadius: '10px',
                        background: 'rgba(15, 23, 42, 0.8)',
                        border: '1px solid rgba(255, 255, 255, 0.15)',
                        color: '#f8fafc',
                        fontSize: '0.9rem',
                        boxSizing: 'border-box',
                      }}
                    >
                      {ESPESSURAS_LASH.map((esp) => (
                        <option key={esp} value={esp}>
                          {esp}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Mapa de Tamanhos por Quadrante */}
                <div style={{ marginBottom: '20px' }}>
                  <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', marginBottom: '6px', fontWeight: 600 }}>
                    Distribuição dos Tamanhos (Mapping dos Olhos):
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: Canto Interno (8, 9mm) | Centro (10, 11, 12mm) | Canto Externo (13, 12mm)"
                    value={tamanhos}
                    onChange={(e) => setTamanhos(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '10px 14px',
                      borderRadius: '10px',
                      background: 'rgba(15, 23, 42, 0.8)',
                      border: '1px solid #38bdf8',
                      color: '#f8fafc',
                      fontSize: '0.9rem',
                      fontWeight: 600,
                      boxSizing: 'border-box',
                    }}
                  />
                </div>

                {/* Condições da Cola & Clima */}
                <h4 style={{ margin: '0 0 14px 0', color: '#38bdf8', fontSize: '0.95rem', fontWeight: 700 }}>
                  Condições de Retenção & Adesivo Utilizado
                </h4>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', marginBottom: '6px', fontWeight: 600 }}>
                      Marca do Adesivo / Cola:
                    </label>
                    <input
                      type="text"
                      placeholder="Sobelle Master Elite / Rastelli"
                      value={adesivoCola}
                      onChange={(e) => setAdesivoCola(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '10px 14px',
                        borderRadius: '10px',
                        background: 'rgba(15, 23, 42, 0.8)',
                        border: '1px solid rgba(255, 255, 255, 0.15)',
                        color: '#f8fafc',
                        fontSize: '0.9rem',
                        boxSizing: 'border-box',
                      }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', marginBottom: '6px', fontWeight: 600 }}>
                      Lote da Cola:
                    </label>
                    <input
                      type="text"
                      placeholder="Lote EL-2026-B8"
                      value={loteCola}
                      onChange={(e) => setLoteCola(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '10px 14px',
                        borderRadius: '10px',
                        background: 'rgba(15, 23, 42, 0.8)',
                        border: '1px solid rgba(255, 255, 255, 0.15)',
                        color: '#f8fafc',
                        fontSize: '0.9rem',
                        boxSizing: 'border-box',
                      }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', marginBottom: '6px', fontWeight: 600 }}>
                      Temperatura do Estúdio (°C):
                    </label>
                    <input
                      type="text"
                      placeholder="Ex: 23°C"
                      value={temperaturaAmbiente}
                      onChange={(e) => setTemperaturaAmbiente(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '10px 14px',
                        borderRadius: '10px',
                        background: 'rgba(15, 23, 42, 0.8)',
                        border: '1px solid rgba(255, 255, 255, 0.15)',
                        color: '#f8fafc',
                        fontSize: '0.9rem',
                        boxSizing: 'border-box',
                      }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', marginBottom: '6px', fontWeight: 600 }}>
                      Umidade do Ar (%):
                    </label>
                    <input
                      type="text"
                      placeholder="Ex: 55%"
                      value={umidadeAmbiente}
                      onChange={(e) => setUmidadeAmbiente(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '10px 14px',
                        borderRadius: '10px',
                        background: 'rgba(15, 23, 42, 0.8)',
                        border: '1px solid rgba(255, 255, 255, 0.15)',
                        color: '#f8fafc',
                        fontSize: '0.9rem',
                        boxSizing: 'border-box',
                      }}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* ABA 3: FOTOS ANTES & DEPOIS */}
            {abaModal === 'fotos' && (
              <div style={{ animation: 'fadeIn 0.2s ease' }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '20px' }}>
                  {/* Foto ANTES */}
                  <div
                    style={{
                      background: 'rgba(15, 23, 42, 0.6)',
                      borderRadius: '16px',
                      border: '1px solid rgba(255, 255, 255, 0.1)',
                      padding: '18px',
                      textAlign: 'center',
                    }}
                  >
                    <h5 style={{ margin: '0 0 12px 0', color: '#94a3b8', fontSize: '1rem', fontWeight: 700 }}>
                      📸 Foto dos Olhos: ANTES
                    </h5>
                    {fotoAntes ? (
                      <div>
                        <img
                          src={fotoAntes}
                          alt="Antes"
                          style={{
                            width: '100%',
                            maxHeight: '240px',
                            objectFit: 'cover',
                            borderRadius: '12px',
                            marginBottom: '12px',
                            border: '1px solid rgba(255, 255, 255, 0.2)',
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => setFotoAntes(null)}
                          style={{
                            background: 'rgba(239, 68, 68, 0.2)',
                            color: '#f87171',
                            border: '1px solid #ef4444',
                            padding: '6px 14px',
                            borderRadius: '8px',
                            fontSize: '0.8rem',
                            cursor: 'pointer',
                          }}
                        >
                          Remover Foto
                        </button>
                      </div>
                    ) : (
                      <div
                        style={{
                          height: '200px',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          justifyContent: 'center',
                          border: '2px dashed rgba(255, 255, 255, 0.15)',
                          borderRadius: '12px',
                        }}
                      >
                        <span style={{ fontSize: '32px', marginBottom: '8px' }}>📷</span>
                        <label
                          style={{
                            background: '#38bdf8',
                            color: '#0f172a',
                            padding: '8px 16px',
                            borderRadius: '8px',
                            fontWeight: 700,
                            fontSize: '0.85rem',
                            cursor: 'pointer',
                          }}
                        >
                          Tirar Foto / Carregar
                          <input
                            type="file"
                            accept="image/*"
                            capture="environment"
                            onChange={(e) => handleUploadFoto('antes', e)}
                            style={{ display: 'none' }}
                          />
                        </label>
                      </div>
                    )}
                  </div>

                  {/* Foto DEPOIS */}
                  <div
                    style={{
                      background: 'rgba(15, 23, 42, 0.6)',
                      borderRadius: '16px',
                      border: '1px solid rgba(236, 72, 153, 0.3)',
                      padding: '18px',
                      textAlign: 'center',
                    }}
                  >
                    <h5 style={{ margin: '0 0 12px 0', color: '#f472b6', fontSize: '1rem', fontWeight: 700 }}>
                      ✨ Foto dos Olhos: DEPOIS (Resultado Final)
                    </h5>
                    {fotoDepois ? (
                      <div>
                        <img
                          src={fotoDepois}
                          alt="Depois"
                          style={{
                            width: '100%',
                            maxHeight: '240px',
                            objectFit: 'cover',
                            borderRadius: '12px',
                            marginBottom: '12px',
                            border: '1px solid rgba(236, 72, 153, 0.4)',
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => setFotoDepois(null)}
                          style={{
                            background: 'rgba(239, 68, 68, 0.2)',
                            color: '#f87171',
                            border: '1px solid #ef4444',
                            padding: '6px 14px',
                            borderRadius: '8px',
                            fontSize: '0.8rem',
                            cursor: 'pointer',
                          }}
                        >
                          Remover Foto
                        </button>
                      </div>
                    ) : (
                      <div
                        style={{
                          height: '200px',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          justifyContent: 'center',
                          border: '2px dashed rgba(236, 72, 153, 0.3)',
                          borderRadius: '12px',
                        }}
                      >
                        <span style={{ fontSize: '32px', marginBottom: '8px' }}>✨</span>
                        <label
                          style={{
                            background: '#ec4899',
                            color: '#fff',
                            padding: '8px 16px',
                            borderRadius: '8px',
                            fontWeight: 700,
                            fontSize: '0.85rem',
                            cursor: 'pointer',
                          }}
                        >
                          Tirar Foto / Carregar
                          <input
                            type="file"
                            accept="image/*"
                            capture="environment"
                            onChange={(e) => handleUploadFoto('depois', e)}
                            style={{ display: 'none' }}
                          />
                        </label>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* ABA 4: TERMO & ASSINATURA DIGITAL */}
            {abaModal === 'termo' && (
              <div style={{ animation: 'fadeIn 0.2s ease' }}>
                <div
                  style={{
                    padding: '16px',
                    borderRadius: '12px',
                    background: 'rgba(15, 23, 42, 0.8)',
                    border: '1px solid rgba(255, 255, 255, 0.1)',
                    marginBottom: '18px',
                    fontSize: '0.82rem',
                    color: '#cbd5e1',
                    lineHeight: '1.6',
                    maxHeight: '150px',
                    overflowY: 'auto',
                  }}
                >
                  <strong style={{ color: '#fff' }}>TERMO DE CONSENTIMENTO E RESPONSABILIDADE LASH DESIGN:</strong>
                  <br />
                  Declaro que as informações fornecidas sobre minha saúde ocular são verdadeiras. Fui orientada sobre todos os cuidados pós-procedimento (não molhar nas primeiras horas, higienizar com shampoo neutro infantil, não puxar os fios e não usar rímel à prova d'água). Estou ciente de que os fios naturais têm ciclo de queda e renovação natural, sendo necessária manutenção entre 15 a 21 dias. Autorizo a realização do procedimento pelo estúdio <strong>{configSalao?.nomeSalao || 'Estúdio Lash'}</strong>.
                </div>

                <label style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={termoAceito}
                    onChange={(e) => setTermoAceito(e.target.checked)}
                    style={{ width: '18px', height: '18px', accentColor: '#ec4899' }}
                  />
                  <span style={{ fontSize: '0.88rem', color: '#f8fafc', fontWeight: 600 }}>
                    A cliente leu, concorda com os termos e autoriza o procedimento
                  </span>
                </label>

                {/* Canvas para Assinatura */}
                <div style={{ marginBottom: '14px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                    <label style={{ fontSize: '0.82rem', color: '#38bdf8', fontWeight: 700 }}>
                      ✍️ Assinatura Digital da Cliente na Tela (Toque com o Dedo ou Mouse):
                    </label>
                    <button
                      type="button"
                      onClick={handleLimparAssinatura}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: '#f87171',
                        fontSize: '0.78rem',
                        cursor: 'pointer',
                        fontWeight: 600,
                      }}
                    >
                      Limpar Assinatura
                    </button>
                  </div>

                  <div
                    style={{
                      border: '2px solid rgba(56, 189, 248, 0.4)',
                      borderRadius: '12px',
                      background: '#090d16',
                      overflow: 'hidden',
                      touchAction: 'none',
                    }}
                  >
                    <canvas
                      ref={canvasRef}
                      width={680}
                      height={160}
                      onMouseDown={handleStartDraw}
                      onMouseMove={handleDrawMove}
                      onMouseUp={handleStopDraw}
                      onMouseLeave={handleStopDraw}
                      onTouchStart={handleStartDraw}
                      onTouchMove={handleDrawMove}
                      onTouchEnd={handleStopDraw}
                      style={{ width: '100%', height: '160px', display: 'block', cursor: 'crosshair' }}
                    />
                  </div>
                  <span style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '4px', display: 'block' }}>
                    Assinatura digital válida e autenticada por JSA Soluções Tecnológicas © 2026
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Rodapé de Ações */}
          <div
            style={{
              padding: '16px 24px',
              borderTop: '1px solid rgba(255, 255, 255, 0.08)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              background: 'rgba(15, 23, 42, 0.8)',
            }}
          >
            <button
              type="button"
              onClick={() => {
                if (abaModal === 'saude') setAbaModal('mapping');
                else if (abaModal === 'mapping') setAbaModal('fotos');
                else if (abaModal === 'fotos') setAbaModal('termo');
                else setAbaModal('saude');
              }}
              style={{
                background: 'rgba(255, 255, 255, 0.06)',
                border: '1px solid rgba(255, 255, 255, 0.15)',
                color: '#cbd5e1',
                padding: '8px 16px',
                borderRadius: '8px',
                fontSize: '0.85rem',
                cursor: 'pointer',
                fontWeight: 600,
              }}
            >
              Próxima Etapa →
            </button>

            <div style={{ display: 'flex', gap: '10px' }}>
              <button
                type="button"
                onClick={onClose}
                disabled={salvando}
                style={{
                  padding: '10px 18px',
                  borderRadius: '10px',
                  background: 'rgba(255, 255, 255, 0.08)',
                  border: '1px solid rgba(255, 255, 255, 0.15)',
                  color: '#cbd5e1',
                  fontSize: '0.88rem',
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
                  padding: '10px 24px',
                  borderRadius: '10px',
                  background: 'linear-gradient(135deg, #ec4899 0%, #be185d 100%)',
                  border: 'none',
                  color: '#fff',
                  fontSize: '0.92rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  boxShadow: '0 4px 15px rgba(236, 72, 153, 0.4)',
                }}
              >
                {salvando ? 'Salvando...' : '💾 Salvar Prontuário & Mapping'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
