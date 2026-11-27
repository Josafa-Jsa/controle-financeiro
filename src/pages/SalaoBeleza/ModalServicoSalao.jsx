// src/pages/SalaoBeleza/ModalServicoSalao.jsx
import React, { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import {
  CATEGORIAS_SERVICOS,
  PUBLICOS_ALVO,
  TIPOS_OFERTA,
  salvarServico,
  obterConfiguracaoSalao,
} from '../../services/salaoBelezaService';

export default function ModalServicoSalao({ isOpen, onClose, onSucesso, servicoEdicao = null, salaoId = null }) {
  const configSalao = obterConfiguracaoSalao(salaoId);

  const [nome, setNome] = useState('');
  const [categoria, setCategoria] = useState(CATEGORIAS_SERVICOS[0]);
  const [publico, setPublico] = useState('Feminino');
  const [duracaoMinutos, setDuracaoMinutos] = useState(45);
  const [valor, setValor] = useState('85.00');
  const [tipoOferta, setTipoOferta] = useState('normal'); // 'normal' | 'promocao' | 'oferta' | 'combo'
  const [valorPromocional, setValorPromocional] = useState('');
  const [descricaoOferta, setDescricaoOferta] = useState('');
  const [itensInclusos, setItensInclusos] = useState('');
  const [descricao, setDescricao] = useState('');
  const [destaque, setDestaque] = useState(false);

  useEffect(() => {
    if (isOpen) {
      if (servicoEdicao) {
        setNome(servicoEdicao.nome || '');
        setCategoria(servicoEdicao.categoria || CATEGORIAS_SERVICOS[0]);
        setPublico(servicoEdicao.publico || 'Feminino');
        setDuracaoMinutos(servicoEdicao.duracaoMinutos || 30);
        setValor(servicoEdicao.valor !== undefined ? String(servicoEdicao.valor) : '0');
        setTipoOferta(servicoEdicao.tipoOferta || 'normal');
        setValorPromocional(
          servicoEdicao.valorPromocional !== undefined && servicoEdicao.valorPromocional !== null
            ? String(servicoEdicao.valorPromocional)
            : ''
        );
        setDescricaoOferta(servicoEdicao.descricaoOferta || '');
        setItensInclusos(servicoEdicao.itensInclusos || '');
        setDescricao(servicoEdicao.descricao || '');
        setDestaque(Boolean(servicoEdicao.destaque));
      } else {
        setNome('');
        setCategoria(CATEGORIAS_SERVICOS[0]);
        setPublico('Feminino');
        setDuracaoMinutos(45);
        setValor('80.00');
        setTipoOferta('normal');
        setValorPromocional('');
        setDescricaoOferta('');
        setItensInclusos('');
        setDescricao('');
        setDestaque(false);
      }
    }
  }, [isOpen, servicoEdicao]);

  if (!isOpen) return null;

  const valorNum = Number(valor.replace(',', '.')) || 0;
  const valorPromoNum = valorPromocional ? Number(valorPromocional.replace(',', '.')) : null;
  const temDesconto = tipoOferta !== 'normal' && valorPromoNum !== null && valorPromoNum > 0 && valorPromoNum < valorNum;
  const economia = temDesconto ? valorNum - valorPromoNum : 0;
  const pctDesconto = temDesconto ? Math.round((economia / valorNum) * 100) : 0;

  const handleSubmit = (e) => {
    e.preventDefault();

    if (!nome.trim()) {
      toast.warn('⚠️ Informe o nome do procedimento ou combo.');
      return;
    }

    if (valorNum <= 0) {
      toast.warn('⚠️ Informe um valor válido para o procedimento.');
      return;
    }

    if (tipoOferta !== 'normal' && valorPromoNum && valorPromoNum <= 0) {
      toast.warn('⚠️ O valor promocional deve ser maior que zero.');
      return;
    }

    const payload = {
      ...(servicoEdicao || {}),
      nome: nome.trim(),
      categoria,
      publico,
      duracaoMinutos: Number(duracaoMinutos) || 30,
      valor: valorNum,
      tipoOferta,
      valorPromocional: tipoOferta !== 'normal' && valorPromoNum ? valorPromoNum : null,
      descricaoOferta: descricaoOferta.trim(),
      itensInclusos: itensInclusos.trim(),
      descricao: descricao.trim(),
      destaque,
    };

    try {
      const salvo = salvarServico(payload, salaoId);
      toast.success(
        servicoEdicao
          ? `✨ Procedimento "${salvo.nome}" atualizado com sucesso!`
          : `🎉 Novo procedimento/combo "${salvo.nome}" cadastrado!`
      );
      if (onSucesso) onSucesso(salvo);
      onClose();
    } catch (err) {
      console.error(err);
      toast.error('❌ Erro ao salvar procedimento.');
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true">
      <div
        className="modal-card modal-xl"
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: '780px',
          width: '95%',
          background: '#0d131f',
          border: '1.5px solid rgba(236, 72, 153, 0.4)',
          borderRadius: '16px',
          padding: '24px 28px',
          boxShadow: '0 25px 60px rgba(0, 0, 0, 0.85), 0 0 30px rgba(236, 72, 153, 0.15)',
          maxHeight: '90vh',
          overflowY: 'auto',
        }}
      >
        {/* Header do Modal */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: '1px solid #1e293b',
            paddingBottom: '16px',
            marginBottom: '18px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
              style={{
                width: '44px',
                height: '44px',
                borderRadius: '12px',
                background: 'linear-gradient(135deg, #ec4899 0%, #a855f7 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '22px',
              }}
            >
              ✂️
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800, color: '#ffffff' }}>
                {servicoEdicao ? 'Editar Procedimento / Combo' : 'Novo Procedimento, Oferta ou Combo'}
              </h2>
              <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: '#94a3b8' }}>
                {configSalao.nomeSalao} • Gestão completa de estética, salão, barbearia, spa e makers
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

        {/* Formulário */}
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Linha 1: Nome do Serviço e Categoria */}
          <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: '14px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                ✨ Nome do Procedimento / Combo / Oferta: *
              </label>
              <input
                type="text"
                required
                placeholder="Ex: COMBO VIP: Cabelo + Barba + Sobrancelha"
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
                  fontWeight: 600,
                  boxSizing: 'border-box',
                }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                🏷️ Categoria / Especialidade: *
              </label>
              <select
                value={categoria}
                onChange={(e) => {
                  setCategoria(e.target.value);
                  if (e.target.value === 'Combos & Pacotes') {
                    setTipoOferta('combo');
                  }
                  if (e.target.value === 'Barbearia & Masculino') {
                    setPublico('Masculino');
                  }
                }}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  background: '#1e293b',
                  border: '1px solid #334155',
                  borderRadius: '8px',
                  color: '#f8fafc',
                  fontSize: '13.5px',
                  boxSizing: 'border-box',
                }}
              >
                {CATEGORIAS_SERVICOS.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Linha 2: Público-Alvo e Duração */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                👥 Público-Alvo:
              </label>
              <select
                value={publico}
                onChange={(e) => setPublico(e.target.value)}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  background: '#1e293b',
                  border: '1px solid #334155',
                  borderRadius: '8px',
                  color: '#f8fafc',
                  fontSize: '13.5px',
                  boxSizing: 'border-box',
                }}
              >
                {PUBLICOS_ALVO.map((pub) => (
                  <option key={pub} value={pub}>
                    {pub === 'Feminino' ? '👩 Feminino' : pub === 'Masculino' ? '👨 Masculino' : '✨ Unissex'}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                ⏱️ Duração Estimada:
              </label>
              <select
                value={duracaoMinutos}
                onChange={(e) => setDuracaoMinutos(Number(e.target.value))}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  background: '#1e293b',
                  border: '1px solid #334155',
                  borderRadius: '8px',
                  color: '#f8fafc',
                  fontSize: '13.5px',
                  boxSizing: 'border-box',
                }}
              >
                <option value={15}>15 minutos (Express)</option>
                <option value={30}>30 minutos</option>
                <option value={40}>40 minutos</option>
                <option value={45}>45 minutos</option>
                <option value={50}>50 minutos</option>
                <option value={60}>60 minutos (1 hora)</option>
                <option value={75}>75 minutos (1h 15m)</option>
                <option value={90}>90 minutos (1h 30m)</option>
                <option value={120}>120 minutos (2 horas)</option>
                <option value={180}>180 minutos (3 horas - Química/Noivas)</option>
              </select>
            </div>
          </div>

          {/* Linha 3: TIPO DE OFERTA / CONDIÇÃO COMERCIAL (Destaque visual) */}
          <div
            style={{
              background: '#090d16',
              border: '1px solid #1e293b',
              borderRadius: '12px',
              padding: '14px 16px',
            }}
          >
            <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 700, color: '#f8fafc', marginBottom: '10px' }}>
              🎁 Tipo de Condição Comercial:
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '8px' }}>
              {TIPOS_OFERTA.map((item) => {
                const ativo = tipoOferta === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTipoOferta(item.id)}
                    style={{
                      background: ativo ? `${item.cor}22` : '#1e293b',
                      border: `1.5px solid ${ativo ? item.cor : '#334155'}`,
                      color: ativo ? '#ffffff' : '#94a3b8',
                      padding: '10px 12px',
                      borderRadius: '8px',
                      fontSize: '12px',
                      fontWeight: ativo ? 800 : 600,
                      cursor: 'pointer',
                      textAlign: 'center',
                      transition: 'all 0.2s ease',
                    }}
                  >
                    <div>{item.badge}</div>
                    <small style={{ fontSize: '10.5px', opacity: 0.85 }}>{item.label}</small>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Linha 4: VALORES (Base e Promocional / Combo) */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                💰 Valor Normal / De Tabela (R$): *
              </label>
              <div style={{ position: 'relative' }}>
                <span style={{ position: 'absolute', left: '12px', top: '10px', color: '#94a3b8', fontWeight: 700, fontSize: '13px' }}>
                  R$
                </span>
                <input
                  type="number"
                  step="0.01"
                  required
                  placeholder="0,00"
                  value={valor}
                  onChange={(e) => setValor(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '10px 12px 10px 38px',
                    background: '#1e293b',
                    border: '1px solid #334155',
                    borderRadius: '8px',
                    color: '#38bdf8',
                    fontSize: '15px',
                    fontWeight: 800,
                    boxSizing: 'border-box',
                  }}
                />
              </div>
            </div>

            {tipoOferta !== 'normal' && (
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#34d399', marginBottom: '6px' }}>
                  {tipoOferta === 'combo' ? '🎁 Valor do Combo Promocional (R$):' : '🔥 Valor Promocional / Oferta (R$):'}
                </label>
                <div style={{ position: 'relative' }}>
                  <span style={{ position: 'absolute', left: '12px', top: '10px', color: '#34d399', fontWeight: 700, fontSize: '13px' }}>
                    R$
                  </span>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="Ex: 85,00"
                    value={valorPromocional}
                    onChange={(e) => setValorPromocional(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '10px 12px 10px 38px',
                      background: 'rgba(16, 185, 129, 0.1)',
                      border: '1.5px solid #10b981',
                      borderRadius: '8px',
                      color: '#34d399',
                      fontSize: '15px',
                      fontWeight: 800,
                      boxSizing: 'border-box',
                    }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Caixa de Economia / Destaque do Desconto */}
          {temDesconto && (
            <div
              style={{
                background: 'rgba(16, 185, 129, 0.12)',
                border: '1px dashed #10b981',
                borderRadius: '8px',
                padding: '10px 14px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '8px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ fontSize: '18px' }}>🎉</span>
                <span style={{ fontSize: '13px', color: '#6ee7b7' }}>
                  Cliente economiza <strong>R$ {economia.toFixed(2).replace('.', ',')}</strong> ({pctDesconto}% OFF de desconto)!
                </span>
              </div>
              <span style={{ background: '#10b981', color: '#0f172a', fontWeight: 800, fontSize: '11px', padding: '2px 8px', borderRadius: '4px' }}>
                {pctDesconto}% DE DESCONTO
              </span>
            </div>
          )}

          {/* Linha 5: Detalhes da Promoção ou Combo */}
          {tipoOferta !== 'normal' && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '14px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                  📢 Título / Regra da Oferta ou Promoção:
                </label>
                <input
                  type="text"
                  placeholder="Ex: Terça e Quarta Maluca • Válido para pagamentos via PIX"
                  value={descricaoOferta}
                  onChange={(e) => setDescricaoOferta(e.target.value)}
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
                  📦 Itens Inclusos no Pacote / Combo:
                </label>
                <input
                  type="text"
                  placeholder="Ex: Corte Degradê, Barboterapia Toalha Quente e Sobrancelha"
                  value={itensInclusos}
                  onChange={(e) => setItensInclusos(e.target.value)}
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
          )}

          {/* Descrição Geral do Procedimento */}
          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
              📝 Descrição Detalhada do Procedimento:
            </label>
            <textarea
              rows={2}
              placeholder="Descreva as técnicas, produtos utilizados e os diferenciais do atendimento..."
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              style={{
                width: '100%',
                padding: '9px 12px',
                background: '#1e293b',
                border: '1px solid #334155',
                borderRadius: '8px',
                color: '#f8fafc',
                fontSize: '13px',
                boxSizing: 'border-box',
                resize: 'vertical',
              }}
            />
          </div>

          {/* Destaque */}
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={destaque}
              onChange={(e) => setDestaque(e.target.checked)}
              style={{ width: '16px', height: '16px', accentColor: '#ec4899' }}
            />
            <span style={{ fontSize: '12.5px', color: '#cbd5e1' }}>
              ⭐ Destacar este procedimento/combo na vitrine principal e sugerir prioritariamente na IA do WhatsApp
            </span>
          </label>

          {/* Rodapé / Ações */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'flex-end',
              gap: '12px',
              borderTop: '1px solid #1e293b',
              paddingTop: '16px',
              marginTop: '4px',
            }}
          >
            <button
              type="button"
              onClick={onClose}
              style={{
                background: 'transparent',
                border: '1px solid #334155',
                color: '#94a3b8',
                padding: '10px 20px',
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
              className="btn-salao-primary"
              style={{
                padding: '10px 24px',
                fontSize: '13px',
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              <span>💾</span> {servicoEdicao ? 'Salvar Alterações' : 'Cadastrar Procedimento / Combo'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
