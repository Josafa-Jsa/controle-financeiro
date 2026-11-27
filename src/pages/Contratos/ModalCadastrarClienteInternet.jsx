// src/components/Modais/ModalCadastrarClienteInternet.jsx
import React, { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import '../../components/Visual Geral do Sistema/modal.css';

const VAZIO = {
  nome: '',
  cpf: '',
  telefone: '',
  email: '',
  cep: '',
  endereco: '',
  numero: '',
  bairro: '',
  cidade: '',
  uf: 'MT',
  complemento: '',
  latitude: '',
  longitude: '',
  velocidade: '30',
  valorPlano: '400.00',
  fidelidade: 'Sim',
};

export default function ModalCadastrarClienteInternet({
  isOpen,
  onClose,
  onSave,
  clienteParaEditar,
}) {
  const [formData, setFormData] = useState(VAZIO);
  const [localizandoGPS, setLocalizandoGPS] = useState(false);
  const [mapQuery, setMapQuery] = useState('');

  useEffect(() => {
    if (clienteParaEditar) {
      setFormData({
        ...VAZIO,
        ...clienteParaEditar,
      });
      atualizarQueryMapa(clienteParaEditar);
    } else {
      setFormData(VAZIO);
      setMapQuery('');
    }
  }, [clienteParaEditar, isOpen]);

  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === 'Escape' && isOpen) onClose?.();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  const atualizarQueryMapa = (dados) => {
    if (dados.latitude && dados.longitude) {
      setMapQuery(`${dados.latitude},${dados.longitude}`);
    } else {
      const enderecoCompleto = [dados.endereco, dados.numero, dados.bairro, dados.cidade, dados.uf || 'MT']
        .filter(Boolean)
        .join(', ');
      if (enderecoCompleto.trim().length > 3) {
        setMapQuery(enderecoCompleto);
      }
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => {
      const updated = { ...prev, [name]: value };
      if (['endereco', 'numero', 'bairro', 'cidade', 'latitude', 'longitude'].includes(name)) {
        atualizarQueryMapa(updated);
      }
      return updated;
    });
  };

  // Buscar GPS Atual do Dispositivo
  const handleObterGPS = () => {
    if (!navigator.geolocation) {
      toast.error('Geolocalização não é suportada neste navegador.');
      return;
    }

    setLocalizandoGPS(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude.toFixed(6);
        const lng = pos.coords.longitude.toFixed(6);
        setFormData((prev) => ({
          ...prev,
          latitude: lat,
          longitude: lng,
        }));
        setMapQuery(`${lat},${lng}`);
        setLocalizandoGPS(false);
        toast.success(`📍 Coordenadas GPS capturadas: Lat ${lat}, Lng ${lng}`);
      },
      (err) => {
        setLocalizandoGPS(false);
        console.warn('Erro ao obter GPS:', err);
        toast.warn('Não foi possível capturar o GPS automaticamente. Digite o endereço ou coordenadas.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  // Buscar CEP via ViaCEP
  const handleBuscarCEP = async () => {
    const cepLimpo = String(formData.cep || '').replace(/\D/g, '');
    if (cepLimpo.length !== 8) {
      toast.warn('Digite um CEP válido com 8 dígitos.');
      return;
    }

    try {
      toast.info('🔍 Consultando CEP...');
      const res = await fetch(`https://viacep.com.br/ws/${cepLimpo}/json/`);
      const data = await res.json();
      if (data.erro) {
        toast.error('CEP não encontrado.');
        return;
      }

      setFormData((prev) => {
        const updated = {
          ...prev,
          endereco: data.logradouro || prev.endereco,
          bairro: data.bairro || prev.bairro,
          cidade: data.localidade || prev.cidade,
          uf: data.uf || prev.uf,
        };
        atualizarQueryMapa(updated);
        return updated;
      });
      toast.success('Endereço preenchido com sucesso!');
    } catch {
      toast.error('Erro ao consultar CEP.');
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.nome.trim()) {
      toast.warn('Por favor, informe o nome do cliente.');
      return;
    }

    // Monta endereço consolidado
    const enderecoFormatado = [
      formData.endereco,
      formData.numero ? `Nº ${formData.numero}` : '',
      formData.bairro ? `Bairro ${formData.bairro}` : '',
      formData.cidade ? `${formData.cidade}/${formData.uf || 'MT'}` : '',
      formData.complemento ? `(${formData.complemento})` : '',
    ]
      .filter(Boolean)
      .join(' - ');

    const linkMaps = formData.latitude && formData.longitude
      ? `https://www.google.com/maps?q=${formData.latitude},${formData.longitude}`
      : mapQuery
      ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQuery)}`
      : '';

    onSave?.({
      ...formData,
      endereco: enderecoFormatado || formData.endereco,
      enderecoPuro: formData.endereco,
      googleMapsLink: linkMaps,
      updatedAt: new Date().toISOString(),
    });

    onClose?.();
  };

  if (!isOpen) return null;

  const mapEmbedUrl = mapQuery
    ? `https://maps.google.com/maps?q=${encodeURIComponent(mapQuery)}&t=&z=16&ie=UTF8&iwloc=&output=embed`
    : '';

  return (
    <div
      className="modal-overlay"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      style={{
        zIndex: 99999,
        alignItems: 'flex-start',
        paddingTop: '16px',
        paddingBottom: '16px',
        overflow: 'hidden',
      }}
    >
      <div
        className="modal-box"
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: '1040px',
          width: '96%',
          backgroundColor: '#0c1322',
          border: '1px solid #1e293b',
          borderRadius: '14px',
          padding: '16px 20px',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.95)',
          color: '#f8fafc',
          maxHeight: 'calc(100vh - 32px)',
          overflow: 'visible',
          display: 'flex',
          flexDirection: 'column',
          boxSizing: 'border-box',
          scrollbarWidth: 'none',
        }}
      >
        {/* Cabeçalho Compacto */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '12px',
            borderBottom: '1px solid #1e293b',
            paddingBottom: '8px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '8px',
                background: 'rgba(56, 189, 248, 0.15)',
                color: '#38bdf8',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '18px',
              }}
            >
              👤
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.1rem', color: '#f8fafc', fontWeight: 800 }}>
                {clienteParaEditar ? 'Editar Dados do Cliente' : 'Cadastrar Novo Cliente de Internet'}
              </h2>
              <span style={{ fontSize: '11px', color: '#94a3b8' }}>
                Dados cadastrais, endereço e geolocalização com Google Maps integrado
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            style={{
              background: '#1e293b',
              border: 'none',
              color: '#94a3b8',
              fontSize: '16px',
              cursor: 'pointer',
              padding: '2px 8px',
              borderRadius: '6px',
            }}
          >
            ✕
          </button>
        </div>

        {/* Layout 2 Colunas: Esquerda (Dados e Endereço) + Direita (Maps e GPS) */}
        <form onSubmit={handleSubmit} style={{ display: 'grid', gridTemplateColumns: '1.15fr 1fr', gap: '14px', alignItems: 'start' }}>
          {/* COLUNA DA ESQUERDA: DADOS PESSOAIS + ENDEREÇO */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {/* Seção 1: Dados Pessoais */}
            <div
              style={{
                background: '#111827',
                border: '1px solid #1e293b',
                borderRadius: '8px',
                padding: '10px 12px',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
              }}
            >
              <span style={{ fontSize: '11px', fontWeight: 800, color: '#38bdf8', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                👤 1. Informações Pessoais & Contato
              </span>

              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '8px' }}>
                <div>
                  <label style={{ fontSize: '11px', color: '#cbd5e1', fontWeight: 600, display: 'block', marginBottom: '3px' }}>
                    Nome Completo: *
                  </label>
                  <input
                    type="text"
                    name="nome"
                    value={formData.nome}
                    onChange={handleChange}
                    required
                    placeholder="Nome do cliente"
                    className="internet-input"
                    style={{ height: '34px', fontSize: '12.5px' }}
                  />
                </div>

                <div>
                  <label style={{ fontSize: '11px', color: '#cbd5e1', fontWeight: 600, display: 'block', marginBottom: '3px' }}>
                    CPF / CNPJ: *
                  </label>
                  <input
                    type="text"
                    name="cpf"
                    value={formData.cpf}
                    onChange={handleChange}
                    required
                    placeholder="000.000.000-00"
                    className="internet-input"
                    style={{ height: '34px', fontSize: '12.5px' }}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <div>
                  <label style={{ fontSize: '11px', color: '#cbd5e1', fontWeight: 600, display: 'block', marginBottom: '3px' }}>
                    Telefone / WhatsApp: *
                  </label>
                  <input
                    type="text"
                    name="telefone"
                    value={formData.telefone}
                    onChange={handleChange}
                    required
                    placeholder="(65) 99999-9999"
                    className="internet-input"
                    style={{ height: '34px', fontSize: '12.5px' }}
                  />
                </div>

                <div>
                  <label style={{ fontSize: '11px', color: '#cbd5e1', fontWeight: 600, display: 'block', marginBottom: '3px' }}>
                    E-mail:
                  </label>
                  <input
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleChange}
                    placeholder="cliente@email.com"
                    className="internet-input"
                    style={{ height: '34px', fontSize: '12.5px' }}
                  />
                </div>
              </div>
            </div>

            {/* Seção 2: Endereço Detalhado */}
            <div
              style={{
                background: '#111827',
                border: '1px solid #1e293b',
                borderRadius: '8px',
                padding: '10px 12px',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
              }}
            >
              <span style={{ fontSize: '11px', fontWeight: 800, color: '#34d399', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                📍 2. Endereço de Instalação
              </span>

              {/* CEP + Rua + Número */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr 1fr', gap: '8px' }}>
                <div>
                  <label style={{ fontSize: '11px', color: '#cbd5e1', fontWeight: 600, display: 'block', marginBottom: '3px' }}>
                    CEP:
                  </label>
                  <div style={{ display: 'flex', gap: '4px' }}>
                    <input
                      type="text"
                      name="cep"
                      value={formData.cep}
                      onChange={handleChange}
                      placeholder="00000-000"
                      className="internet-input"
                      style={{ height: '34px', fontSize: '12px' }}
                    />
                    <button
                      type="button"
                      onClick={handleBuscarCEP}
                      style={{
                        background: '#1e293b',
                        border: '1px solid #334155',
                        color: '#38bdf8',
                        padding: '0 7px',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        fontSize: '11px',
                      }}
                      title="Buscar CEP"
                    >
                      🔍
                    </button>
                  </div>
                </div>

                <div>
                  <label style={{ fontSize: '11px', color: '#cbd5e1', fontWeight: 600, display: 'block', marginBottom: '3px' }}>
                    Rua / Logradouro: *
                  </label>
                  <input
                    type="text"
                    name="endereco"
                    value={formData.endereco}
                    onChange={handleChange}
                    required
                    placeholder="Av. Principal, Rua das Palmeiras"
                    className="internet-input"
                    style={{ height: '34px', fontSize: '12.5px' }}
                  />
                </div>

                <div>
                  <label style={{ fontSize: '11px', color: '#cbd5e1', fontWeight: 600, display: 'block', marginBottom: '3px' }}>
                    Número:
                  </label>
                  <input
                    type="text"
                    name="numero"
                    value={formData.numero}
                    onChange={handleChange}
                    placeholder="123"
                    className="internet-input"
                    style={{ height: '34px', fontSize: '12.5px' }}
                  />
                </div>
              </div>

              {/* Bairro + Cidade + Complemento */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px' }}>
                <div>
                  <label style={{ fontSize: '11px', color: '#cbd5e1', fontWeight: 600, display: 'block', marginBottom: '3px' }}>
                    Bairro:
                  </label>
                  <input
                    type="text"
                    name="bairro"
                    value={formData.bairro}
                    onChange={handleChange}
                    placeholder="Centro / Setor Norte"
                    className="internet-input"
                    style={{ height: '34px', fontSize: '12px' }}
                  />
                </div>

                <div>
                  <label style={{ fontSize: '11px', color: '#cbd5e1', fontWeight: 600, display: 'block', marginBottom: '3px' }}>
                    Cidade / UF:
                  </label>
                  <input
                    type="text"
                    name="cidade"
                    value={formData.cidade}
                    onChange={handleChange}
                    placeholder="Cuiabá / MT"
                    className="internet-input"
                    style={{ height: '34px', fontSize: '12px' }}
                  />
                </div>

                <div>
                  <label style={{ fontSize: '11px', color: '#cbd5e1', fontWeight: 600, display: 'block', marginBottom: '3px' }}>
                    Complemento / Ref:
                  </label>
                  <input
                    type="text"
                    name="complemento"
                    value={formData.complemento}
                    onChange={handleChange}
                    placeholder="Próximo ao mercado..."
                    className="internet-input"
                    style={{ height: '34px', fontSize: '12px' }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* COLUNA DA DIREITA: GOOGLE MAPS + GPS + BOTÕES */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {/* Bloco de Coordenadas GPS */}
            <div
              style={{
                background: '#111827',
                border: '1px solid #1e293b',
                borderRadius: '8px',
                padding: '10px 12px',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '11px', fontWeight: 800, color: '#38bdf8', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  🛰️ Coordenadas GPS & Posição
                </span>

                <button
                  type="button"
                  onClick={handleObterGPS}
                  disabled={localizandoGPS}
                  style={{
                    background: 'rgba(52, 211, 153, 0.15)',
                    border: '1px solid #34d399',
                    color: '#34d399',
                    padding: '3px 8px',
                    borderRadius: '5px',
                    fontSize: '11px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                  }}
                >
                  <span>📍</span> {localizandoGPS ? 'Buscando GPS...' : 'Pegar GPS Atual'}
                </button>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <div>
                  <label style={{ fontSize: '10.5px', color: '#94a3b8', fontWeight: 600, display: 'block', marginBottom: '2px' }}>
                    Latitude:
                  </label>
                  <input
                    type="text"
                    name="latitude"
                    value={formData.latitude}
                    onChange={handleChange}
                    placeholder="-15.601410"
                    className="internet-input"
                    style={{ height: '32px', fontSize: '12px' }}
                  />
                </div>

                <div>
                  <label style={{ fontSize: '10.5px', color: '#94a3b8', fontWeight: 600, display: 'block', marginBottom: '2px' }}>
                    Longitude:
                  </label>
                  <input
                    type="text"
                    name="longitude"
                    value={formData.longitude}
                    onChange={handleChange}
                    placeholder="-56.097892"
                    className="internet-input"
                    style={{ height: '32px', fontSize: '12px' }}
                  />
                </div>
              </div>
            </div>

            {/* QUADRO DO GOOGLE MAPS EMBED */}
            <div
              style={{
                border: '1px solid #1e293b',
                borderRadius: '8px',
                overflow: 'hidden',
                background: '#0a0f1d',
                display: 'flex',
                flexDirection: 'column',
              }}
            >
              <div
                style={{
                  padding: '5px 10px',
                  background: '#0b1120',
                  borderBottom: '1px solid #1e293b',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <span style={{ fontSize: '11px', color: '#38bdf8', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <span>🗺️</span> Google Maps Integrado
                </span>

                {mapQuery && (
                  <a
                    href={
                      formData.latitude && formData.longitude
                        ? `https://www.google.com/maps?q=${formData.latitude},${formData.longitude}`
                        : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQuery)}`
                    }
                    target="_blank"
                    rel="noreferrer"
                    style={{
                      fontSize: '10.5px',
                      color: '#38bdf8',
                      textDecoration: 'none',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '3px',
                      fontWeight: 600,
                    }}
                  >
                    <span>🌍</span> Abrir no Maps Oficial ↗
                  </a>
                )}
              </div>

              {mapEmbedUrl ? (
                <iframe
                  title="Google Maps Cliente"
                  src={mapEmbedUrl}
                  width="100%"
                  height="160"
                  style={{ border: 0, display: 'block' }}
                  allowFullScreen=""
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
              ) : (
                <div
                  style={{
                    padding: '24px',
                    textAlign: 'center',
                    color: '#64748b',
                    fontSize: '11.5px',
                  }}
                >
                  <span>📍 Digite o endereço ou clique em "Pegar GPS Atual" para carregar o mapa.</span>
                </div>
              )}
            </div>

            {/* Botões de Ação */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'flex-end',
                gap: '8px',
                marginTop: 'auto',
                borderTop: '1px solid #1e293b',
                paddingTop: '8px',
              }}
            >
              <button
                type="button"
                onClick={onClose}
                style={{
                  background: '#1e293b',
                  border: '1px solid #334155',
                  color: '#cbd5e1',
                  padding: '7px 16px',
                  borderRadius: '6px',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Cancelar
              </button>

              <button
                type="submit"
                style={{
                  background: 'linear-gradient(135deg, #059669 0%, #047857 100%)',
                  border: '1px solid #34d399',
                  color: '#ffffff',
                  padding: '7px 20px',
                  borderRadius: '6px',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '5px',
                  boxShadow: '0 3px 10px rgba(5, 150, 105, 0.35)',
                }}
              >
                <span>💾</span> {clienteParaEditar ? 'Atualizar Cliente' : 'Salvar Cliente'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
