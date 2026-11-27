// src/components/Modais/ModalCadastrarCliente.jsx
import React, { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import { 
  formatarCPFouCNPJ, 
  formatarTelefone, 
  limparDocumento, 
  salvarClienteNaBase 
} from '../../services/clientesService';
import '../../components/Visual Geral do Sistema/modal.css';

const CLIENTE_INICIAL = {
  tipoPessoa: 'PJ', // 'PJ' ou 'PF'
  nome: '',
  razaoSocial: '',
  documento: '',
  telefone: '',
  email: '',
  cep: '',
  endereco: '',
  numero: '',
  bairro: '',
  cidade: 'Tangará da Serra',
  uf: 'MT',
  complemento: '',
  representanteNome: '',
  representanteCPF: '',
  representanteRG: '',
  representanteOrgaoRG: 'SSP/MT',
  representanteCargo: 'Sócio Administrador',
  representanteNacionalidade: 'brasileiro(a)',
  representanteEstadoCivil: 'casado(a)',
  representanteProfissao: 'Empresário(a)',
  observacoes: '',
};

export default function ModalCadastrarCliente({
  isOpen,
  onClose,
  onSave,
  clienteParaEditar = null,
}) {
  const [formData, setFormData] = useState(CLIENTE_INICIAL);
  const [buscandoCep, setBuscandoCep] = useState(false);

  useEffect(() => {
    if (isOpen) {
      if (clienteParaEditar) {
        setFormData({
          ...CLIENTE_INICIAL,
          ...clienteParaEditar,
          nome: clienteParaEditar.nome || clienteParaEditar.razaoSocial || '',
          razaoSocial: clienteParaEditar.razaoSocial || clienteParaEditar.nome || '',
          documento: formatarCPFouCNPJ(clienteParaEditar.documento || clienteParaEditar.cpf || clienteParaEditar.cnpj || ''),
          telefone: formatarTelefone(clienteParaEditar.telefone || ''),
        });
      } else {
        setFormData(CLIENTE_INICIAL);
      }
    }
  }, [isOpen, clienteParaEditar]);

  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === 'Escape' && isOpen) onClose?.();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleChange = (campo, valor) => {
    setFormData((prev) => ({ ...prev, [campo]: valor }));
  };

  const handleDocumentoChange = (e) => {
    const formatado = formatarCPFouCNPJ(e.target.value);
    const digitos = formatado.replace(/\D/g, '');
    const novoTipo = digitos.length > 11 ? 'PJ' : 'PF';

    setFormData((prev) => ({
      ...prev,
      documento: formatado,
      tipoPessoa: novoTipo,
      representanteCargo: novoTipo === 'PJ' ? (prev.representanteCargo || 'Sócio Administrador') : '',
    }));
  };

  const handleCepBlur = async () => {
    const cepLimpo = formData.cep.replace(/\D/g, '');
    if (cepLimpo.length !== 8) return;

    try {
      setBuscandoCep(true);
      const res = await fetch(`https://viacep.com.br/ws/${cepLimpo}/json/`);
      const data = await res.json();
      if (!data.erro) {
        setFormData((prev) => ({
          ...prev,
          endereco: data.logradouro || prev.endereco,
          bairro: data.bairro || prev.bairro,
          cidade: data.localidade || prev.cidade,
          uf: data.uf || prev.uf,
        }));
        toast.info(`Endereço localizado: ${data.logradouro}, ${data.bairro}`);
      }
    } catch {
      // Falha silenciosa de CEP
    } finally {
      setBuscandoCep(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    const nomeFinal = String(formData.nome || formData.razaoSocial || '').trim();
    if (!nomeFinal) {
      toast.warn('Por favor, informe o Nome ou Razão Social do cliente.');
      return;
    }

    const docLimpo = limparDocumento(formData.documento);
    if (!docLimpo) {
      toast.warn('Por favor, informe o CPF ou CNPJ do cliente.');
      return;
    }

    const clienteFormatado = {
      ...formData,
      nome: nomeFinal,
      razaoSocial: nomeFinal,
    };

    const salvo = salvarClienteNaBase(clienteFormatado);
    if (salvo) {
      toast.success(`🎉 Cliente "${nomeFinal}" cadastrado com sucesso!`);
      onSave?.(salvo);
      onClose?.();
    } else {
      toast.error('Não foi possível salvar o cliente.');
    }
  };

  const isPJ = formData.tipoPessoa === 'PJ';

  return (
    <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true" style={{ zIndex: 9999 }}>
      <div 
        className="modal-content" 
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: '750px',
          maxHeight: '92vh',
          display: 'flex',
          flexDirection: 'column',
          padding: '0',
          overflow: 'hidden',
          borderRadius: '16px',
          background: '#0d131f',
          border: '1px solid #1e293b',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.7)',
        }}
      >
        {/* Cabeçalho */}
        <div style={{
          padding: '18px 24px',
          background: 'linear-gradient(135deg, #131d2e 0%, #0f172a 100%)',
          borderBottom: '1px solid #1e293b',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{
              width: '40px',
              height: '40px',
              borderRadius: '10px',
              background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
              color: '#fff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '20px',
            }}>
              👤
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 700, color: '#f8fafc' }}>
                {clienteParaEditar ? 'Editar Cliente' : 'Cadastrar Novo Cliente'}
              </h2>
              <p style={{ margin: '2px 0 0', fontSize: '12px', color: '#94a3b8' }}>
                Preencha os dados cadastrais para Gestão de Contratos, Internet e Ordens de Serviço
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
              padding: '4px',
              borderRadius: '6px',
            }}
            title="Fechar (Esc)"
          >
            ✕
          </button>
        </div>

        {/* Formulário com Scroll */}
        <form onSubmit={handleSubmit} style={{ overflowY: 'auto', padding: '22px 24px', flex: 1 }}>
          {/* Seletor Tipo de Pessoa */}
          <div style={{ marginBottom: '18px' }}>
            <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#cbd5e1', marginBottom: '8px' }}>
              Tipo de Pessoa:
            </label>
            <div style={{ display: 'flex', gap: '12px' }}>
              <button
                type="button"
                onClick={() => {
                  setFormData((prev) => ({
                    ...prev,
                    tipoPessoa: 'PJ',
                    representanteCargo: prev.representanteCargo || 'Sócio Administrador',
                  }));
                }}
                style={{
                  flex: 1,
                  padding: '10px 14px',
                  borderRadius: '10px',
                  border: isPJ ? '2px solid #00d2ff' : '1px solid #334155',
                  background: isPJ ? 'rgba(0, 210, 255, 0.15)' : '#161f2e',
                  color: isPJ ? '#38bdf8' : '#94a3b8',
                  fontWeight: isPJ ? 700 : 500,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  transition: 'all 0.2s',
                }}
              >
                🏢 Pessoa Jurídica (PJ)
              </button>
              <button
                type="button"
                onClick={() => {
                  setFormData((prev) => ({
                    ...prev,
                    tipoPessoa: 'PF',
                    representanteCargo: '',
                  }));
                }}
                style={{
                  flex: 1,
                  padding: '10px 14px',
                  borderRadius: '10px',
                  border: !isPJ ? '2px solid #10b981' : '1px solid #334155',
                  background: !isPJ ? 'rgba(16, 185, 129, 0.15)' : '#161f2e',
                  color: !isPJ ? '#34d399' : '#94a3b8',
                  fontWeight: !isPJ ? 700 : 500,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  transition: 'all 0.2s',
                }}
              >
                👤 Pessoa Física (PF)
              </button>
            </div>
          </div>

          {/* Dados Principais */}
          <div style={{
            background: '#131b28',
            borderRadius: '12px',
            padding: '16px',
            border: '1px solid #1e293b',
            marginBottom: '18px',
          }}>
            <h3 style={{ margin: '0 0 14px', fontSize: '13.5px', color: '#38bdf8', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}>
              📋 1. Identificação do Cliente
            </h3>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '14px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', color: '#94a3b8', marginBottom: '4px' }}>
                  {isPJ ? 'Razão Social / Nome Fantasia *' : 'Nome Completo *'}
                </label>
                <input
                  type="text"
                  required
                  placeholder={isPJ ? 'Ex: Mercado Bom Preço Ltda' : 'Ex: João da Silva Santos'}
                  value={formData.nome}
                  onChange={(e) => handleChange('nome', e.target.value)}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: '8px',
                    border: '1px solid #334155',
                    background: '#0d131f',
                    color: '#f8fafc',
                    fontSize: '13.5px',
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', color: '#94a3b8', marginBottom: '4px' }}>
                  {isPJ ? 'CNPJ *' : 'CPF *'}
                </label>
                <input
                  type="text"
                  required
                  placeholder={isPJ ? '00.000.000/0000-00' : '000.000.000-00'}
                  value={formData.documento}
                  onChange={handleDocumentoChange}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: '8px',
                    border: '1px solid #334155',
                    background: '#0d131f',
                    color: '#f8fafc',
                    fontSize: '13.5px',
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', color: '#94a3b8', marginBottom: '4px' }}>
                  Telefone / WhatsApp:
                </label>
                <input
                  type="text"
                  placeholder="(65) 99999-9999"
                  value={formData.telefone}
                  onChange={(e) => handleChange('telefone', formatarTelefone(e.target.value))}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: '8px',
                    border: '1px solid #334155',
                    background: '#0d131f',
                    color: '#f8fafc',
                    fontSize: '13.5px',
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', color: '#94a3b8', marginBottom: '4px' }}>
                  E-mail:
                </label>
                <input
                  type="email"
                  placeholder="cliente@email.com"
                  value={formData.email}
                  onChange={(e) => handleChange('email', e.target.value)}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: '8px',
                    border: '1px solid #334155',
                    background: '#0d131f',
                    color: '#f8fafc',
                    fontSize: '13.5px',
                  }}
                />
              </div>
            </div>
          </div>

          {/* Endereço */}
          <div style={{
            background: '#131b28',
            borderRadius: '12px',
            padding: '16px',
            border: '1px solid #1e293b',
            marginBottom: '18px',
          }}>
            <h3 style={{ margin: '0 0 14px', fontSize: '13.5px', color: '#10b981', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}>
              📍 2. Endereço e Localização
            </h3>

            <div style={{ display: 'grid', gridTemplateColumns: '140px 1fr 100px', gap: '12px', marginBottom: '12px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', color: '#94a3b8', marginBottom: '4px' }}>
                  CEP: {buscandoCep && <span style={{ color: '#00d2ff', fontSize: '11px' }}>🔍 buscando...</span>}
                </label>
                <input
                  type="text"
                  placeholder="78300-000"
                  value={formData.cep}
                  onChange={(e) => handleChange('cep', e.target.value)}
                  onBlur={handleCepBlur}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: '8px',
                    border: '1px solid #334155',
                    background: '#0d131f',
                    color: '#f8fafc',
                    fontSize: '13.5px',
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', color: '#94a3b8', marginBottom: '4px' }}>
                  Logradouro / Rua / Avenida:
                </label>
                <input
                  type="text"
                  placeholder="Ex: Rua Benedito Pereira de Oliveira"
                  value={formData.endereco}
                  onChange={(e) => handleChange('endereco', e.target.value)}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: '8px',
                    border: '1px solid #334155',
                    background: '#0d131f',
                    color: '#f8fafc',
                    fontSize: '13.5px',
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', color: '#94a3b8', marginBottom: '4px' }}>
                  Número:
                </label>
                <input
                  type="text"
                  placeholder="Ex: 3879-W"
                  value={formData.numero}
                  onChange={(e) => handleChange('numero', e.target.value)}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: '8px',
                    border: '1px solid #334155',
                    background: '#0d131f',
                    color: '#f8fafc',
                    fontSize: '13.5px',
                  }}
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', color: '#94a3b8', marginBottom: '4px' }}>
                  Bairro:
                </label>
                <input
                  type="text"
                  placeholder="Ex: Jd. Monte Líbano"
                  value={formData.bairro}
                  onChange={(e) => handleChange('bairro', e.target.value)}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: '8px',
                    border: '1px solid #334155',
                    background: '#0d131f',
                    color: '#f8fafc',
                    fontSize: '13.5px',
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', color: '#94a3b8', marginBottom: '4px' }}>
                  Cidade:
                </label>
                <input
                  type="text"
                  value={formData.cidade}
                  onChange={(e) => handleChange('cidade', e.target.value)}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: '8px',
                    border: '1px solid #334155',
                    background: '#0d131f',
                    color: '#f8fafc',
                    fontSize: '13.5px',
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', color: '#94a3b8', marginBottom: '4px' }}>
                  UF:
                </label>
                <input
                  type="text"
                  value={formData.uf}
                  maxLength={2}
                  onChange={(e) => handleChange('uf', e.target.value.toUpperCase())}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: '8px',
                    border: '1px solid #334155',
                    background: '#0d131f',
                    color: '#f8fafc',
                    fontSize: '13.5px',
                    textTransform: 'uppercase',
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', color: '#94a3b8', marginBottom: '4px' }}>
                  Complemento / Ref:
                </label>
                <input
                  type="text"
                  placeholder="Ex: Sala 02, Próximo ao mercado"
                  value={formData.complemento}
                  onChange={(e) => handleChange('complemento', e.target.value)}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: '8px',
                    border: '1px solid #334155',
                    background: '#0d131f',
                    color: '#f8fafc',
                    fontSize: '13.5px',
                  }}
                />
              </div>
            </div>
          </div>

          {/* Representante Legal (Essencial para Pessoa Jurídica em Contratos) */}
          {isPJ && (
            <div style={{
              background: '#131b28',
              borderRadius: '12px',
              padding: '16px',
              border: '1px solid #1e293b',
              marginBottom: '18px',
            }}>
              <h3 style={{ margin: '0 0 14px', fontSize: '13.5px', color: '#f59e0b', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}>
                👔 3. Representante Legal (Contratante PJ)
              </h3>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', color: '#94a3b8', marginBottom: '4px' }}>
                    Nome do Representante:
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: Carlos Eduardo da Silva"
                    value={formData.representanteNome}
                    onChange={(e) => handleChange('representanteNome', e.target.value)}
                    style={{
                      width: '100%',
                      padding: '9px 12px',
                      borderRadius: '8px',
                      border: '1px solid #334155',
                      background: '#0d131f',
                      color: '#f8fafc',
                      fontSize: '13px',
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '12px', color: '#94a3b8', marginBottom: '4px' }}>
                    CPF do Representante:
                  </label>
                  <input
                    type="text"
                    placeholder="000.000.000-00"
                    value={formData.representanteCPF}
                    onChange={(e) => handleChange('representanteCPF', formatarCPFouCNPJ(e.target.value))}
                    style={{
                      width: '100%',
                      padding: '9px 12px',
                      borderRadius: '8px',
                      border: '1px solid #334155',
                      background: '#0d131f',
                      color: '#f8fafc',
                      fontSize: '13px',
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '12px', color: '#94a3b8', marginBottom: '4px' }}>
                    Cargo / Função:
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: Sócio Administrador"
                    value={formData.representanteCargo}
                    onChange={(e) => handleChange('representanteCargo', e.target.value)}
                    style={{
                      width: '100%',
                      padding: '9px 12px',
                      borderRadius: '8px',
                      border: '1px solid #334155',
                      background: '#0d131f',
                      color: '#f8fafc',
                      fontSize: '13px',
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '12px', color: '#94a3b8', marginBottom: '4px' }}>
                    RG e Órgão Emissor:
                  </label>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <input
                      type="text"
                      placeholder="Nº do RG"
                      value={formData.representanteRG}
                      onChange={(e) => handleChange('representanteRG', e.target.value)}
                      style={{
                        flex: 1,
                        padding: '9px 10px',
                        borderRadius: '8px',
                        border: '1px solid #334155',
                        background: '#0d131f',
                        color: '#f8fafc',
                        fontSize: '13px',
                      }}
                    />
                    <input
                      type="text"
                      placeholder="SSP/MT"
                      value={formData.representanteOrgaoRG}
                      onChange={(e) => handleChange('representanteOrgaoRG', e.target.value)}
                      style={{
                        width: '80px',
                        padding: '9px 10px',
                        borderRadius: '8px',
                        border: '1px solid #334155',
                        background: '#0d131f',
                        color: '#f8fafc',
                        fontSize: '13px',
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Observações */}
          <div>
            <label style={{ display: 'block', fontSize: '12px', color: '#94a3b8', marginBottom: '4px' }}>
              Observações / Notas Internas:
            </label>
            <textarea
              rows={2}
              placeholder="Informações adicionais sobre o cliente, contratos ou serviços..."
              value={formData.observacoes}
              onChange={(e) => handleChange('observacoes', e.target.value)}
              style={{
                width: '100%',
                padding: '9px 12px',
                borderRadius: '8px',
                border: '1px solid #334155',
                background: '#0d131f',
                color: '#f8fafc',
                fontSize: '13px',
                resize: 'vertical',
              }}
            />
          </div>
        </form>

        {/* Rodapé com Ações */}
        <div style={{
          padding: '16px 24px',
          background: '#0f172a',
          borderTop: '1px solid #1e293b',
          display: 'flex',
          justifyContent: 'flex-end',
          gap: '12px',
        }}>
          <button
            type="button"
            onClick={onClose}
            style={{
              padding: '10px 18px',
              borderRadius: '10px',
              border: '1px solid #334155',
              background: '#1e293b',
              color: '#cbd5e1',
              fontSize: '13px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            style={{
              padding: '10px 22px',
              borderRadius: '10px',
              border: 'none',
              background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
              color: '#ffffff',
              fontSize: '13px',
              fontWeight: 700,
              cursor: 'pointer',
              boxShadow: '0 4px 14px rgba(16, 185, 129, 0.4)',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            💾 Salvar Cliente
          </button>
        </div>
      </div>
    </div>
  );
}
