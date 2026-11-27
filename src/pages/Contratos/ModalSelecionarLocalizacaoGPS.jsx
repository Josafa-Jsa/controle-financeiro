// src/components/Modais/ModalSelecionarLocalizacaoGPS.jsx
import React, { useState, useEffect, useRef, useCallback } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { toast } from 'react-toastify';
import '../../components/Visual Geral do Sistema/modal.css';

// Ícone Customizado SVG do Pin Vermelho de Precisão
const pinIcon = L.divIcon({
  className: 'custom-gps-pin',
  html: `
    <div style="
      position: relative;
      width: 38px;
      height: 38px;
      transform: translate(-19px, -38px);
      filter: drop-shadow(0 4px 10px rgba(0,0,0,0.7));
      cursor: grab;
    ">
      <svg viewBox="0 0 24 24" width="38" height="38" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M12 2C8.13 2 5 5.13 5 9C5 14.25 12 22 12 22C12 22 19 14.25 19 9C19 5.13 15.87 2 12 2Z" fill="#ef4444" stroke="#ffffff" stroke-width="1.8"/>
        <circle cx="12" cy="9" r="3.5" fill="#ffffff"/>
        <circle cx="12" cy="9" r="1.5" fill="#0284c7"/>
      </svg>
      <div style="
        position: absolute;
        bottom: -2px;
        left: 50%;
        transform: translateX(-50%);
        width: 10px;
        height: 3px;
        background: rgba(0,0,0,0.6);
        border-radius: 50%;
      "></div>
    </div>
  `,
  iconSize: [38, 38],
  iconAnchor: [19, 38],
});

// Ícone de Radar da Posição Atual do Usuário
const userRadarIcon = L.divIcon({
  className: 'user-live-radar-pin',
  html: `
    <div style="position: relative; width: 28px; height: 28px; transform: translate(-14px, -14px);">
      <div style="
        position: absolute;
        top: 0; left: 0; width: 28px; height: 28px;
        border-radius: 50%;
        background: rgba(56, 189, 248, 0.45);
        animation: radarPulse 1.8s ease-out infinite;
      "></div>
      <div style="
        position: absolute;
        top: 7px; left: 7px; width: 14px; height: 14px;
        border-radius: 50%;
        background: #0284c7;
        border: 2.5px solid #ffffff;
        box-shadow: 0 0 12px rgba(56, 189, 248, 0.95);
      "></div>
    </div>
  `,
  iconSize: [28, 28],
  iconAnchor: [14, 14],
});

export default function ModalSelecionarLocalizacaoGPS({
  isOpen,
  onClose,
  onConfirm,
  initialLat = '',
  initialLng = '',
  enderecoInicial = '',
  autoFetchGPS = true,
  forceLiveGPS = false,
}) {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markerRef = useRef(null);
  const userRadarMarkerRef = useRef(null);
  const tileLayerRef = useRef(null);

  // Coordenadas padrão de fallback (Cuiabá / Brasil)
  const defaultLat = -15.60141;
  const defaultLng = -56.097892;

  const [lat, setLat] = useState(initialLat ? parseFloat(initialLat) : defaultLat);
  const [lng, setLng] = useState(initialLng ? parseFloat(initialLng) : defaultLng);
  const [tipoMapa, setTipoMapa] = useState('satelite'); // 'satelite' | 'ruas' | 'dark'
  const [buscaEndereco, setBuscaEndereco] = useState(enderecoInicial || '');
  const [buscando, setBuscando] = useState(false);
  const [localizandoGPS, setLocalizandoGPS] = useState(false);
  const [enderecoDetectado, setEnderecoDetectado] = useState('');
  const [origemGPS, setOrigemGPS] = useState(false);

  // Provedores de Tiles do Mapa
  const getTileUrl = (tipo) => {
    switch (tipo) {
      case 'satelite':
        // Google Hybrid Satellite Tiles (com nomes de ruas e casas)
        return {
          url: 'https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}',
          attrib: '© Google Maps Satellite',
          maxZoom: 20,
        };
      case 'dark':
        // CartoDB Dark Matter
        return {
          url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
          attrib: '© OpenStreetMap contributors & CARTO',
          maxZoom: 19,
        };
      case 'ruas':
      default:
        // Google Maps Standard Streets
        return {
          url: 'https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}',
          attrib: '© Google Maps',
          maxZoom: 20,
        };
    }
  };

  // Busca GPS do Dispositivo com Prioridade Máxima
  const handleObterGPSAtual = useCallback((customMap = null, customMarker = null, isAutoStart = false) => {
    if (!navigator.geolocation) {
      if (!isAutoStart) toast.warn('Geolocalização não suportada no navegador.');
      return;
    }

    setLocalizandoGPS(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const curLat = Number(pos.coords.latitude.toFixed(6));
        const curLng = Number(pos.coords.longitude.toFixed(6));

        setLat(curLat);
        setLng(curLng);
        setOrigemGPS(true);

        const map = customMap || mapInstanceRef.current;
        const marker = customMarker || markerRef.current;

        if (map && marker) {
          // Posiciona o marcador principal no GPS detectado com zoom alto
          marker.setLatLng([curLat, curLng]);
          map.setView([curLat, curLng], 18);

          // Adiciona ou atualiza o indicador de radar do usuário
          if (userRadarMarkerRef.current) {
            userRadarMarkerRef.current.setLatLng([curLat, curLng]);
          } else {
            const radar = L.marker([curLat, curLng], {
              icon: userRadarIcon,
              interactive: false,
              zIndexOffset: -100,
            }).addTo(map);
            userRadarMarkerRef.current = radar;
          }
        }

        // Tenta Geocodificação Reversa para identificar rua/bairro
        try {
          const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${curLat}&lon=${curLng}&zoom=18&addressdetails=1`);
          const data = await res.json();
          if (data && data.display_name) {
            setEnderecoDetectado(data.display_name);
          }
        } catch {
          // Silencioso em caso de rate limit
        }

        setLocalizandoGPS(false);
        toast.success(`🎯 Localização atual detectada via GPS: [${curLat}, ${curLng}]!`);
      },
      (err) => {
        setLocalizandoGPS(false);
        console.warn('GPS Warning:', err);
        if (!isAutoStart) {
          toast.info('Não foi possível obter o GPS automático. Você pode clicar no mapa ou pesquisar o endereço.');
        }
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 }
    );
  }, []);

  // Atualiza coordenadas caso receba novas props
  useEffect(() => {
    if (isOpen) {
      if (!forceLiveGPS) {
        const pLat = parseFloat(String(initialLat).replace(',', '.'));
        const pLng = parseFloat(String(initialLng).replace(',', '.'));
        const validLat = !isNaN(pLat) && pLat !== 0 ? pLat : defaultLat;
        const validLng = !isNaN(pLng) && pLng !== 0 ? pLng : defaultLng;

        setLat(validLat);
        setLng(validLng);
        setOrigemGPS(false);
      }
      if (enderecoInicial) setBuscaEndereco(enderecoInicial);
    }
  }, [isOpen, initialLat, initialLng, enderecoInicial, forceLiveGPS]);

  // Inicializa o Mapa Leaflet
  useEffect(() => {
    if (!isOpen || !mapContainerRef.current) return;

    const timer = setTimeout(() => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }

      const initialCenterLat = forceLiveGPS ? defaultLat : lat;
      const initialCenterLng = forceLiveGPS ? defaultLng : lng;

      const map = L.map(mapContainerRef.current, {
        center: [initialCenterLat, initialCenterLng],
        zoom: 17,
        zoomControl: false,
        attributionControl: false,
      });

      // Adiciona Controle de Zoom no canto inferior direito
      L.control.zoom({ position: 'bottomright' }).addTo(map);

      // Adiciona Layer de Tiles inicial
      const layerConfig = getTileUrl(tipoMapa);
      const tiles = L.tileLayer(layerConfig.url, {
        maxZoom: layerConfig.maxZoom,
        subdomains: ['a', 'b', 'c', 'd'],
      }).addTo(map);
      tileLayerRef.current = tiles;

      // Adiciona Marcador / Pin Arrasto
      const marker = L.marker([initialCenterLat, initialCenterLng], {
        icon: pinIcon,
        draggable: true,
        autoPan: true,
      }).addTo(map);

      // Evento de Drag no Marcador
      marker.on('dragend', () => {
        const position = marker.getLatLng();
        setLat(Number(position.lat.toFixed(6)));
        setLng(Number(position.lng.toFixed(6)));
        setOrigemGPS(false);
      });

      // Evento de Clique em Qualquer Ponto do Mapa
      map.on('click', (e) => {
        const { lat: clickLat, lng: clickLng } = e.latlng;
        marker.setLatLng([clickLat, clickLng]);
        setLat(Number(clickLat.toFixed(6)));
        setLng(Number(clickLng.toFixed(6)));
        setOrigemGPS(false);
      });

      markerRef.current = marker;
      mapInstanceRef.current = map;

      // SEMPRE busca a localização GPS atual do usuário quando solicitado ou aberto
      if ((forceLiveGPS || autoFetchGPS) && navigator.geolocation) {
        handleObterGPSAtual(map, marker, true);
      }
    }, 150);

    return () => {
      clearTimeout(timer);
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, [isOpen, forceLiveGPS, autoFetchGPS, handleObterGPSAtual]);

  // Altera o Layer (Satélite / Ruas / Dark)
  useEffect(() => {
    if (!mapInstanceRef.current || !tileLayerRef.current) return;

    mapInstanceRef.current.removeLayer(tileLayerRef.current);
    const layerConfig = getTileUrl(tipoMapa);
    const newTiles = L.tileLayer(layerConfig.url, {
      maxZoom: layerConfig.maxZoom,
      subdomains: ['a', 'b', 'c', 'd'],
    }).addTo(mapInstanceRef.current);
    tileLayerRef.current = newTiles;
  }, [tipoMapa]);

  // Busca de Endereço via Geocoding (Nominatim OpenStreetMap)
  const handleBuscarEndereco = async (e) => {
    if (e) e.preventDefault();
    if (!buscaEndereco.trim()) {
      toast.warn('Digite um endereço ou cidade para buscar.');
      return;
    }

    setBuscando(true);
    try {
      const query = encodeURIComponent(buscaEndereco.trim());
      const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${query}&countrycodes=br&limit=1`);
      const data = await res.json();

      if (data && data.length > 0) {
        const item = data[0];
        const newLat = Number(parseFloat(item.lat).toFixed(6));
        const newLng = Number(parseFloat(item.lon).toFixed(6));

        setLat(newLat);
        setLng(newLng);
        setEnderecoDetectado(item.display_name || '');
        setOrigemGPS(false);

        if (mapInstanceRef.current && markerRef.current) {
          markerRef.current.setLatLng([newLat, newLng]);
          mapInstanceRef.current.flyTo([newLat, newLng], 18, { duration: 1.2 });
        }

        toast.success('📍 Endereço localizado no mapa!');
      } else {
        toast.warn('Endereço não encontrado. Tente incluir a cidade ou clique diretamente no mapa.');
      }
    } catch {
      toast.error('Erro ao buscar endereço no mapa.');
    } finally {
      setBuscando(false);
    }
  };

  // Micro-ajuste por botões direcionais (D-pad) para precisão de telhado / antena
  const handleNudge = (dLat, dLng) => {
    const newLat = Number((lat + dLat).toFixed(6));
    const newLng = Number((lng + dLng).toFixed(6));

    setLat(newLat);
    setLng(newLng);

    if (markerRef.current && mapInstanceRef.current) {
      markerRef.current.setLatLng([newLat, newLng]);
      mapInstanceRef.current.panTo([newLat, newLng]);
    }
  };

  // Confirmar Coordenadas
  const handleConfirmar = () => {
    onConfirm?.({
      latitude: lat.toFixed(6),
      longitude: lng.toFixed(6),
      googleMapsLink: `https://www.google.com/maps?q=${lat.toFixed(6)},${lng.toFixed(6)}`,
      enderecoDetectado,
    });
    toast.success(`📍 Localização GPS confirmada: [${lat.toFixed(6)}, ${lng.toFixed(6)}]`);
    onClose?.();
  };

  if (!isOpen) return null;

  return (
    <div
      className="modal-overlay"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        width: '100vw',
        height: '100vh',
        backgroundColor: 'rgba(0, 0, 0, 0.88)',
        backdropFilter: 'blur(10px)',
        WebkitBackdropFilter: 'blur(10px)',
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'center',
        zIndex: 999999, // Acima de qualquer outro modal
        padding: '12px 14px',
        overflow: 'hidden',
        boxSizing: 'border-box',
      }}
    >
      <div
        className="modal-box"
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: '1080px',
          width: '98%',
          backgroundColor: '#0c1322',
          border: '1px solid #1e3a5f',
          borderRadius: '14px',
          padding: '12px 16px',
          boxShadow: '0 30px 60px -12px rgba(0, 0, 0, 0.98)',
          color: '#f8fafc',
          maxHeight: 'calc(100vh - 24px)',
          display: 'flex',
          flexDirection: 'column',
          boxSizing: 'border-box',
          overflow: 'hidden',
          scrollbarWidth: 'none',
        }}
      >
        {/* Cabeçalho do Seletor GPS */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '8px',
            borderBottom: '1px solid #1e293b',
            paddingBottom: '6px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '8px',
                background: 'rgba(239, 68, 68, 0.2)',
                color: '#ef4444',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '18px',
              }}
            >
              📍
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.1rem', color: '#f8fafc', fontWeight: 800 }}>
                Localização de Alta Precisão - Google Maps Integrado
              </h2>
              <span style={{ fontSize: '11px', color: '#94a3b8' }}>
                Arraste o pin vermelho ou clique em qualquer ponto do mapa para marcar a residência / antena do cliente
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
              fontSize: '15px',
              cursor: 'pointer',
              padding: '2px 8px',
              borderRadius: '6px',
            }}
          >
            ✕
          </button>
        </div>

        {/* Barra de Ferramentas: Busca + GPS + Alternador de Satélite */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
            marginBottom: '8px',
            flexWrap: 'wrap',
          }}
        >
          {/* Busca de Endereço */}
          <form
            onSubmit={handleBuscarEndereco}
            style={{ display: 'flex', gap: '5px', flex: 1, minWidth: '280px' }}
          >
            <input
              type="text"
              value={buscaEndereco}
              onChange={(e) => setBuscaEndereco(e.target.value)}
              placeholder="Digite um endereço ou cidade para centralizar o mapa..."
              className="internet-input"
              style={{ height: '32px', fontSize: '12px' }}
            />
            <button
              type="submit"
              disabled={buscando}
              style={{
                background: '#1e293b',
                border: '1px solid #334155',
                color: '#38bdf8',
                padding: '0 12px',
                borderRadius: '6px',
                fontSize: '12px',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
                whiteSpace: 'nowrap',
              }}
            >
              {buscando ? '⏳' : '🔍'} Buscar
            </button>
          </form>

          {/* Botão de Pegar GPS Atual */}
          <button
            type="button"
            onClick={() => handleObterGPSAtual()}
            disabled={localizandoGPS}
            style={{
              background: localizandoGPS ? 'rgba(56, 189, 248, 0.25)' : 'rgba(16, 185, 129, 0.2)',
              border: localizandoGPS ? '1.5px solid #38bdf8' : '1.5px solid #10b981',
              color: localizandoGPS ? '#38bdf8' : '#34d399',
              padding: '6px 12px',
              borderRadius: '6px',
              fontSize: '12px',
              fontWeight: 800,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '5px',
              boxShadow: '0 2px 8px rgba(16, 185, 129, 0.25)',
              whiteSpace: 'nowrap',
            }}
          >
            <span>🎯</span> {localizandoGPS ? 'Capturando GPS em Tempo Real...' : 'Usar Meu GPS Atual'}
          </button>

          {/* Seletor de Tipo de Mapa (Satélite / Ruas / Dark) */}
          <div
            style={{
              display: 'flex',
              background: '#111827',
              border: '1px solid #1e293b',
              borderRadius: '6px',
              padding: '2px',
            }}
          >
            <button
              type="button"
              onClick={() => setTipoMapa('satelite')}
              style={{
                background: tipoMapa === 'satelite' ? '#0284c7' : 'transparent',
                color: tipoMapa === 'satelite' ? '#ffffff' : '#94a3b8',
                border: 'none',
                padding: '4px 8px',
                borderRadius: '4px',
                fontSize: '11px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              🛰️ Satélite HD
            </button>
            <button
              type="button"
              onClick={() => setTipoMapa('ruas')}
              style={{
                background: tipoMapa === 'ruas' ? '#0284c7' : 'transparent',
                color: tipoMapa === 'ruas' ? '#ffffff' : '#94a3b8',
                border: 'none',
                padding: '4px 8px',
                borderRadius: '4px',
                fontSize: '11px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              🗺️ Ruas
            </button>
            <button
              type="button"
              onClick={() => setTipoMapa('dark')}
              style={{
                background: tipoMapa === 'dark' ? '#0284c7' : 'transparent',
                color: tipoMapa === 'dark' ? '#ffffff' : '#94a3b8',
                border: 'none',
                padding: '4px 8px',
                borderRadius: '4px',
                fontSize: '11px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              🌘 Tech Dark
            </button>
          </div>
        </div>

        {/* CONTAINER DO MAPA INTERATIVO LEAFLET */}
        <div
          style={{
            position: 'relative',
            width: '100%',
            height: '380px',
            borderRadius: '8px',
            overflow: 'hidden',
            border: '2px solid #1e3a5f',
            boxShadow: 'inset 0 0 20px rgba(0,0,0,0.8)',
          }}
        >
          <div ref={mapContainerRef} style={{ width: '100%', height: '100%' }} />

          {/* Badge de Instrução e Status GPS Flutuante no Topo do Mapa */}
          <div
            style={{
              position: 'absolute',
              top: '10px',
              left: '50%',
              transform: 'translateX(-50%)',
              background: localizandoGPS
                ? 'rgba(14, 116, 144, 0.92)'
                : origemGPS
                ? 'rgba(6, 78, 59, 0.92)'
                : 'rgba(12, 19, 34, 0.88)',
              border: localizandoGPS
                ? '1px solid #38bdf8'
                : origemGPS
                ? '1px solid #34d399'
                : '1px solid rgba(56, 189, 248, 0.4)',
              backdropFilter: 'blur(8px)',
              padding: '5px 14px',
              borderRadius: '20px',
              color: '#ffffff',
              fontSize: '11.5px',
              fontWeight: 700,
              zIndex: 1000,
              pointerEvents: 'none',
              boxShadow: '0 4px 14px rgba(0,0,0,0.6)',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            {localizandoGPS ? (
              <span>🛰️ Obtendo sua localização atual via GPS em tempo real...</span>
            ) : origemGPS ? (
              <span>🎯 Ponto de Partida: Minha Localização Atual ({lat.toFixed(6)}, {lng.toFixed(6)})</span>
            ) : (
              <span>🖱️ Clique no telhado/poste ou arraste o marcador vermelho</span>
            )}
          </div>

          {/* D-PAD / Micro-Ajuste de Precisão no Canto do Mapa */}
          <div
            style={{
              position: 'absolute',
              bottom: '12px',
              left: '12px',
              background: 'rgba(12, 19, 34, 0.9)',
              border: '1px solid #1e3a5f',
              backdropFilter: 'blur(6px)',
              padding: '6px',
              borderRadius: '8px',
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 24px)',
              gridTemplateRows: 'repeat(3, 24px)',
              gap: '2px',
              zIndex: 1000,
              boxShadow: '0 4px 12px rgba(0,0,0,0.6)',
            }}
            title="Micro-ajuste milimétrico da antena"
          >
            <div />
            <button
              type="button"
              onClick={() => handleNudge(0.00003, 0)}
              style={{
                background: '#1e293b',
                border: '1px solid #334155',
                color: '#38bdf8',
                borderRadius: '4px',
                fontSize: '10px',
                fontWeight: 900,
                cursor: 'pointer',
              }}
              title="Norte"
            >
              ▲
            </button>
            <div />
            <button
              type="button"
              onClick={() => handleNudge(0, -0.00003)}
              style={{
                background: '#1e293b',
                border: '1px solid #334155',
                color: '#38bdf8',
                borderRadius: '4px',
                fontSize: '10px',
                fontWeight: 900,
                cursor: 'pointer',
              }}
              title="Oeste"
            >
              ◄
            </button>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '9px',
                color: '#64748b',
                fontWeight: 800,
              }}
            >
              🎯
            </div>
            <button
              type="button"
              onClick={() => handleNudge(0, 0.00003)}
              style={{
                background: '#1e293b',
                border: '1px solid #334155',
                color: '#38bdf8',
                borderRadius: '4px',
                fontSize: '10px',
                fontWeight: 900,
                cursor: 'pointer',
              }}
              title="Leste"
            >
              ►
            </button>
            <div />
            <button
              type="button"
              onClick={() => handleNudge(-0.00003, 0)}
              style={{
                background: '#1e293b',
                border: '1px solid #334155',
                color: '#38bdf8',
                borderRadius: '4px',
                fontSize: '10px',
                fontWeight: 900,
                cursor: 'pointer',
              }}
              title="Sul"
            >
              ▼
            </button>
            <div />
          </div>
        </div>

        {/* Rodapé: Coordenadas Atuais + Botões de Ação */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginTop: '8px',
            paddingTop: '6px',
            borderTop: '1px solid #1e293b',
            flexWrap: 'wrap',
            gap: '8px',
          }}
        >
          {/* Exibição das Coordenadas com alta precisão */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <div
              style={{
                background: '#111827',
                border: '1px solid #1e293b',
                padding: '4px 10px',
                borderRadius: '6px',
                fontFamily: 'Consolas, Monaco, monospace',
                fontSize: '11.5px',
              }}
            >
              <span style={{ color: '#94a3b8' }}>LAT: </span>
              <strong style={{ color: '#38bdf8' }}>{lat.toFixed(6)}</strong>
            </div>

            <div
              style={{
                background: '#111827',
                border: '1px solid #1e293b',
                padding: '4px 10px',
                borderRadius: '6px',
                fontFamily: 'Consolas, Monaco, monospace',
                fontSize: '11.5px',
              }}
            >
              <span style={{ color: '#94a3b8' }}>LNG: </span>
              <strong style={{ color: '#38bdf8' }}>{lng.toFixed(6)}</strong>
            </div>

            {enderecoDetectado && (
              <span
                style={{
                  fontSize: '10.5px',
                  color: '#cbd5e1',
                  maxWidth: '320px',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
                title={enderecoDetectado}
              >
                📍 {enderecoDetectado}
              </span>
            )}

            <a
              href={`https://www.google.com/maps?q=${lat.toFixed(6)},${lng.toFixed(6)}`}
              target="_blank"
              rel="noreferrer"
              style={{
                color: '#38bdf8',
                fontSize: '11px',
                textDecoration: 'none',
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                gap: '3px',
              }}
            >
              <span>🌍</span> Abrir no Google Maps ↗
            </a>
          </div>

          {/* Botões de Ação */}
          <div style={{ display: 'flex', gap: '8px' }}>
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
              type="button"
              onClick={handleConfirmar}
              style={{
                background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                border: '1px solid #34d399',
                color: '#ffffff',
                padding: '7px 20px',
                borderRadius: '6px',
                fontSize: '12.5px',
                fontWeight: 800,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '5px',
                boxShadow: '0 3px 12px rgba(16, 185, 129, 0.4)',
              }}
            >
              <span>✅</span> Confirmar Localização Selecionada
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
