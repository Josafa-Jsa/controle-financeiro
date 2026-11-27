// src/services/clientesService.js
/**
 * Serviço de Gerenciamento e Busca de Clientes para Ordens de Serviço e Contratos.
 * Fornece formatação inteligente de CPF/CNPJ, telefone e busca histórica.
 */

const STORAGE_KEY = 'jsa_clientes_cadastrados';

/**
 * Remove caracteres não numéricos.
 */
export function limparDocumento(valor = '') {
  return String(valor || '').replace(/\D/g, '');
}

/**
 * Formata automaticamente CPF (000.000.000-00) ou CNPJ (00.000.000/0000-00).
 */
export function formatarCPFouCNPJ(valor = '') {
  const digits = limparDocumento(valor);

  if (digits.length <= 11) {
    // Formato CPF
    return digits
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d{1,2})$/, '$1-$2')
      .slice(0, 14);
  }

  // Formato CNPJ
  return digits
    .replace(/^(\d{2})(\d)/, '$1.$2')
    .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/\.(\d{3})(\d)/, '.$1/$2')
    .replace(/(\d{4})(\d{1,2})$/, '$1-$2')
    .slice(0, 18);
}

/**
 * Formata telefone brasileiro: (XX) XXXXX-XXXX ou (XX) XXXX-XXXX.
 */
export function formatarTelefone(valor = '') {
  const digits = String(valor || '').replace(/\D/g, '');
  if (digits.length <= 10) {
    return digits
      .replace(/^(\d{2})(\d)/, '($1) $2')
      .replace(/(\d{4})(\d{1,4})$/, '$1-$2')
      .slice(0, 14);
  }
  return digits
    .replace(/^(\d{2})(\d)/, '($1) $2')
    .replace(/(\d{5})(\d{1,4})$/, '$1-$2')
    .slice(0, 15);
}

/**
 * Lê os clientes cadastrados do localStorage.
 */
function lerClientesSalvos() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    console.error('[clientesService] Erro ao ler clientes salvos:', e);
    return [];
  }
}

/**
 * Salva a lista de clientes no localStorage.
 */
function persistirClientes(lista) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(lista));
  } catch (e) {
    console.error('[clientesService] Erro ao salvar clientes:', e);
  }
}

/**
 * Salva ou atualiza um cliente no cadastro permanente.
 */
/**
 * Salva ou atualiza um cliente no cadastro permanente.
 */
export function salvarClienteNaBase(cliente) {
  if (!cliente || (!cliente.nome && !cliente.razaoSocial && !cliente.documento)) return null;

  const docLimpo = limparDocumento(cliente.documento || cliente.cpf || cliente.cnpj);
  const nomeTrim = String(cliente.razaoSocial || cliente.nome || '').trim();
  if (!docLimpo && !nomeTrim) return null;

  const lista = lerClientesSalvos();
  const index = lista.findIndex((c) => {
    const cDoc = limparDocumento(c.documento);
    if (docLimpo && cDoc && docLimpo === cDoc) return true;
    if (nomeTrim && c.nome && c.nome.toLowerCase() === nomeTrim.toLowerCase()) return true;
    return false;
  });

  const tipoPessoa = cliente.tipoPessoa || (docLimpo.length > 11 ? 'PJ' : 'PF');

  const clienteFormatado = {
    id: cliente.id || `cli-${Date.now()}`,
    nome: nomeTrim,
    razaoSocial: nomeTrim,
    tipoPessoa,
    documento: formatarCPFouCNPJ(docLimpo),
    cpf: docLimpo.length <= 11 ? formatarCPFouCNPJ(docLimpo) : '',
    cnpj: docLimpo.length > 11 ? formatarCPFouCNPJ(docLimpo) : '',
    rg: String(cliente.rg || cliente.representanteRG || '').trim(),
    orgaoRG: String(cliente.orgaoRG || cliente.representanteOrgaoRG || 'SSP/MT').trim(),
    telefone: formatarTelefone(cliente.telefone || ''),
    email: String(cliente.email || '').trim().toLowerCase(),
    cep: String(cliente.cep || '').trim(),
    endereco: String(cliente.endereco || '').trim(),
    numero: String(cliente.numero || '').trim(),
    bairro: String(cliente.bairro || '').trim(),
    cidade: String(cliente.cidade || 'Tangará da Serra').trim(),
    uf: String(cliente.uf || 'MT').trim(),
    complemento: String(cliente.complemento || '').trim(),
    representanteNome: String(cliente.representanteNome || '').trim(),
    representanteCPF: formatarCPFouCNPJ(cliente.representanteCPF || ''),
    representanteRG: String(cliente.representanteRG || cliente.rg || '').trim(),
    representanteOrgaoRG: String(cliente.representanteOrgaoRG || cliente.orgaoRG || 'SSP/MT').trim(),
    representanteCargo: String(cliente.representanteCargo || (tipoPessoa === 'PJ' ? 'Representante Legal' : '')).trim(),
    representanteNacionalidade: String(cliente.representanteNacionalidade || 'brasileiro(a)').trim(),
    representanteEstadoCivil: String(cliente.representanteEstadoCivil || 'casado(a)').trim(),
    representanteProfissao: String(cliente.representanteProfissao || 'Empresário(a)').trim(),
    observacoes: String(cliente.observacoes || '').trim(),
    origem: 'Cadastro de Clientes',
    atualizadoEm: new Date().toISOString(),
  };

  if (index >= 0) {
    lista[index] = { ...lista[index], ...clienteFormatado };
  } else {
    clienteFormatado.criadoEm = new Date().toISOString();
    lista.unshift(clienteFormatado);
  }

  persistirClientes(lista);

  try {
    window.dispatchEvent(new CustomEvent('clientes_atualizados', { detail: clienteFormatado }));
    localStorage.setItem('jsa_clientes_atualizados_evento', Date.now().toString());
  } catch {}

  return clienteFormatado;
}

/**
 * Agrega todos os clientes únicos a partir de:
 * 1. Clientes salvos no cadastro do sistema (localStorage 'jsa_clientes_cadastrados')
 * 2. Gestão de Contratos (localStorage 'contratos' e 'dadosContratante')
 * 3. Contratos de Internet (localStorage 'contratosInternet')
 * 4. Ordens de Serviço (localStorage 'ordens' e 'cliente')
 */
export function obterBaseClientes(ordens = []) {
  const mapa = new Map();

  // 1. Clientes salvos no cadastro oficial do sistema
  const salvos = lerClientesSalvos();
  salvos.forEach((c) => {
    const docLimpo = limparDocumento(c.documento || c.cpf || c.cnpj);
    const chave = docLimpo || c.nome?.toLowerCase().trim();
    if (chave) {
      mapa.set(chave, {
        ...c,
        id: c.id || `cli-${chave}`,
        nome: c.nome || c.razaoSocial || '',
        origem: 'Cadastro de Clientes',
      });
    }
  });

  // 2. Clientes de Contratos de Internet
  try {
    const rawInternet = localStorage.getItem('contratosInternet');
    if (rawInternet) {
      const listaInternet = JSON.parse(rawInternet);
      if (Array.isArray(listaInternet)) {
        listaInternet.forEach((ci) => {
          if (ci && (ci.nome || ci.cpf)) {
            const docLimpo = limparDocumento(ci.cpf || ci.documento || '');
            const chave = docLimpo || ci.nome?.toLowerCase().trim();
            if (chave) {
              const existente = mapa.get(chave) || {};
              const endCompleto = [
                ci.endereco,
                ci.numero ? `nº ${ci.numero}` : '',
                ci.bairro,
                ci.cidade ? `${ci.cidade}/${ci.uf || 'MT'}` : '',
                ci.cep ? `CEP: ${ci.cep}` : '',
              ].filter(Boolean).join(', ');

              mapa.set(chave, {
                ...existente,
                id: existente.id || ci.id || `net-${chave}`,
                nome: ci.nome || existente.nome || '',
                razaoSocial: ci.nome || existente.razaoSocial || '',
                documento: formatarCPFouCNPJ(docLimpo || existente.documento || ''),
                tipoPessoa: existente.tipoPessoa || (docLimpo.length > 11 ? 'PJ' : 'PF'),
                telefone: formatarTelefone(ci.telefone || existente.telefone || ''),
                email: ci.email || existente.email || '',
                endereco: endCompleto || ci.endereco || existente.endereco || '',
                cidade: ci.cidade || existente.cidade || 'Tangará da Serra',
                uf: ci.uf || existente.uf || 'MT',
                bairro: ci.bairro || existente.bairro || '',
                numero: ci.numero || existente.numero || '',
                cep: ci.cep || existente.cep || '',
                velocidadeInternet: ci.velocidade || existente.velocidadeInternet || '',
                origem: existente.origem && existente.origem !== 'Contrato Internet'
                  ? `${existente.origem}, Internet`
                  : 'Contrato Internet',
              });
            }
          }
        });
      }
    }
  } catch {}

  // 3. Clientes da Gestão de Contratos
  try {
    const rawContratos = localStorage.getItem('contratos');
    if (rawContratos) {
      const contratos = JSON.parse(rawContratos);
      if (Array.isArray(contratos)) {
        contratos.forEach((ct) => {
          const dadosCli = ct.dadosContratante || {};
          const nomeContratante = dadosCli.razaoSocial || dadosCli.nome || ct.parceiro || '';
          const docContratante = dadosCli.documento || dadosCli.cnpj || dadosCli.cpf || '';
          const docLimpo = limparDocumento(docContratante);
          const chave = docLimpo || nomeContratante.toLowerCase().trim();

          if (chave && nomeContratante) {
            const existente = mapa.get(chave) || {};
            mapa.set(chave, {
              ...existente,
              id: existente.id || ct.id || `ct-${chave}`,
              nome: nomeContratante,
              razaoSocial: nomeContratante,
              documento: formatarCPFouCNPJ(docLimpo || existente.documento || ''),
              tipoPessoa: dadosCli.tipoPessoa || existente.tipoPessoa || (docLimpo.length > 11 ? 'PJ' : 'PF'),
              telefone: formatarTelefone(dadosCli.telefone || existente.telefone || ''),
              email: dadosCli.email || existente.email || '',
              endereco: dadosCli.endereco || existente.endereco || '',
              rg: dadosCli.rg || dadosCli.representanteRG || existente.rg || existente.representanteRG || '',
              orgaoRG: dadosCli.orgaoRG || dadosCli.representanteOrgaoRG || existente.orgaoRG || 'SSP/MT',
              representanteNome: dadosCli.representanteNome || existente.representanteNome || '',
              representanteCPF: formatarCPFouCNPJ(dadosCli.representanteCPF || existente.representanteCPF || ''),
              representanteRG: dadosCli.representanteRG || dadosCli.rg || existente.representanteRG || '',
              representanteOrgaoRG: dadosCli.representanteOrgaoRG || dadosCli.orgaoRG || existente.representanteOrgaoRG || 'SSP/MT',
              representanteCargo: dadosCli.representanteCargo || existente.representanteCargo || '',
              representanteNacionalidade: dadosCli.representanteNacionalidade || existente.representanteNacionalidade || 'brasileiro(a)',
              representanteEstadoCivil: dadosCli.representanteEstadoCivil || existente.representanteEstadoCivil || 'casado(a)',
              representanteProfissao: dadosCli.representanteProfissao || existente.representanteProfissao || 'Empresário(a)',
              ultimoContrato: ct.objetoServico || ct.descricao,
              origem: existente.origem && existente.origem !== 'Gestão de Contratos'
                ? `${existente.origem}, Contratos`
                : 'Gestão de Contratos',
            });
          }
        });
      }
    }
  } catch {}

  // 4. Clientes de Ordens de Serviço (O.S)
  let listaOrdens = Array.isArray(ordens) && ordens.length > 0 ? ordens : [];
  if (listaOrdens.length === 0) {
    try {
      const raw = localStorage.getItem('ordens');
      if (raw) listaOrdens = JSON.parse(raw);
    } catch {}
  }

  if (Array.isArray(listaOrdens)) {
    listaOrdens.forEach((os) => {
      const cli = typeof os.cliente === 'string' ? JSON.parse(os.cliente || '{}') : os.cliente;
      if (cli && (cli.nome || cli.documento)) {
        const docLimpo = limparDocumento(cli.documento);
        const chave = docLimpo || cli.nome?.toLowerCase().trim();
        if (chave) {
          const existente = mapa.get(chave) || {};
          mapa.set(chave, {
            ...existente,
            id: existente.id || os.id || `os-${chave}`,
            nome: cli.nome || existente.nome || '',
            razaoSocial: cli.nome || existente.razaoSocial || '',
            documento: formatarCPFouCNPJ(docLimpo || existente.documento || ''),
            tipoPessoa: existente.tipoPessoa || (docLimpo.length > 11 ? 'PJ' : 'PF'),
            telefone: formatarTelefone(cli.telefone || existente.telefone || ''),
            endereco: cli.endereco || existente.endereco || '',
            email: cli.email || existente.email || '',
            ultimaOS: os.numeroOS || os.numero_os,
            ultimoEquipamento: os.equipamento,
            origem: existente.origem && existente.origem !== 'Ordem de Serviço (O.S)'
              ? `${existente.origem}, O.S`
              : 'Ordem de Serviço (O.S)',
          });
        }
      }
    });
  }

  // Retorna clientes ordenados alfabeticamente por nome
  return Array.from(mapa.values()).sort((a, b) =>
    (a.nome || '').localeCompare(b.nome || '', 'pt-BR', { sensitivity: 'base' })
  );
}

/**
 * Busca dados do cliente pelo CPF/CNPJ (exato ou por dígitos).
 */
export function buscarClientePorDocumento(documento, ordens = []) {
  const docLimpo = limparDocumento(documento);
  if (!docLimpo || docLimpo.length < 3) return null;

  const base = obterBaseClientes(ordens);

  // Busca primeiro por match completo
  const matchExato = base.find((c) => {
    const cDoc = limparDocumento(c.documento);
    return cDoc && cDoc === docLimpo;
  });

  if (matchExato) return matchExato;

  // Se tiver 11 dígitos (CPF) ou 14 dígitos (CNPJ), busca também se começa com os dígitos
  if (docLimpo.length >= 11) {
    const matchParcial = base.find((c) => {
      const cDoc = limparDocumento(c.documento);
      return cDoc && (cDoc.startsWith(docLimpo) || docLimpo.startsWith(cDoc));
    });
    if (matchParcial) return matchParcial;
  }

  return null;
}

/**
 * Realiza uma busca multicritério por Nome, CPF, Telefone ou Número da OS.
 * Retorna tanto a lista de clientes encontrados quanto as Ordens de Serviço associadas.
 */
export function buscarClientesEOrdens(
  { termo = '', nome = '', cpf = '', telefone = '', numeroOS = '' } = {},
  ordens = []
) {
  let listaOrdens = Array.isArray(ordens) && ordens.length > 0 ? ordens : [];
  if (listaOrdens.length === 0) {
    try {
      const raw = localStorage.getItem('ordens');
      if (raw) listaOrdens = JSON.parse(raw);
    } catch {}
  }

  const termoGeral = String(termo || '').trim().toLowerCase();
  const termoNome = String(nome || '').trim().toLowerCase();
  const termoCPF = limparDocumento(cpf);
  const termoTel = limparDocumento(telefone);
  const termoNumOS = String(numeroOS || '').trim().toLowerCase();

  // Filtrar Ordens de Serviço
  const ordensEncontradas = (Array.isArray(listaOrdens) ? listaOrdens : []).filter((os) => {
    const cli = typeof os.cliente === 'string' ? JSON.parse(os.cliente || '{}') : (os.cliente || {});
    const numOS = String(os.numeroOS || os.numero_os || '').toLowerCase();
    const cliNome = String(cli.nome || '').toLowerCase();
    const cliDoc = limparDocumento(cli.documento);
    const cliTel = limparDocumento(cli.telefone);
    const equip = typeof os.equipamento === 'string' ? os.equipamento : `${os.equipamento?.marca || ''} ${os.equipamento?.modelo || ''}`.toLowerCase();

    // Filtro por campo específico
    if (termoNumOS && !numOS.includes(termoNumOS)) return false;
    if (termoNome && !cliNome.includes(termoNome)) return false;
    if (termoCPF && (!cliDoc || !cliDoc.includes(termoCPF))) return false;
    if (termoTel && (!cliTel || !cliTel.includes(termoTel))) return false;

    // Filtro Geral se informado
    if (termoGeral) {
      const matchGeral =
        numOS.includes(termoGeral) ||
        cliNome.includes(termoGeral) ||
        cliDoc.includes(termoGeral) ||
        cliTel.includes(termoGeral) ||
        equip.includes(termoGeral);
      if (!matchGeral) return false;
    }

    return true;
  });

  // Filtrar Clientes Únicos da Base
  const baseClientes = obterBaseClientes(listaOrdens);
  const clientesEncontrados = baseClientes.filter((c) => {
    const cliNome = String(c.nome || '').toLowerCase();
    const cliDoc = limparDocumento(c.documento);
    const cliTel = limparDocumento(c.telefone);

    if (termoNome && !cliNome.includes(termoNome)) return false;
    if (termoCPF && (!cliDoc || !cliDoc.includes(termoCPF))) return false;
    if (termoTel && (!cliTel || !cliTel.includes(termoTel))) return false;

    if (termoGeral) {
      const matchGeral =
        cliNome.includes(termoGeral) ||
        cliDoc.includes(termoGeral) ||
        cliTel.includes(termoGeral) ||
        String(c.endereco || '').toLowerCase().includes(termoGeral) ||
        String(c.email || '').toLowerCase().includes(termoGeral);
      if (!matchGeral) return false;
    }

    return true;
  });

  return {
    ordens: ordensEncontradas,
    clientes: clientesEncontrados,
  };
}
