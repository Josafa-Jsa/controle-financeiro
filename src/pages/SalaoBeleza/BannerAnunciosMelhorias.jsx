// src/pages/SalaoBeleza/BannerAnunciosMelhorias.jsx
import React, { useState, useEffect, useRef } from 'react';
import ModalUpgradeModulo from './ModalUpgradeModulo';

export const ANUNCIOS_PROPAGANDA = [
  {
    id: 'cabelo',
    tag: 'Cabelos & Visagismo',
    icone: '💇‍♀️',
    cor: '#eab308',
    gradiente: 'linear-gradient(135deg, rgba(234, 179, 8, 0.16) 0%, rgba(217, 119, 6, 0.08) 100%)',
    borda: 'rgba(234, 179, 8, 0.45)',
    titulo: 'Ficha Capilar, Mechas Iluminadas & Cronograma',
    subtitulo: 'Eleve o padrão dos seus serviços de mechas, químicas e tratamentos capilares',
    beneficios: [
      'Histórico de misturas químicas, volumagem de ox e tonalizantes',
      'Registro de antes/depois e termo digital de teste de mecha',
      'Lembrete automático para retorno de retoque de raiz e hidratação',
    ],
    destaque: 'Fidelização de 35% mais clientes em serviços de alto valor',
    ramoId: 'cabelo',
  },
  {
    id: 'barbearia',
    tag: 'Barbearia & Barber Shop',
    icone: '💈',
    cor: '#3b82f6',
    gradiente: 'linear-gradient(135deg, rgba(59, 130, 246, 0.16) 0%, rgba(37, 99, 235, 0.08) 100%)',
    borda: 'rgba(59, 130, 246, 0.45)',
    titulo: 'Barboterapia com Toalha Quente & Gestão de Cadeiras',
    subtitulo: 'Agilidade máxima no fluxo de cortes masculinos, degradê e cuidados com a barba',
    beneficios: [
      'Controle dinâmico de tempo de cadeira e fila por barbeiro',
      'Combos masculinos rápidos (Cabelo + Barba + Sobrancelha)',
      'Checkout ágil via PIX direto com emissão de recibo no celular',
    ],
    destaque: 'Aumento de até 40% no faturamento com combos rápidos',
    ramoId: 'barbearia',
  },
  {
    id: 'esmaltacao',
    tag: 'Nails & Nail Designer',
    icone: '💅',
    cor: '#f43f5e',
    gradiente: 'linear-gradient(135deg, rgba(244, 63, 94, 0.16) 0%, rgba(225, 29, 72, 0.08) 100%)',
    borda: 'rgba(244, 63, 94, 0.45)',
    titulo: 'Alongamento em Gel, Fibra & Spa dos Pés Podal',
    subtitulo: 'Mantenha a agenda lotada com controle de manutenção a cada 15-20 dias',
    beneficios: [
      'Alerta automático no WhatsApp avisando a data de manutenção das unhas',
      'Catálogo de formatos: Stiletto, Almond, Bailarina e Quadrada',
      'Procedimentos de Spa dos Pés, cutilagem russa e esmaltação em gel',
    ],
    destaque: 'Zero perda de clientes por esquecimento de manutenção',
    ramoId: 'esmaltacao',
  },
  {
    id: 'cilios',
    tag: 'Lash Design & Extensão de Cílios',
    icone: '👁️',
    cor: '#ec4899',
    gradiente: 'linear-gradient(135deg, rgba(236, 72, 153, 0.16) 0%, rgba(219, 39, 119, 0.08) 100%)',
    borda: 'rgba(236, 72, 153, 0.45)',
    titulo: 'Mapeamento Lash, Ficha de Olhos & Retorno Inteligente',
    subtitulo: 'Atendimento de alta precisão com ficha de anamnese e controle de retenção',
    beneficios: [
      'Mapeamento visual do mapping (Gatinho, Boneca, Fox Eyes, Natural)',
      'Termo de consentimento digital e ficha de alergia/anamnese',
      'Disparo automático de lembrete de manutenção entre 15 e 21 dias',
    ],
    destaque: 'Padrão estético de clínica com fidelização contínua',
    ramoId: 'cilios',
  },
  {
    id: 'botox',
    tag: 'Harmonização Facial & Botox',
    icone: '💉',
    cor: '#8b5cf6',
    gradiente: 'linear-gradient(135deg, rgba(139, 92, 246, 0.16) 0%, rgba(124, 58, 237, 0.08) 100%)',
    borda: 'rgba(139, 92, 246, 0.45)',
    titulo: 'Prontuário com Mapeamento Facial & Injetáveis',
    subtitulo: 'Procedimentos injetáveis com blindagem jurídica e valorização profissional',
    beneficios: [
      'Mapeamento dos pontos de aplicação de toxina botulínica e preenchimento',
      'Registro do lote, validade da marca e fotos de antes/depois',
      'Agendamento automático do retorno de avaliação de 15 dias',
    ],
    destaque: 'Procedimentos de alto tíquete com máxima credibilidade',
    ramoId: 'botox',
  },
  {
    id: 'spa',
    tag: 'Spa, Terapias & Bem-Estar',
    icone: '🧖‍♀️',
    cor: '#10b981',
    gradiente: 'linear-gradient(135deg, rgba(16, 185, 129, 0.16) 0%, rgba(5, 150, 105, 0.08) 100%)',
    borda: 'rgba(16, 185, 129, 0.45)',
    titulo: 'Pacotes de Sessões de Massoterapia & Drenagem',
    subtitulo: 'Venda de pacotes recorrentes com controle individual de cada sessão',
    beneficios: [
      'Gestão de pacotes fechados (ex: 5 ou 10 sessões de drenagem linfática)',
      'Ficha de avaliação corporal, medidas e queixas de dores/tensão',
      'Ambiente com aromaterapia e reservas com antecedência',
    ],
    destaque: 'Previsibilidade financeira com venda antecipada de pacotes',
    ramoId: 'spa',
  },
  {
    id: 'whatsapp_ia',
    tag: 'Automação WhatsApp & Lembretes',
    icone: '🤖',
    cor: '#22c55e',
    gradiente: 'linear-gradient(135deg, rgba(34, 197, 94, 0.16) 0%, rgba(21, 128, 61, 0.08) 100%)',
    borda: 'rgba(34, 197, 94, 0.45)',
    titulo: 'Lembretes Automáticos Anti-Falta 24h & 2h Antes',
    subtitulo: 'Elimine os "bolos" com confirmação instantânea de agendamentos no WhatsApp',
    beneficios: [
      'Mensagem com nome da cliente, horário marcado e endereço do salão',
      'Cliente confirma presença ou solicita reagendamento com 1 toque',
      'Redução comprovada de até 85% dos horários ociosos',
    ],
    destaque: 'Economia de mais de 10 horas semanais no atendimento manual',
    ramoId: null,
  },
  {
    id: 'comprovante_pix',
    tag: 'Comprovantes & Financeiro',
    icone: '🧾',
    cor: '#06b6d4',
    gradiente: 'linear-gradient(135deg, rgba(6, 182, 212, 0.16) 0%, rgba(8, 145, 178, 0.08) 100%)',
    borda: 'rgba(6, 182, 212, 0.45)',
    titulo: 'Recibo Profissional Personalizado com Logo e PIX',
    subtitulo: 'Encante sua cliente na hora de pagar com comprovante digital instantâneo',
    beneficios: [
      'Comprovante com dados do salão, CNPJ, logo e detalhamento dos serviços',
      'Envio direto para o WhatsApp da cliente ou download do PDF na hora',
      'Padrão executivo que passa credibilidade de grande franquia',
    ],
    destaque: '100% dos pagamentos comprovados com assinatura JSA Tecnologia',
    ramoId: null,
  },
  {
    id: 'bio_link',
    tag: 'Agendamento Online Link na Bio',
    icone: '🔗',
    cor: '#f59e0b',
    gradiente: 'linear-gradient(135deg, rgba(245, 158, 11, 0.16) 0%, rgba(217, 119, 6, 0.08) 100%)',
    borda: 'rgba(245, 158, 11, 0.45)',
    titulo: 'Agendamento 24h no Instagram sem Você Precisar Responder',
    subtitulo: 'Sua cliente agenda sozinha em qualquer dia ou hora pelo Link na Bio',
    beneficios: [
      'Catálogo completo dos procedimentos com fotos, duração e preços',
      'Sua cliente escolhe o profissional e o melhor horário disponível na grade',
      'Cobrança antecipada de sinal de reserva para garantir o horário',
    ],
    destaque: 'Mais de 60% dos agendamentos ocorrem fora do horário comercial',
    ramoId: null,
  },
];

export default function BannerAnunciosMelhorias({
  salaoAtivo,
  configSalao,
  ramosLiberados = [],
  usuarioAtual = {},
}) {
  const [slideAtual, setSlideAtual] = useState(0);
  const [pausado, setPausado] = useState(false);
  const [modalUpgradeAberto, setModalUpgradeAberto] = useState(false);
  const [moduloParaUpgrade, setModuloParaUpgrade] = useState(null);

  const tempoTrocaMs = 6500;
  const timerRef = useRef(null);

  const totalAnuncios = ANUNCIOS_PROPAGANDA.length;
  const anuncio = ANUNCIOS_PROPAGANDA[slideAtual] || ANUNCIOS_PROPAGANDA[0];
  const jaAtivo = anuncio.ramoId ? ramosLiberados.includes(anuncio.ramoId) : true;

  // Rotação automática suave
  useEffect(() => {
    if (pausado || modalUpgradeAberto) {
      if (timerRef.current) clearInterval(timerRef.current);
      return;
    }

    timerRef.current = setInterval(() => {
      setSlideAtual((prev) => (prev + 1) % totalAnuncios);
    }, tempoTrocaMs);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [pausado, modalUpgradeAberto, totalAnuncios]);

  const irParaProximo = () => {
    setSlideAtual((prev) => (prev + 1) % totalAnuncios);
  };

  const irParaAnterior = () => {
    setSlideAtual((prev) => (prev - 1 + totalAnuncios) % totalAnuncios);
  };

  const handleAbrirUpgrade = (item) => {
    setModuloParaUpgrade(item || anuncio);
    setModalUpgradeAberto(true);
  };

  return (
    <>
      {/* Banner Compacto e Responsivo de Propagandas de Melhorias */}
      <div
        onMouseEnter={() => setPausado(true)}
        onMouseLeave={() => setPausado(false)}
        style={{
          width: '100%',
          maxWidth: '100%',
          boxSizing: 'border-box',
          minWidth: 0,
          background: anuncio.gradiente,
          border: `1px solid ${anuncio.borda}`,
          borderRadius: '14px',
          padding: '14px 16px',
          boxShadow: `0 6px 20px rgba(0, 0, 0, 0.28), 0 0 15px ${anuncio.cor}12`,
          position: 'relative',
          overflow: 'hidden',
          transition: 'all 0.3s ease-in-out',
        }}
      >
        {/* Barra Superior Compacta com Controles */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
            marginBottom: '10px',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
            <span
              style={{
                fontSize: '9.5px',
                fontWeight: 900,
                textTransform: 'uppercase',
                letterSpacing: '0.5px',
                padding: '2px 8px',
                borderRadius: '999px',
                background: anuncio.cor,
                color: '#0f172a',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                boxShadow: `0 2px 8px ${anuncio.cor}44`,
              }}
            >
              <span>📢</span> MELHORIA • {slideAtual + 1}/{totalAnuncios}
            </span>

            <span
              style={{
                fontSize: '10.5px',
                fontWeight: 700,
                color: '#f8fafc',
                background: 'rgba(255, 255, 255, 0.08)',
                padding: '2px 8px',
                borderRadius: '999px',
                border: '1px solid rgba(255, 255, 255, 0.12)',
              }}
            >
              {anuncio.tag}
            </span>
          </div>

          {/* Navegação Anterior / Próximo Compacta */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
            <button
              type="button"
              onClick={irParaAnterior}
              title="Anúncio anterior"
              style={{
                background: 'rgba(255, 255, 255, 0.08)',
                border: '1px solid rgba(255, 255, 255, 0.15)',
                color: '#f8fafc',
                borderRadius: '5px',
                width: '24px',
                height: '24px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                fontSize: '11px',
              }}
            >
              ◀
            </button>

            <button
              type="button"
              onClick={irParaProximo}
              title="Próximo anúncio de melhoria"
              style={{
                background: 'rgba(255, 255, 255, 0.08)',
                border: '1px solid rgba(255, 255, 255, 0.15)',
                color: '#f8fafc',
                borderRadius: '5px',
                width: '24px',
                height: '24px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                fontSize: '11px',
              }}
            >
              ▶
            </button>
          </div>
        </div>

        {/* Conteúdo Central do Anúncio Atual */}
        <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
          {/* Ícone */}
          <div
            style={{
              fontSize: '26px',
              width: '46px',
              height: '46px',
              borderRadius: '10px',
              background: 'rgba(15, 23, 42, 0.7)',
              border: `1px solid ${anuncio.borda}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              boxShadow: `0 4px 12px ${anuncio.cor}25`,
            }}
          >
            {anuncio.icone}
          </div>

          {/* Textos */}
          <div style={{ flex: 1, minWidth: 0 }}>
            <h4
              style={{
                margin: '0 0 2px 0',
                fontSize: '13.5px',
                fontWeight: 800,
                color: '#ffffff',
                lineHeight: '1.25',
              }}
            >
              {anuncio.titulo}
            </h4>

            <p
              style={{
                margin: '0 0 8px 0',
                fontSize: '11.5px',
                color: '#cbd5e1',
                lineHeight: '1.4',
              }}
            >
              {anuncio.subtitulo}
            </p>

            {/* Benefícios em lista enxuta */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginBottom: '8px' }}>
              {anuncio.beneficios.slice(0, 2).map((b, idx) => (
                <div
                  key={idx}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '5px',
                    fontSize: '11px',
                    color: '#e2e8f0',
                  }}
                >
                  <span style={{ color: anuncio.cor, fontWeight: 900, flexShrink: 0 }}>✓</span>
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{b}</span>
                </div>
              ))}
            </div>

            {/* Destaque / Impacto */}
            <span
              style={{
                display: 'inline-block',
                fontSize: '10.5px',
                fontWeight: 700,
                color: anuncio.cor,
                background: 'rgba(15, 23, 42, 0.5)',
                padding: '2px 8px',
                borderRadius: '4px',
                border: `1px dashed ${anuncio.borda}`,
              }}
            >
              🔥 {anuncio.destaque}
            </span>
          </div>
        </div>

        {/* Rodapé do Banner: Status + Botão de Aquisição / Upgrade */}
        <div
          style={{
            marginTop: '12px',
            paddingTop: '10px',
            borderTop: '1px solid rgba(255, 255, 255, 0.08)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
            <span
              style={{
                width: '6px',
                height: '6px',
                borderRadius: '50%',
                background: jaAtivo ? '#10b981' : '#f59e0b',
                display: 'inline-block',
              }}
            />
            <span style={{ fontSize: '10.5px', color: jaAtivo ? '#34d399' : '#94a3b8', fontWeight: 700 }}>
              {jaAtivo ? 'Módulo já ativo no seu salão' : 'Disponível para Upgrade'}
            </span>
          </div>

          <button
            type="button"
            onClick={() => handleAbrirUpgrade(anuncio)}
            style={{
              background: `linear-gradient(135deg, ${anuncio.cor}, #ec4899)`,
              color: '#ffffff',
              border: 'none',
              padding: '7px 14px',
              borderRadius: '999px',
              fontSize: '11.5px',
              fontWeight: 800,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              boxShadow: `0 3px 12px ${anuncio.cor}44`,
              transition: 'all 0.2s ease',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'scale(1.02)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'scale(1)';
            }}
          >
            <span>🚀</span>
            <span>{jaAtivo ? 'Solicitar Recurso Extra' : 'Fazer Upgrade deste Módulo'}</span>
            <span>→</span>
          </button>
        </div>

        {/* Indicadores de Paginação / Dots enxutos */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '4px',
            marginTop: '10px',
          }}
        >
          {ANUNCIOS_PROPAGANDA.map((item, index) => {
            const isActive = index === slideAtual;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSlideAtual(index)}
                title={`Ir para anúncio: ${item.tag}`}
                style={{
                  width: isActive ? '18px' : '5px',
                  height: '5px',
                  borderRadius: '999px',
                  background: isActive ? item.cor : 'rgba(255, 255, 255, 0.2)',
                  border: 'none',
                  cursor: 'pointer',
                  padding: 0,
                  transition: 'all 0.3s ease',
                }}
              />
            );
          })}
        </div>
      </div>

      {/* MODAL DE AQUISIÇÃO / UPGRADE DO MÓDULO */}
      <ModalUpgradeModulo
        isOpen={modalUpgradeAberto}
        onClose={() => setModalUpgradeAberto(false)}
        modulo={moduloParaUpgrade}
        salao={salaoAtivo}
        configSalao={configSalao}
        usuario={usuarioAtual}
      />
    </>
  );
}
