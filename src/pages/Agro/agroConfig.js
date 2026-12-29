// src/pages/Agro/agroConfig.js
// Configuração completa dos 8 macro-módulos e 29 sub-tópicos do JSA-AGRO

const num = (v) => {
  const n = parseFloat(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
};

export const fmtBRL = (v) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(num(v));

export const fmtNum = (v, dec = 2) =>
  new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: dec,
    maximumFractionDigits: dec,
  }).format(num(v));

export const AGRO_MODULES = [
  /* =========================================================================
     1. CADASTROS BASE E GEORREFERENCIAMENTO (5 tópicos)
  ========================================================================= */
  {
    id: 'cadastros_geo',
    titulo: 'Cadastros Base e Georreferenciamento',
    subtitulo: 'Fazendas, talhões georreferenciados, safras, frota, insumos e parceiros',
    icone: '🗺️',
    cor: '#10b981',
    topicos: [
      {
        id: 'propriedades_talhoes',
        titulo: 'Propriedades e Talhões',
        descricao: 'Cadastro de fazendas, áreas em hectares, CAR, matrícula e coordenadas GPS/KML.',
        icone: '📍',
        campos: [
          { name: 'fazenda', label: 'Nome da Propriedade / Fazenda', type: 'text', required: true, placeholder: 'Ex: Fazenda Santa Helena' },
          { name: 'talhao', label: 'Talhão / Gleba', type: 'text', required: true, placeholder: 'Ex: Talhão 01 - Pivô Norte' },
          { name: 'areaHa', label: 'Área Produtiva (ha)', type: 'number', step: '0.01', required: true, placeholder: 'Ex: 145.5' },
          { name: 'municipioUf', label: 'Município / UF', type: 'text', placeholder: 'Ex: Tangará da Serra - MT' },
          { name: 'car', label: 'Código CAR / Matrícula', type: 'text', placeholder: 'MT-5107958-...' },
          { name: 'coordenadas', label: 'Coordenadas GPS (Lat, Lng)', type: 'text', placeholder: '-14.6229, -57.4933' },
          { name: 'tipoSolo', label: 'Tipo de Solo', type: 'select', options: ['Latossolo Vermelho', 'Argiloso', 'Arenoso', 'Misto / Franco', 'Várzea'] },
          { name: 'status', label: 'Status do Talhão', type: 'select', options: ['Ativo', 'Em Preparo', 'Plantado', 'Em Colheita', 'Pousio'] },
          { name: 'observacoes', label: 'Observações / Georreferenciamento', type: 'textarea', placeholder: 'Detalhes de acesso, relevo, pivô ou arquivo KML...' },
        ],
        tituloCampo: 'talhao',
        subtituloCampos: ['fazenda', 'municipioUf'],
        metrica: (itens) => {
          const totalHa = itens.reduce((acc, i) => acc + num(i.areaHa), 0);
          return `${fmtNum(totalHa, 1)} ha`;
        },
      },
      {
        id: 'safras_culturas',
        titulo: 'Safras e Culturas',
        descricao: 'Calendário agrícola, safra/safrinha, cultivares, ciclo e produtividade alvo.',
        icone: '🌱',
        campos: [
          { name: 'safra', label: 'Safra / Ano Agrícola', type: 'text', required: true, placeholder: 'Ex: Safra 2026/2027' },
          { name: 'cultura', label: 'Cultura', type: 'select', required: true, options: ['Soja', 'Milho 2ª Safra (Safrinha)', 'Algodão', 'Sorgo', 'Feijão', 'Arroz', 'Trigo', 'Cana-de-Açúcar', 'Pastagem / Integração'] },
          { name: 'cultivar', label: 'Cultivar / Híbrido', type: 'text', placeholder: 'Ex: M 8349 IPRO / B2782PWU' },
          { name: 'areaPlanejadaHa', label: 'Área Planejada (ha)', type: 'number', step: '0.01', placeholder: 'Ex: 520' },
          { name: 'cicloDias', label: 'Ciclo Estimado (dias)', type: 'number', placeholder: 'Ex: 115' },
          { name: 'metaScHa', label: 'Meta de Produtividade (sc/ha)', type: 'number', step: '0.1', placeholder: 'Ex: 68' },
          { name: 'dataInicio', label: 'Início Janela Plantio', type: 'date' },
          { name: 'dataColheitaPrev', label: 'Previsão de Colheita', type: 'date' },
          { name: 'status', label: 'Situação da Safra', type: 'select', options: ['Planejada', 'Em Andamento', 'Em Colheita', 'Encerrada'] },
        ],
        compute: (f) => {
          const prodTotal = num(f.areaPlanejadaHa) * num(f.metaScHa);
          return prodTotal > 0 ? [{ label: 'Produção Estimada', valor: `${fmtNum(prodTotal, 0)} sc` }] : [];
        },
        tituloCampo: 'safra',
        subtituloCampos: ['cultura', 'cultivar'],
        metrica: (itens) => `${itens.length} safra(s)`,
      },
      {
        id: 'frota_implementos',
        titulo: 'Frota e Implementos',
        descricao: 'Tratores, colheitadeiras, pulverizadores, caminhões e implementos agrícolas.',
        icone: '🚜',
        campos: [
          { name: 'nome', label: 'Identificação / Frota', type: 'text', required: true, placeholder: 'Ex: Trator John Deere 8R 370' },
          { name: 'categoria', label: 'Categoria', type: 'select', required: true, options: ['Trator', 'Colheitadeira', 'Pulverizador Autopropelido', 'Plantadeira / Semeadora', 'Caminhão Graneleiro', 'Bazuca / Transbordo', 'Distribuidor / Calcariadeira', 'Pá Carregadeira / Apoio'] },
          { name: 'placaChassi', label: 'Placa / Patrimônio / Série', type: 'text', placeholder: 'Ex: FROTA-014' },
          { name: 'ano', label: 'Ano / Modelo', type: 'number', placeholder: 'Ex: 2024' },
          { name: 'horimetroKm', label: 'Horímetro / Km Atual', type: 'number', step: '0.1', placeholder: 'Ex: 1850' },
          { name: 'potenciaCv', label: 'Potência (CV) / Capacidade', type: 'text', placeholder: 'Ex: 370 CV / 36 linhas' },
          { name: 'status', label: 'Disponibilidade', type: 'select', options: ['Operacional', 'Em Campo', 'Em Manutenção', 'Parado / Reserva'] },
          { name: 'observacoes', label: 'Observações', type: 'textarea' },
        ],
        tituloCampo: 'nome',
        subtituloCampos: ['categoria', 'placaChassi'],
        metrica: (itens) => {
          const op = itens.filter((i) => i.status === 'Operacional' || i.status === 'Em Campo').length;
          return `${op}/${itens.length} ativos`;
        },
      },
      {
        id: 'insumos_produtos',
        titulo: 'Insumos e Produtos',
        descricao: 'Sementes, fertilizantes, defensivos, corretivos, adjuvantes e combustíveis.',
        icone: '🧪',
        campos: [
          { name: 'nome', label: 'Nome Comercial do Insumo', type: 'text', required: true, placeholder: 'Ex: Glifosato Roundup WG / MAP 11-52-00' },
          { name: 'classe', label: 'Classe / Grupo', type: 'select', required: true, options: ['Semente', 'Fertilizante / Adubo', 'Herbicida', 'Fungicida', 'Inseticida', 'Corretivo (Calcário/Gesso)', 'Adjuvante / Foliar', 'Biológico / Inoculante', 'Combustível / Lubrificante'] },
          { name: 'principioAtivo', label: 'Princípio Ativo / Formulação', type: 'text', placeholder: 'Ex: Azoxistrobina + Ciproconazol' },
          { name: 'unidade', label: 'Unidade', type: 'select', options: ['L', 'kg', 't', 'sc', 'dose', 'un'] },
          { name: 'dosePadrao', label: 'Dose Padrão por ha', type: 'number', step: '0.01', placeholder: 'Ex: 0.40' },
          { name: 'estoqueAtual', label: 'Estoque Atual', type: 'number', step: '0.01', placeholder: 'Ex: 500' },
          { name: 'custoUnitario', label: 'Custo Unitário (R$)', type: 'number', step: '0.01', placeholder: 'Ex: 145.00' },
          { name: 'fabricante', label: 'Fabricante / Fornecedor', type: 'text', placeholder: 'Ex: Syngenta / Bayer / Yara' },
        ],
        compute: (f) => {
          const val = num(f.estoqueAtual) * num(f.custoUnitario);
          return val > 0 ? [{ label: 'Valor em Estoque', valor: fmtBRL(val) }] : [];
        },
        tituloCampo: 'nome',
        subtituloCampos: ['classe', 'principioAtivo'],
        metrica: (itens) => {
          const total = itens.reduce((acc, i) => acc + num(i.estoqueAtual) * num(i.custoUnitario), 0);
          return total > 0 ? fmtBRL(total) : `${itens.length} itens`;
        },
      },
      {
        id: 'pessoas_parceiros',
        titulo: 'Pessoas e Parceiros',
        descricao: 'Operadores, agrônomos, motoristas, tradings, fornecedores e arrendadores.',
        icone: '🤝',
        campos: [
          { name: 'nome', label: 'Nome / Razão Social', type: 'text', required: true, placeholder: 'Ex: Eng. Agr. Carlos Eduardo / Cargill' },
          { name: 'tipo', label: 'Tipo de Vínculo', type: 'select', required: true, options: ['Operador de Máquinas', 'Engenheiro Agrônomo', 'Motorista / Freteiro', 'Fornecedor de Insumos', 'Trading / Comprador', 'Armazém Terceiro', 'Arrendador / Parceiro', 'Consultor Técnico'] },
          { name: 'documento', label: 'CPF / CNPJ / CREA', type: 'text', placeholder: '00.000.000/0001-00' },
          { name: 'telefone', label: 'WhatsApp / Telefone', type: 'text', placeholder: '(65) 99999-0000' },
          { name: 'cidade', label: 'Cidade / UF', type: 'text', placeholder: 'Ex: Lucas do Rio Verde - MT' },
          { name: 'status', label: 'Status', type: 'select', options: ['Ativo', 'Inativo'] },
          { name: 'observacoes', label: 'Observações', type: 'textarea' },
        ],
        tituloCampo: 'nome',
        subtituloCampos: ['tipo', 'telefone'],
        metrica: (itens) => `${itens.length} cadastro(s)`,
      },
    ],
  },

  /* =========================================================================
     2. ANÁLISE DE SOLO E AGRICULTURA DE PRECISÃO (4 tópicos)
  ========================================================================= */
  {
    id: 'solo_precisao',
    titulo: 'Análise de Solo e Agricultura de Precisão',
    subtitulo: 'Laudos laboratoriais, fertilidade, zonas de manejo, calagem, gessagem e taxa variável',
    icone: '🔬',
    cor: '#06b6d4',
    topicos: [
      {
        id: 'laudos_solo',
        titulo: 'Laudos de Análise de Terra',
        descricao: 'Registro de pH, V%, CTC, P, K, Ca, Mg, teor de argila e matéria orgânica por talhão.',
        icone: '🧫',
        campos: [
          { name: 'numeroLaudo', label: 'Nº do Laudo / Laboratório', type: 'text', required: true, placeholder: 'Ex: LAUDO-2026-089 (SoloLab)' },
          { name: 'talhao', label: 'Propriedade / Talhão', type: 'text', required: true, placeholder: 'Ex: Talhão 01 - 0 a 20 cm' },
          { name: 'profundidade', label: 'Profundidade', type: 'select', options: ['0 - 20 cm', '20 - 40 cm', '0 - 10 cm', '40 - 60 cm'] },
          { name: 'dataColeta', label: 'Data da Coleta', type: 'date' },
          { name: 'ph', label: 'pH (CaCl2)', type: 'number', step: '0.01', placeholder: 'Ex: 5.4' },
          { name: 'vPercent', label: 'Saturação por Bases V% Atual', type: 'number', step: '0.1', placeholder: 'Ex: 48.5' },
          { name: 'ctc', label: 'CTC (cmolc/dm³)', type: 'number', step: '0.01', placeholder: 'Ex: 8.5' },
          { name: 'argila', label: 'Teor de Argila (%)', type: 'number', step: '0.1', placeholder: 'Ex: 42' },
          { name: 'fosforo', label: 'Fósforo P (mg/dm³)', type: 'number', step: '0.1', placeholder: 'Ex: 12.4' },
          { name: 'potassio', label: 'Potássio K (mg/dm³)', type: 'number', step: '0.1', placeholder: 'Ex: 85' },
          { name: 'mo', label: 'Matéria Orgânica (%)', type: 'number', step: '0.1', placeholder: 'Ex: 3.1' },
        ],
        compute: (f) => {
          const out = [];
          if (num(f.vPercent) > 0) {
            out.push({
              label: 'Classificação V%',
              valor: num(f.vPercent) >= 60 ? 'Adequado (≥60%)' : num(f.vPercent) >= 45 ? 'Médio (Corrigir)' : 'Baixo (Crítico)',
            });
          }
          if (num(f.argila) > 0) {
            out.push({ label: 'Sugestão Gesso (Argila×50)', valor: `${fmtNum(num(f.argila) * 50, 0)} kg/ha` });
          }
          return out;
        },
        tituloCampo: 'numeroLaudo',
        subtituloCampos: ['talhao', 'profundidade'],
        metrica: (itens) => `${itens.length} laudo(s)`,
      },
      {
        id: 'mapas_fertilidade',
        titulo: 'Mapas de Fertilidade e Zonas de Manejo',
        descricao: 'Zoneamento de potencial produtivo (Alto, Médio, Baixo) e grade amostral georreferenciada.',
        icone: '🗺️',
        campos: [
          { name: 'nomeMapa', label: 'Nome do Mapa / Zona', type: 'text', required: true, placeholder: 'Ex: Zona A - Alta Fertilidade T01' },
          { name: 'talhao', label: 'Talhão', type: 'text', required: true, placeholder: 'Ex: Talhão 01' },
          { name: 'gridHa', label: 'Grade Amostral (ha/ponto)', type: 'number', step: '0.1', placeholder: 'Ex: 3.0' },
          { name: 'potencial', label: 'Potencial Produtivo', type: 'select', options: ['Alto Potencial', 'Médio Potencial', 'Baixo Potencial / Restrição'] },
          { name: 'areaZonaHa', label: 'Área da Zona (ha)', type: 'number', step: '0.01', placeholder: 'Ex: 64.5' },
          { name: 'ndviMedio', label: 'Índice NDVI Médio', type: 'number', step: '0.01', placeholder: 'Ex: 0.82' },
          { name: 'dataGeracao', label: 'Data do Levantamento', type: 'date' },
          { name: 'observacoes', label: 'Observações Técnicas', type: 'textarea' },
        ],
        tituloCampo: 'nomeMapa',
        subtituloCampos: ['talhao', 'potencial'],
        metrica: (itens) => `${itens.length} zona(s)`,
      },
      {
        id: 'recomendacao_calagem',
        titulo: 'Recomendação e Calagem/Gessagem',
        descricao: 'Cálculo automático de Necessidade de Calagem (NC) por V% e gessagem agrícola.',
        icone: '⚖️',
        campos: [
          { name: 'talhao', label: 'Talhão / Gleba', type: 'text', required: true, placeholder: 'Ex: Talhão 02 - Cerrado' },
          { name: 'areaHa', label: 'Área a Corrigir (ha)', type: 'number', step: '0.01', required: true, placeholder: 'Ex: 120' },
          { name: 'v1', label: 'V% Atual (V1)', type: 'number', step: '0.1', required: true, placeholder: 'Ex: 42' },
          { name: 'v2', label: 'V% Desejado (V2)', type: 'number', step: '0.1', required: true, placeholder: 'Ex: 65' },
          { name: 'ctc', label: 'CTC do Solo (cmolc/dm³)', type: 'number', step: '0.01', required: true, placeholder: 'Ex: 9.2' },
          { name: 'prnt', label: 'PRNT do Calcário (%)', type: 'number', step: '0.1', required: true, placeholder: 'Ex: 85' },
          { name: 'tipoCalcario', label: 'Tipo de Corretivo', type: 'select', options: ['Calcário Dolomítico', 'Calcário Calcítico', 'Calcário Magnesiano', 'Gesso Agrícola'] },
          { name: 'argila', label: 'Teor de Argila (%) p/ Gesso', type: 'number', step: '0.1', placeholder: 'Ex: 40' },
          { name: 'status', label: 'Status da Aplicação', type: 'select', options: ['Recomendado', 'Em Aplicação', 'Concluído'] },
        ],
        compute: (f) => {
          const v1 = num(f.v1);
          const v2 = num(f.v2);
          const ctc = num(f.ctc);
          const prnt = num(f.prnt);
          const area = num(f.areaHa);
          const out = [];
          if (v2 > v1 && ctc > 0 && prnt > 0) {
            const nc = ((v2 - v1) * ctc) / prnt;
            out.push({ label: 'NC Calculada (t/ha)', valor: `${fmtNum(nc, 2)} t/ha` });
            if (area > 0) {
              out.push({ label: 'Volume Total Calcário', valor: `${fmtNum(nc * area, 1)} t` });
            }
          }
          if (num(f.argila) > 0) {
            const gessoTha = (num(f.argila) * 50) / 1000;
            out.push({ label: 'Gessagem Sugerida', valor: `${fmtNum(gessoTha, 2)} t/ha` });
          }
          return out;
        },
        tituloCampo: 'talhao',
        subtituloCampos: ['tipoCalcario', 'status'],
        metrica: (itens) => {
          const totalTon = itens.reduce((acc, i) => {
            const nc = num(i.prnt) > 0 && num(i.v2) > num(i.v1) ? ((num(i.v2) - num(i.v1)) * num(i.ctc)) / num(i.prnt) : 0;
            return acc + nc * num(i.areaHa);
          }, 0);
          return totalTon > 0 ? `${fmtNum(totalTon, 1)} t` : `${itens.length} rec.`;
        },
      },
      {
        id: 'taxa_variavel',
        titulo: 'Taxa Variável',
        descricao: 'Prescrições VRA (mapas de aplicação variável) para fertilizantes, corretivos e sementes.',
        icone: '📡',
        campos: [
          { name: 'prescricao', label: 'Nome da Prescrição VRA', type: 'text', required: true, placeholder: 'Ex: VRA KCl Cobertura T01' },
          { name: 'talhao', label: 'Talhão', type: 'text', required: true, placeholder: 'Ex: Talhão 01' },
          { name: 'insumo', label: 'Insumo / Produto', type: 'text', required: true, placeholder: 'Ex: Cloreto de Potássio (KCl)' },
          { name: 'doseMin', label: 'Dose Mínima (kg ou L/ha)', type: 'number', step: '0.1', placeholder: 'Ex: 80' },
          { name: 'doseMedia', label: 'Dose Média (kg ou L/ha)', type: 'number', step: '0.1', placeholder: 'Ex: 140' },
          { name: 'doseMax', label: 'Dose Máxima (kg ou L/ha)', type: 'number', step: '0.1', placeholder: 'Ex: 210' },
          { name: 'areaHa', label: 'Área Total (ha)', type: 'number', step: '0.01', placeholder: 'Ex: 145' },
          { name: 'monitor', label: 'Monitor / Controlador', type: 'select', options: ['John Deere Gen4 / Operations Center', 'Trimble GFX / Precision-IQ', 'Stara Topper 5500', 'Case AFS Pro 700', 'AGCO Fuse', 'Outro'] },
          { name: 'status', label: 'Status', type: 'select', options: ['Prescrição Gerada', 'Enviado ao Monitor', 'Aplicado'] },
        ],
        compute: (f) => {
          const totalKg = num(f.doseMedia) * num(f.areaHa);
          return totalKg > 0 ? [{ label: 'Volume Estimado Total', valor: `${fmtNum(totalKg / 1000, 2)} t (${fmtNum(totalKg, 0)} kg)` }] : [];
        },
        tituloCampo: 'prescricao',
        subtituloCampos: ['talhao', 'insumo'],
        metrica: (itens) => `${itens.length} mapa(s) VRA`,
      },
    ],
  },

  /* =========================================================================
     3. PLANEJAMENTO DE SAFRA E ORÇAMENTO (3 tópicos)
  ========================================================================= */
  {
    id: 'planejamento_orcamento',
    titulo: 'Planejamento de Safra e Orçamento',
    subtitulo: 'Pacote tecnológico por cultura, previsão de demanda de insumos e orçamento financeiro',
    icone: '📋',
    cor: '#3b82f6',
    topicos: [
      {
        id: 'pacote_tecnologico',
        titulo: 'Pacote Tecnológico',
        descricao: 'Definição de operações, insumos, doses e custo padrão por hectare para cada cultura.',
        icone: '🧬',
        campos: [
          { name: 'nomePacote', label: 'Nome do Pacote Tecnológico', type: 'text', required: true, placeholder: 'Ex: Soja Alto Investimento 26/27' },
          { name: 'cultura', label: 'Cultura', type: 'select', required: true, options: ['Soja', 'Milho Safrinha', 'Algodão', 'Sorgo', 'Feijão', 'Arroz'] },
          { name: 'etapa', label: 'Etapa / Operação', type: 'select', options: ['Dessecação Pré-Plantio', 'Plantio + Adubação Base', 'Cobertura', 'Fungicida 1ª/2ª/3ª', 'Inseticida / Manejo Pragas', 'Dessecação Pré-Colheita', 'Pacote Completo'] },
          { name: 'insumosResumo', label: 'Insumos & Doses/ha', type: 'text', placeholder: 'Ex: Semente 50kg + MAP 180kg + KCl 150kg' },
          { name: 'custoHa', label: 'Custo Estimado por ha (R$/ha)', type: 'number', step: '0.01', required: true, placeholder: 'Ex: 4850.00' },
          { name: 'metaScHa', label: 'Produtividade Alvo (sc/ha)', type: 'number', step: '0.1', placeholder: 'Ex: 68' },
          { name: 'precoScRef', label: 'Preço Ref. Saca (R$/sc)', type: 'number', step: '0.01', placeholder: 'Ex: 118.00' },
        ],
        compute: (f) => {
          const out = [];
          if (num(f.custoHa) > 0 && num(f.precoScRef) > 0) {
            out.push({ label: 'Ponto de Equilíbrio', valor: `${fmtNum(num(f.custoHa) / num(f.precoScRef), 1)} sc/ha` });
          }
          if (num(f.metaScHa) > 0 && num(f.precoScRef) > 0) {
            const margem = num(f.metaScHa) * num(f.precoScRef) - num(f.custoHa);
            out.push({ label: 'Margem Bruta/ha', valor: fmtBRL(margem) });
          }
          return out;
        },
        tituloCampo: 'nomePacote',
        subtituloCampos: ['cultura', 'etapa'],
        metrica: (itens) => `${itens.length} pacote(s)`,
      },
      {
        id: 'previsao_demanda',
        titulo: 'Previsão de Demanda de Insumos',
        descricao: 'Cálculo automático da necessidade total de compra conforme área × dose e saldo em estoque.',
        icone: '📊',
        campos: [
          { name: 'insumo', label: 'Insumo / Produto', type: 'text', required: true, placeholder: 'Ex: MAP 11-52-00' },
          { name: 'safra', label: 'Safra', type: 'text', placeholder: 'Ex: Safra 2026/2027' },
          { name: 'areaHa', label: 'Área Total (ha)', type: 'number', step: '0.01', required: true, placeholder: 'Ex: 600' },
          { name: 'doseHa', label: 'Dose por ha', type: 'number', step: '0.01', required: true, placeholder: 'Ex: 180' },
          { name: 'unidade', label: 'Unidade', type: 'select', options: ['kg', 'L', 'sc', 'dose', 't'] },
          { name: 'estoqueDisponivel', label: 'Saldo em Estoque Atual', type: 'number', step: '0.01', placeholder: 'Ex: 15000' },
          { name: 'precoUnitario', label: 'Preço Unitário Estimado (R$)', type: 'number', step: '0.01', placeholder: 'Ex: 4.20' },
          { name: 'statusCompra', label: 'Status de Compra', type: 'select', options: ['A Cotar', 'Em Negociação', 'Pedido Fechado', 'Entregue'] },
        ],
        compute: (f) => {
          const nec = num(f.areaHa) * num(f.doseHa);
          const comprar = Math.max(0, nec - num(f.estoqueDisponivel));
          const valor = comprar * num(f.precoUnitario);
          const out = [];
          if (nec > 0) out.push({ label: 'Demanda Total', valor: `${fmtNum(nec, 1)} ${f.unidade || ''}` });
          if (nec > 0) out.push({ label: 'Saldo a Comprar', valor: `${fmtNum(comprar, 1)} ${f.unidade || ''}` });
          if (valor > 0) out.push({ label: 'Investimento Estimado', valor: fmtBRL(valor) });
          return out;
        },
        tituloCampo: 'insumo',
        subtituloCampos: ['safra', 'statusCompra'],
        metrica: (itens) => {
          const total = itens.reduce((acc, i) => {
            const comprar = Math.max(0, num(i.areaHa) * num(i.doseHa) - num(i.estoqueDisponivel));
            return acc + comprar * num(i.precoUnitario);
          }, 0);
          return total > 0 ? fmtBRL(total) : `${itens.length} item(ns)`;
        },
      },
      {
        id: 'orcamento_safra',
        titulo: 'Orçamento de Safra',
        descricao: 'Comparativo Orçado vs. Realizado por categoria de custo, safra e talhão.',
        icone: '💰',
        campos: [
          { name: 'safra', label: 'Safra', type: 'text', required: true, placeholder: 'Ex: Safra 2026/2027 - Soja' },
          { name: 'categoria', label: 'Categoria Orçamentária', type: 'select', required: true, options: ['Sementes', 'Fertilizantes e Corretivos', 'Defensivos Agrícolas', 'Combustível e Lubrificantes', 'Manutenção de Máquinas', 'Mão de Obra / Serviços', 'Fretes e Armazenagem', 'Arrendamento / Terra', 'Despesas Administrativas'] },
          { name: 'areaHa', label: 'Área Referência (ha)', type: 'number', step: '0.01', placeholder: 'Ex: 500' },
          { name: 'valorOrcado', label: 'Valor Orçado (R$)', type: 'number', step: '0.01', required: true, placeholder: 'Ex: 450000' },
          { name: 'valorRealizado', label: 'Valor Realizado (R$)', type: 'number', step: '0.01', placeholder: 'Ex: 412000' },
          { name: 'observacoes', label: 'Justificativa / Detalhes', type: 'textarea' },
        ],
        compute: (f) => {
          const orc = num(f.valorOrcado);
          const real = num(f.valorRealizado);
          const saldo = orc - real;
          const pct = orc > 0 ? (real / orc) * 100 : 0;
          const out = [];
          if (orc > 0) {
            out.push({ label: 'Execução (%)', valor: `${fmtNum(pct, 1)}%` });
            out.push({ label: saldo >= 0 ? 'Saldo Disponível' : 'Estouro Orçamentário', valor: fmtBRL(saldo) });
          }
          if (num(f.areaHa) > 0 && orc > 0) {
            out.push({ label: 'Orçado / ha', valor: `${fmtBRL(orc / num(f.areaHa))}/ha` });
          }
          return out;
        },
        tituloCampo: 'categoria',
        subtituloCampos: ['safra'],
        metrica: (itens) => {
          const total = itens.reduce((acc, i) => acc + num(i.valorOrcado), 0);
          return total > 0 ? fmtBRL(total) : `${itens.length} rubrica(s)`;
        },
      },
    ],
  },

  /* =========================================================================
     4. OPERAÇÕES DE CAMPO (PLANTIO E TRATOS CULTURAIS) (4 tópicos)
  ========================================================================= */
  {
    id: 'operacoes_campo',
    titulo: 'Operações de Campo (Plantio e Tratos Culturais)',
    subtitulo: 'Ordens de Serviço agrícola, plantio, manejo/pulverização e monitoramento de lavoura (Scouting)',
    icone: '🌾',
    cor: '#22c55e',
    topicos: [
      {
        id: 'os_agricola',
        titulo: 'Ordens de Serviço (OS)',
        descricao: 'Emissão e controle de OS de campo com talhão, máquina, operador, insumos e status.',
        icone: '📝',
        campos: [
          { name: 'numeroOs', label: 'Nº da OS Agrícola', type: 'text', required: true, placeholder: 'Ex: OS-AGRO-001' },
          { name: 'operacao', label: 'Operação', type: 'select', required: true, options: ['Preparo de Solo / Gradagem', 'Calagem / Gessagem', 'Dessecação', 'Plantio', 'Adubação de Cobertura', 'Pulverização Fungicida', 'Pulverização Inseticida', 'Pulverização Herbicida', 'Colheita'] },
          { name: 'talhao', label: 'Propriedade / Talhão', type: 'text', required: true, placeholder: 'Ex: Talhão 03' },
          { name: 'areaHa', label: 'Área da OS (ha)', type: 'number', step: '0.01', placeholder: 'Ex: 95' },
          { name: 'maquina', label: 'Máquina / Implemento', type: 'text', placeholder: 'Ex: Uniport 3030' },
          { name: 'operador', label: 'Operador Responsável', type: 'text', placeholder: 'Ex: João Silva' },
          { name: 'dataProgramada', label: 'Data Programada', type: 'date' },
          { name: 'status', label: 'Status da OS', type: 'select', options: ['Aberta', 'Em Execução', 'Concluída', 'Cancelada'] },
          { name: 'insumosReceita', label: 'Receituário / Insumos e Doses', type: 'textarea', placeholder: 'Liste os produtos e doses por hectare...' },
        ],
        tituloCampo: 'numeroOs',
        subtituloCampos: ['operacao', 'talhao', 'status'],
        metrica: (itens) => {
          const abertas = itens.filter((i) => i.status === 'Aberta' || i.status === 'Em Execução').length;
          return `${abertas} ativa(s)`;
        },
      },
      {
        id: 'plantio',
        titulo: 'Plantio',
        descricao: 'Apontamento de semeadura por talhão, cultivar, população de sementes/ha, espaçamento e adubação.',
        icone: '🌱',
        campos: [
          { name: 'talhao', label: 'Talhão', type: 'text', required: true, placeholder: 'Ex: Talhão 01 - Pivô' },
          { name: 'cultura', label: 'Cultura', type: 'select', required: true, options: ['Soja', 'Milho Safrinha', 'Algodão', 'Sorgo', 'Feijão', 'Arroz'] },
          { name: 'cultivar', label: 'Cultivar / Híbrido', type: 'text', required: true, placeholder: 'Ex: Brasmax Olimpo IPRO' },
          { name: 'dataPlantio', label: 'Data do Plantio', type: 'date', required: true },
          { name: 'areaPlantadaHa', label: 'Área Plantada (ha)', type: 'number', step: '0.01', required: true, placeholder: 'Ex: 110' },
          { name: 'populacaoHa', label: 'População (sementes/ha)', type: 'number', placeholder: 'Ex: 320000' },
          { name: 'espacamentoCm', label: 'Espaçamento (cm)', type: 'number', placeholder: 'Ex: 45' },
          { name: 'aduboBase', label: 'Adubação de Base (kg/ha)', type: 'text', placeholder: 'Ex: 180 kg/ha MAP' },
          { name: 'plantadeira', label: 'Plantadeira / Operador', type: 'text', placeholder: 'Ex: DB 50 - Marcos' },
        ],
        tituloCampo: 'talhao',
        subtituloCampos: ['cultura', 'cultivar'],
        metrica: (itens) => {
          const ha = itens.reduce((acc, i) => acc + num(i.areaPlantadaHa), 0);
          return `${fmtNum(ha, 1)} ha`;
        },
      },
      {
        id: 'manejo_pulverizacao',
        titulo: 'Manejo e Pulverização',
        descricao: 'Controle de calda (L/ha), produtos aplicados, condições climáticas (vento, umidade, temp.) e alvo.',
        icone: '💦',
        campos: [
          { name: 'talhao', label: 'Talhão', type: 'text', required: true, placeholder: 'Ex: Talhão 04' },
          { name: 'dataAplicacao', label: 'Data da Aplicação', type: 'date', required: true },
          { name: 'tipoManejo', label: 'Tipo de Aplicação', type: 'select', required: true, options: ['Herbicida', 'Fungicida', 'Inseticida', 'Foliar / Adubo', 'Biológico', 'Dessecação'] },
          { name: 'areaAplicadaHa', label: 'Área Aplicada (ha)', type: 'number', step: '0.01', required: true, placeholder: 'Ex: 130' },
          { name: 'vazaoLHa', label: 'Vazão de Calda (L/ha)', type: 'number', step: '1', placeholder: 'Ex: 80' },
          { name: 'produtosCalda', label: 'Produtos & Doses na Calda', type: 'text', required: true, placeholder: 'Ex: Fox Xpro 0,4L + Óleo 0,5L' },
          { name: 'temperaturaC', label: 'Temperatura (°C)', type: 'number', step: '0.1', placeholder: 'Ex: 26.5' },
          { name: 'umidadeRel', label: 'Umidade Relativa (%)', type: 'number', step: '1', placeholder: 'Ex: 62' },
          { name: 'ventoKmh', label: 'Vento (km/h)', type: 'number', step: '0.1', placeholder: 'Ex: 7.5' },
          { name: 'pulverizador', label: 'Pulverizador / Operador', type: 'text', placeholder: 'Ex: Jacto Uniport 3030' },
        ],
        compute: (f) => {
          const caldaTotal = num(f.areaAplicadaHa) * num(f.vazaoLHa);
          const out = [];
          if (caldaTotal > 0) out.push({ label: 'Volume Total de Calda', valor: `${fmtNum(caldaTotal, 0)} L` });
          if (num(f.ventoKmh) > 12 || num(f.umidadeRel) > 0 && num(f.umidadeRel) < 50) {
            out.push({ label: 'Alerta Climático', valor: '⚠️ Risco de Deriva / Evaporação' });
          } else if (num(f.umidadeRel) >= 50) {
            out.push({ label: 'Condição Climática', valor: '✅ Ideal para Aplicação' });
          }
          return out;
        },
        tituloCampo: 'talhao',
        subtituloCampos: ['tipoManejo', 'produtosCalda'],
        metrica: (itens) => {
          const ha = itens.reduce((acc, i) => acc + num(i.areaAplicadaHa), 0);
          return `${fmtNum(ha, 1)} ha`;
        },
      },
      {
        id: 'scouting_lavoura',
        titulo: 'Monitoramento de Lavoura (Scouting)',
        descricao: 'Inspeção de pragas, doenças, plantas daninhas, estádio fenológico e nível de severidade.',
        icone: '🔍',
        campos: [
          { name: 'talhao', label: 'Talhão Inspecionado', type: 'text', required: true, placeholder: 'Ex: Talhão 02' },
          { name: 'dataInspecao', label: 'Data da Inspeção', type: 'date', required: true },
          { name: 'estadio', label: 'Estádio Fenológico', type: 'text', placeholder: 'Ex: R1 (Floração) / V6' },
          { name: 'categoriaAlvo', label: 'Tipo de Ocorrência', type: 'select', required: true, options: ['Praga (Inseto/Lagarta/Percevejo)', 'Doença (Ferrugem/Mancha/Mofo)', 'Planta Daninha', 'Deficiência Nutricional', 'Estresse Hídrico / Clima', 'Lavoura Sadia (Sem Alvo)'] },
          { name: 'alvoIdentificado', label: 'Alvo Identificado', type: 'text', required: true, placeholder: 'Ex: Percevejo-marrom / Ferrugem asiática' },
          { name: 'severidade', label: 'Severidade / Incidência', type: 'select', required: true, options: ['Baixa (Monitorar)', 'Média (Atenção)', 'Alta (Ação Imediata / Nível de Controle)'] },
          { name: 'tecnico', label: 'Agrônomo / Monitor', type: 'text', placeholder: 'Ex: Eng. Lucas' },
          { name: 'recomendacao', label: 'Recomendação de Controle', type: 'textarea', placeholder: 'Ação corretiva sugerida...' },
        ],
        tituloCampo: 'alvoIdentificado',
        subtituloCampos: ['talhao', 'severidade'],
        metrica: (itens) => {
          const crit = itens.filter((i) => String(i.severidade || '').includes('Alta')).length;
          return crit > 0 ? `${crit} alerta(s) alto(s)` : `${itens.length} vistoria(s)`;
        },
      },
    ],
  },

  /* =========================================================================
     5. COLHEITA, TRANSBORDO E LOGÍSTICA DE GRÃOS (5 tópicos)
  ========================================================================= */
  {
    id: 'colheita_logistica',
    titulo: 'Colheita, Transbordo e Logística de Grãos',
    subtitulo: 'Apontamento de colheita, transbordo, romaneios, pesagem, classificação e conversão em sacas',
    icone: '🚛',
    cor: '#f59e0b',
    topicos: [
      {
        id: 'apontamento_colheita',
        titulo: 'Apontamento de Colheita',
        descricao: 'Acompanhamento diário de hectares colhidos, produtividade média, colheitadeira e umidade.',
        icone: '🌾',
        campos: [
          { name: 'talhao', label: 'Talhão', type: 'text', required: true, placeholder: 'Ex: Talhão 01' },
          { name: 'cultura', label: 'Cultura', type: 'select', required: true, options: ['Soja', 'Milho', 'Algodão', 'Sorgo', 'Feijão', 'Arroz'] },
          { name: 'dataColheita', label: 'Data', type: 'date', required: true },
          { name: 'areaColhidaHa', label: 'Área Colhida no Dia (ha)', type: 'number', step: '0.01', required: true, placeholder: 'Ex: 48.5' },
          { name: 'pesoColhidoKg', label: 'Peso Colhido Estimado (kg)', type: 'number', step: '1', required: true, placeholder: 'Ex: 194000' },
          { name: 'umidade', label: 'Umidade Média (%)', type: 'number', step: '0.1', placeholder: 'Ex: 15.2' },
          { name: 'colheitadeira', label: 'Colheitadeira / Operador', type: 'text', placeholder: 'Ex: S790 - Pedro' },
          { name: 'observacoes', label: 'Observações (Perdas / Paradas)', type: 'textarea' },
        ],
        compute: (f) => {
          const kg = num(f.pesoColhidoKg);
          const ha = num(f.areaColhidaHa);
          const sc = kg / 60;
          const out = [];
          if (sc > 0) out.push({ label: 'Total em Sacas (60kg)', valor: `${fmtNum(sc, 1)} sc` });
          if (sc > 0 && ha > 0) out.push({ label: 'Produtividade Média', valor: `${fmtNum(sc / ha, 1)} sc/ha` });
          return out;
        },
        tituloCampo: 'talhao',
        subtituloCampos: ['cultura', 'dataColheita'],
        metrica: (itens) => {
          const sc = itens.reduce((acc, i) => acc + num(i.pesoColhidoKg) / 60, 0);
          return `${fmtNum(sc, 0)} sc`;
        },
      },
      {
        id: 'controle_transbordo',
        titulo: 'Controle de Transbordo',
        descricao: 'Fluxo das bazucas/carretas entre colheitadeiras e caminhões na beira do talhão.',
        icone: '🚜',
        campos: [
          { name: 'talhao', label: 'Talhão', type: 'text', required: true, placeholder: 'Ex: Talhão 01' },
          { name: 'data', label: 'Data', type: 'date', required: true },
          { name: 'bazuca', label: 'Bazuca / Carreta Graneleira', type: 'text', required: true, placeholder: 'Ex: Bazuca Jan 25t - Frota 08' },
          { name: 'operador', label: 'Operador do Transbordo', type: 'text', placeholder: 'Ex: Roberto' },
          { name: 'qtdCargas', label: 'Quantidade de Cargas / Viagens', type: 'number', required: true, placeholder: 'Ex: 12' },
          { name: 'pesoMedioCargaKg', label: 'Peso Médio por Carga (kg)', type: 'number', placeholder: 'Ex: 18000' },
          { name: 'placaCaminhao', label: 'Caminhão Abastecido (Placa)', type: 'text', placeholder: 'Ex: QBA-4F21' },
        ],
        compute: (f) => {
          const totalKg = num(f.qtdCargas) * num(f.pesoMedioCargaKg);
          return totalKg > 0 ? [{ label: 'Volume Transbordado', valor: `${fmtNum(totalKg / 1000, 1)} t (${fmtNum(totalKg / 60, 0)} sc)` }] : [];
        },
        tituloCampo: 'bazuca',
        subtituloCampos: ['talhao', 'placaCaminhao'],
        metrica: (itens) => {
          const cargas = itens.reduce((acc, i) => acc + num(i.qtdCargas), 0);
          return `${cargas} carga(s)`;
        },
      },
      {
        id: 'romaneios_expedicao',
        titulo: 'Romaneios de Campo e Expedição',
        descricao: 'Emissão de romaneios de carga, placa, motorista, destino (silo/trading) e NF-e.',
        icone: '📄',
        campos: [
          { name: 'numeroRomaneio', label: 'Nº do Romaneio', type: 'text', required: true, placeholder: 'Ex: ROM-2026-0145' },
          { name: 'dataEmissao', label: 'Data de Expedição', type: 'date', required: true },
          { name: 'talhaoOrigem', label: 'Fazenda / Talhão de Origem', type: 'text', required: true, placeholder: 'Ex: Faz. Santa Helena - T01' },
          { name: 'cultura', label: 'Produto / Cultura', type: 'select', options: ['Soja em Grão', 'Milho em Grão', 'Sorgo', 'Algodão Caroço', 'Feijão'] },
          { name: 'destino', label: 'Destino (Silo / Armazém / Trading)', type: 'text', required: true, placeholder: 'Ex: Armazém Bunge / Silo Próprio 01' },
          { name: 'motorista', label: 'Motorista', type: 'text', placeholder: 'Ex: José Carlos' },
          { name: 'placa', label: 'Placa do Caminhão / Bitrem', type: 'text', required: true, placeholder: 'Ex: OAT-9E12' },
          { name: 'pesoLiquidoKg', label: 'Peso Líquido (kg)', type: 'number', step: '1', placeholder: 'Ex: 37500' },
          { name: 'notaFiscal', label: 'Nº NF-e / CTRC', type: 'text', placeholder: 'Ex: NF 004521' },
          { name: 'status', label: 'Status', type: 'select', options: ['Em Trânsito', 'Descarregado / Conferido', 'Cancelado'] },
        ],
        compute: (f) => {
          const sc = num(f.pesoLiquidoKg) / 60;
          return sc > 0 ? [{ label: 'Carga em Sacas (60kg)', valor: `${fmtNum(sc, 2)} sc` }] : [];
        },
        tituloCampo: 'numeroRomaneio',
        subtituloCampos: ['destino', 'placa'],
        metrica: (itens) => `${itens.length} romaneio(s)`,
      },
      {
        id: 'pesagem_classificacao',
        titulo: 'Pesagem e Classificação',
        descricao: 'Ticket de balança (Bruto - Tara = Líquido) com descontos de umidade, impureza e avariados.',
        icone: '⚖️',
        campos: [
          { name: 'ticket', label: 'Nº Ticket Balança', type: 'text', required: true, placeholder: 'Ex: BAL-00984' },
          { name: 'data', label: 'Data da Pesagem', type: 'date', required: true },
          { name: 'placa', label: 'Placa do Veículo', type: 'text', required: true, placeholder: 'Ex: OAT-9E12' },
          { name: 'cultura', label: 'Cultura', type: 'select', options: ['Soja', 'Milho', 'Sorgo', 'Feijão', 'Arroz'] },
          { name: 'pesoBrutoKg', label: 'Peso Bruto (kg)', type: 'number', step: '1', required: true, placeholder: 'Ex: 56200' },
          { name: 'taraKg', label: 'Tara do Veículo (kg)', type: 'number', step: '1', required: true, placeholder: 'Ex: 18700' },
          { name: 'umidadePct', label: 'Umidade Medida (%)', type: 'number', step: '0.1', placeholder: 'Ex: 16.5 (Padrão 14%)' },
          { name: 'impurezaPct', label: 'Impureza (%)', type: 'number', step: '0.1', placeholder: 'Ex: 1.8 (Padrão 1%)' },
          { name: 'avariadosPct', label: 'Grãos Avariados / Ardidos (%)', type: 'number', step: '0.1', placeholder: 'Ex: 2.0' },
          { name: 'classificador', label: 'Classificador / Unidade', type: 'text', placeholder: 'Ex: Balança Sede' },
        ],
        compute: (f) => {
          const liquido = Math.max(0, num(f.pesoBrutoKg) - num(f.taraKg));
          const descUmid = Math.max(0, num(f.umidadePct) - 14);
          const descImp = Math.max(0, num(f.impurezaPct) - 1);
          const descTotalPct = descUmid + descImp;
          const pesoSecoLimpo = liquido * Math.max(0, 1 - descTotalPct / 100);
          const sacas = pesoSecoLimpo / 60;
          const out = [];
          if (liquido > 0) {
            out.push({ label: 'Peso Líquido Balança', valor: `${fmtNum(liquido, 0)} kg` });
            out.push({ label: 'Desconto Classificação', valor: `${fmtNum(descTotalPct, 2)}%` });
            out.push({ label: 'Peso Seco e Limpo', valor: `${fmtNum(pesoSecoLimpo, 0)} kg (${fmtNum(sacas, 2)} sc)` });
          }
          return out;
        },
        tituloCampo: 'ticket',
        subtituloCampos: ['placa', 'cultura'],
        metrica: (itens) => {
          const ton = itens.reduce((acc, i) => acc + Math.max(0, num(i.pesoBrutoKg) - num(i.taraKg)) / 1000, 0);
          return `${fmtNum(ton, 1)} t`;
        },
      },
      {
        id: 'conversao_sacas',
        titulo: 'Conversão em Sacas',
        descricao: 'Calculadora e registro de conversão de kg/toneladas para sacas (60 kg) com quebras técnicas.',
        icone: '🔄',
        campos: [
          { name: 'referencia', label: 'Lote / Romaneio / Referência', type: 'text', required: true, placeholder: 'Ex: Fechamento Talhão 01' },
          { name: 'cultura', label: 'Cultura', type: 'select', options: ['Soja (60 kg)', 'Milho (60 kg)', 'Feijão (60 kg)', 'Sorgo (60 kg)', 'Arroz (50 kg)'] },
          { name: 'pesoBrutoCargaKg', label: 'Peso Líquido Recebido (kg)', type: 'number', step: '1', required: true, placeholder: 'Ex: 38400' },
          { name: 'pesoSacaKg', label: 'Peso da Saca (kg)', type: 'number', required: true, placeholder: '60', defaultValue: 60 },
          { name: 'descontoUmidadePct', label: 'Desconto Umidade (%)', type: 'number', step: '0.01', placeholder: 'Ex: 2.5' },
          { name: 'descontoImpurezaPct', label: 'Desconto Impureza/Quebra (%)', type: 'number', step: '0.01', placeholder: 'Ex: 1.0' },
          { name: 'cotacaoSaca', label: 'Cotação da Saca (R$/sc)', type: 'number', step: '0.01', placeholder: 'Ex: 122.50' },
          { name: 'data', label: 'Data da Conversão', type: 'date' },
        ],
        compute: (f) => {
          const kg = num(f.pesoBrutoCargaKg);
          const pesoSc = num(f.pesoSacaKg) > 0 ? num(f.pesoSacaKg) : 60;
          const desc = num(f.descontoUmidadePct) + num(f.descontoImpurezaPct);
          const kgFinal = kg * Math.max(0, 1 - desc / 100);
          const sacas = kgFinal / pesoSc;
          const valor = sacas * num(f.cotacaoSaca);
          const out = [];
          if (kg > 0) {
            out.push({ label: 'Peso Líquido Final', valor: `${fmtNum(kgFinal, 1)} kg` });
            out.push({ label: 'Total Convertido', valor: `${fmtNum(sacas, 2)} sacas` });
          }
          if (valor > 0) out.push({ label: 'Valor de Mercado', valor: fmtBRL(valor) });
          return out;
        },
        tituloCampo: 'referencia',
        subtituloCampos: ['cultura'],
        metrica: (itens) => {
          const totalSc = itens.reduce((acc, i) => {
            const pesoSc = num(i.pesoSacaKg) > 0 ? num(i.pesoSacaKg) : 60;
            const desc = num(i.descontoUmidadePct) + num(i.descontoImpurezaPct);
            const kgFinal = num(i.pesoBrutoCargaKg) * Math.max(0, 1 - desc / 100);
            return acc + kgFinal / pesoSc;
          }, 0);
          return `${fmtNum(totalSc, 1)} sc`;
        },
      },
    ],
  },

  /* =========================================================================
     6. ARMAZENAGEM E COMERCIALIZAÇÃO (3 tópicos)
  ========================================================================= */
  {
    id: 'armazenagem_comercializacao',
    titulo: 'Armazenagem e Comercialização',
    subtitulo: 'Silos e armazéns de grãos, contratos de venda/fixação e controle de entregas e liquidações',
    icone: '🏢',
    cor: '#8b5cf6',
    topicos: [
      {
        id: 'estoque_graos_silos',
        titulo: 'Gestão de Estoque de Grãos (Silos/Armazéns)',
        descricao: 'Saldo de grãos armazenados em silos próprios ou terceiros, capacidade e taxa de ocupação.',
        icone: '🏗️',
        campos: [
          { name: 'unidade', label: 'Silo / Armazém', type: 'text', required: true, placeholder: 'Ex: Silo Metálico 01 - Sede' },
          { name: 'tipoArmazem', label: 'Tipo', type: 'select', options: ['Silo Próprio', 'Armazém Terceiro / Trading', 'Silo Bag (Campo)'] },
          { name: 'cultura', label: 'Grão Armazenado', type: 'select', required: true, options: ['Soja', 'Milho', 'Sorgo', 'Feijão', 'Arroz'] },
          { name: 'safra', label: 'Safra', type: 'text', placeholder: 'Ex: 2026/2027' },
          { name: 'capacidadeSc', label: 'Capacidade Total (sacas)', type: 'number', placeholder: 'Ex: 100000' },
          { name: 'saldoAtualSc', label: 'Saldo Atual Armazenado (sacas)', type: 'number', required: true, placeholder: 'Ex: 64500' },
          { name: 'taxaArmazenagem', label: 'Taxa Armazenagem (% ou R$/sc/mês)', type: 'text', placeholder: 'Ex: 0,30% a.m.' },
          { name: 'observacoes', label: 'Observações (Aeração / Termometria)', type: 'textarea' },
        ],
        compute: (f) => {
          const cap = num(f.capacidadeSc);
          const saldo = num(f.saldoAtualSc);
          const out = [];
          if (saldo > 0) out.push({ label: 'Peso Equivalente', valor: `${fmtNum((saldo * 60) / 1000, 1)} toneladas` });
          if (cap > 0) out.push({ label: 'Ocupação do Silo', valor: `${fmtNum((saldo / cap) * 100, 1)}%` });
          return out;
        },
        tituloCampo: 'unidade',
        subtituloCampos: ['cultura', 'tipoArmazem'],
        metrica: (itens) => {
          const totalSc = itens.reduce((acc, i) => acc + num(i.saldoAtualSc), 0);
          return `${fmtNum(totalSc, 0)} sc`;
        },
      },
      {
        id: 'contratos_venda_fixacao',
        titulo: 'Contratos de Venda e Fixação',
        descricao: 'Contratos futuros, spot ou barter, volume negociado em sacas, preço fixado e comprador.',
        icone: '📑',
        campos: [
          { name: 'numeroContrato', label: 'Nº do Contrato', type: 'text', required: true, placeholder: 'Ex: CTR-SOJA-2026-019' },
          { name: 'comprador', label: 'Trading / Comprador', type: 'text', required: true, placeholder: 'Ex: Amaggi / Cargill / Cofco' },
          { name: 'cultura', label: 'Cultura', type: 'select', required: true, options: ['Soja', 'Milho', 'Algodão', 'Sorgo', 'Feijão'] },
          { name: 'modalidade', label: 'Modalidade', type: 'select', options: ['Preço Fixo (R$/sc)', 'Preço Fixo (USD/sc)', 'A Fixar (CBOT + Prêmio)', 'Barter / Troca por Insumos', 'Mercado Spot'] },
          { name: 'volumeSc', label: 'Volume Contratado (sacas)', type: 'number', step: '1', required: true, placeholder: 'Ex: 15000' },
          { name: 'precoSc', label: 'Preço Fixado por Saca (R$)', type: 'number', step: '0.01', required: true, placeholder: 'Ex: 124.50' },
          { name: 'prazoEntrega', label: 'Prazo Limite de Entrega', type: 'date' },
          { name: 'dataPagamento', label: 'Previsão de Liquidação', type: 'date' },
          { name: 'status', label: 'Status do Contrato', type: 'select', options: ['Ativo / Aberto', 'Em Entrega', 'Fixado', 'Liquidado'] },
        ],
        compute: (f) => {
          const total = num(f.volumeSc) * num(f.precoSc);
          return total > 0 ? [{ label: 'Valor Total do Contrato', valor: fmtBRL(total) }] : [];
        },
        tituloCampo: 'numeroContrato',
        subtituloCampos: ['comprador', 'cultura'],
        metrica: (itens) => {
          const total = itens.reduce((acc, i) => acc + num(i.volumeSc) * num(i.precoSc), 0);
          return total > 0 ? fmtBRL(total) : `${itens.length} contrato(s)`;
        },
      },
      {
        id: 'entrega_liquidacao',
        titulo: 'Entrega e Liquidação',
        descricao: 'Baixa de entregas vinculadas a contratos, saldo pendente de embarque e recebimento financeiro.',
        icone: '✅',
        campos: [
          { name: 'contratoRef', label: 'Contrato de Referência', type: 'text', required: true, placeholder: 'Ex: CTR-SOJA-2026-019' },
          { name: 'comprador', label: 'Comprador / Destino', type: 'text', required: true, placeholder: 'Ex: Amaggi' },
          { name: 'dataEntrega', label: 'Data da Entrega / Liquidação', type: 'date', required: true },
          { name: 'sacasContratadas', label: 'Sacas Contratadas (sc)', type: 'number', placeholder: 'Ex: 15000' },
          { name: 'sacasEntregues', label: 'Sacas Entregues (sc)', type: 'number', required: true, placeholder: 'Ex: 5200' },
          { name: 'valorLiquidado', label: 'Valor Recebido / Liquidado (R$)', type: 'number', step: '0.01', placeholder: 'Ex: 647400' },
          { name: 'notaFiscal', label: 'NF-e de Venda / Romaneios', type: 'text', placeholder: 'Ex: NF 10293' },
          { name: 'status', label: 'Situação Financeira', type: 'select', options: ['Entrega Parcial', 'Entregue - Aguardando Pagto', 'Liquidado / Pago'] },
        ],
        compute: (f) => {
          const saldo = Math.max(0, num(f.sacasContratadas) - num(f.sacasEntregues));
          const pct = num(f.sacasContratadas) > 0 ? (num(f.sacasEntregues) / num(f.sacasContratadas)) * 100 : 0;
          const out = [];
          if (num(f.sacasContratadas) > 0) {
            out.push({ label: 'Progresso de Entrega', valor: `${fmtNum(pct, 1)}%` });
            out.push({ label: 'Saldo a Entregar', valor: `${fmtNum(saldo, 0)} sc` });
          }
          return out;
        },
        tituloCampo: 'contratoRef',
        subtituloCampos: ['comprador', 'status'],
        metrica: (itens) => {
          const val = itens.reduce((acc, i) => acc + num(i.valorLiquidado), 0);
          return val > 0 ? fmtBRL(val) : `${itens.length} entrega(s)`;
        },
      },
    ],
  },

  /* =========================================================================
     7. ESTOQUE, COMPRAS E MANUTENÇÃO DE FROTAS (2 tópicos)
  ========================================================================= */
  {
    id: 'estoque_frotas',
    titulo: 'Estoque, Compras e Manutenção de Frotas',
    subtitulo: 'Almoxarifado de peças, abastecimento de diesel/lubrificantes e oficina mecânica',
    icone: '🔧',
    cor: '#ec4899',
    topicos: [
      {
        id: 'almoxarifado_combustivel',
        titulo: 'Almoxarifado e Combustível',
        descricao: 'Movimentação de entrada/saída de peças, filtros, óleo diesel S10/S500 e lubrificantes.',
        icone: '⛽',
        campos: [
          { name: 'item', label: 'Item / Combustível / Peça', type: 'text', required: true, placeholder: 'Ex: Óleo Diesel S10 / Filtro Racor' },
          { name: 'tipoMov', label: 'Tipo de Movimentação', type: 'select', required: true, options: ['Entrada (Compra)', 'Saída (Abastecimento / Consumo)', 'Transferência Interna', 'Ajuste de Inventário'] },
          { name: 'data', label: 'Data', type: 'date', required: true },
          { name: 'quantidade', label: 'Quantidade (L / un)', type: 'number', step: '0.01', required: true, placeholder: 'Ex: 380' },
          { name: 'custoUnitario', label: 'Custo Unitário (R$)', type: 'number', step: '0.01', placeholder: 'Ex: 6.15' },
          { name: 'maquinaDestino', label: 'Máquina / Frota / Setor', type: 'text', placeholder: 'Ex: Trator 8R 370 (Horím. 1860h)' },
          { name: 'responsavel', label: 'Responsável / Operador', type: 'text', placeholder: 'Ex: Almoxarife José' },
          { name: 'nfCompra', label: 'NF-e / Requisição', type: 'text', placeholder: 'Ex: REQ-204' },
        ],
        compute: (f) => {
          const total = num(f.quantidade) * num(f.custoUnitario);
          return total > 0 ? [{ label: 'Valor da Movimentação', valor: fmtBRL(total) }] : [];
        },
        tituloCampo: 'item',
        subtituloCampos: ['tipoMov', 'maquinaDestino'],
        metrica: (itens) => {
          const total = itens.reduce((acc, i) => acc + num(i.quantidade) * num(i.custoUnitario), 0);
          return total > 0 ? fmtBRL(total) : `${itens.length} mov.`;
        },
      },
      {
        id: 'oficina_manutencao',
        titulo: 'Oficina e Manutenção',
        descricao: 'Preventivas por horímetro, corretivas, troca de óleo/filtros, peças aplicadas e custos.',
        icone: '🛠️',
        campos: [
          { name: 'maquina', label: 'Máquina / Implemento', type: 'text', required: true, placeholder: 'Ex: Colheitadeira S790' },
          { name: 'tipoManutencao', label: 'Tipo de Manutenção', type: 'select', required: true, options: ['Preventiva Programada', 'Corretiva (Quebra)', 'Revisão Pré-Safra', 'Troca de Óleo / Filtros', 'Borracharia / Pneus'] },
          { name: 'data', label: 'Data de Abertura', type: 'date', required: true },
          { name: 'horimetro', label: 'Horímetro / Km Atual', type: 'number', step: '0.1', placeholder: 'Ex: 2250' },
          { name: 'proximaRevisao', label: 'Próxima Revisão (Horímetro)', type: 'number', step: '0.1', placeholder: 'Ex: 2500' },
          { name: 'custoPecas', label: 'Custo de Peças (R$)', type: 'number', step: '0.01', placeholder: 'Ex: 3400' },
          { name: 'custoMaoObra', label: 'Custo Mão de Obra / Terceiro (R$)', type: 'number', step: '0.01', placeholder: 'Ex: 1200' },
          { name: 'status', label: 'Status', type: 'select', options: ['Em Oficina', 'Aguardando Peça', 'Concluída'] },
          { name: 'servicoExecutado', label: 'Serviço Executado / Peças Trocadas', type: 'textarea' },
        ],
        compute: (f) => {
          const total = num(f.custoPecas) + num(f.custoMaoObra);
          return total > 0 ? [{ label: 'Custo Total da Manutenção', valor: fmtBRL(total) }] : [];
        },
        tituloCampo: 'maquina',
        subtituloCampos: ['tipoManutencao', 'status'],
        metrica: (itens) => {
          const total = itens.reduce((acc, i) => acc + num(i.custoPecas) + num(i.custoMaoObra), 0);
          return total > 0 ? fmtBRL(total) : `${itens.length} OS`;
        },
      },
    ],
  },

  /* =========================================================================
     8. FINANCEIRO, FISCAL E CUSTOS (CONTROLADORIA) (4 tópicos)
  ========================================================================= */
  {
    id: 'financeiro_fiscal_custos',
    titulo: 'Financeiro, Fiscal e Custos (Controladoria)',
    subtitulo: 'Custo real de produção por ha/saca, contas a pagar/receber, obrigações fiscais e arrendamentos',
    icone: '📊',
    cor: '#eab308',
    topicos: [
      {
        id: 'custo_real_producao',
        titulo: 'Custo Real de Produção',
        descricao: 'Apuração real de custo por talhão, cultura, hectare (R$/ha) e custo unitário por saca (R$/sc).',
        icone: '📉',
        campos: [
          { name: 'safraTalhao', label: 'Safra / Talhão / Cultura', type: 'text', required: true, placeholder: 'Ex: Safra 26/27 - Talhão 01 (Soja)' },
          { name: 'areaHa', label: 'Área Produzida (ha)', type: 'number', step: '0.01', required: true, placeholder: 'Ex: 145' },
          { name: 'producaoSc', label: 'Produção Colhida (sacas)', type: 'number', step: '1', required: true, placeholder: 'Ex: 9860' },
          { name: 'custoInsumos', label: 'Total Insumos (R$)', type: 'number', step: '0.01', placeholder: 'Ex: 380000' },
          { name: 'custoOperacional', label: 'Total Operacional / Máquinas / Diesel (R$)', type: 'number', step: '0.01', placeholder: 'Ex: 145000' },
          { name: 'custoFixoOutros', label: 'Arrendamento / Adm / Outros (R$)', type: 'number', step: '0.01', placeholder: 'Ex: 110000' },
          { name: 'precoMedioVendaSc', label: 'Preço Médio de Venda (R$/sc)', type: 'number', step: '0.01', placeholder: 'Ex: 122.00' },
        ],
        compute: (f) => {
          const totalCusto = num(f.custoInsumos) + num(f.custoOperacional) + num(f.custoFixoOutros);
          const ha = num(f.areaHa);
          const sc = num(f.producaoSc);
          const receita = sc * num(f.precoMedioVendaSc);
          const lucro = receita - totalCusto;
          const out = [];
          if (totalCusto > 0) out.push({ label: 'Custo Total Real', valor: fmtBRL(totalCusto) });
          if (totalCusto > 0 && ha > 0) out.push({ label: 'Custo / ha', valor: `${fmtBRL(totalCusto / ha)}/ha` });
          if (totalCusto > 0 && sc > 0) out.push({ label: 'Custo / saca', valor: `${fmtBRL(totalCusto / sc)}/sc` });
          if (receita > 0) out.push({ label: 'Resultado Líquido', valor: fmtBRL(lucro) });
          return out;
        },
        tituloCampo: 'safraTalhao',
        subtituloCampos: ['areaHa', 'producaoSc'],
        metrica: (itens) => {
          const total = itens.reduce(
            (acc, i) => acc + num(i.custoInsumos) + num(i.custoOperacional) + num(i.custoFixoOutros),
            0
          );
          return total > 0 ? fmtBRL(total) : `${itens.length} apuração`;
        },
      },
      {
        id: 'contas_pagar_receber_agro',
        titulo: 'Contas a Pagar e Receber',
        descricao: 'Fluxo financeiro da fazenda: títulos de insumos, custeio rural, fretes e liquidação de grãos.',
        icone: '💳',
        campos: [
          { name: 'descricao', label: 'Descrição do Título', type: 'text', required: true, placeholder: 'Ex: Parcela Fertilizantes Safra 26/27' },
          { name: 'natureza', label: 'Natureza', type: 'select', required: true, options: ['A Pagar (Despesa)', 'A Receber (Receita)'] },
          { name: 'parceiro', label: 'Fornecedor / Cliente / Banco', type: 'text', required: true, placeholder: 'Ex: Sicredi / Revenda Agro' },
          { name: 'safraCentroCusto', label: 'Safra / Centro de Custo', type: 'text', placeholder: 'Ex: Safra 26/27 - Soja' },
          { name: 'valor', label: 'Valor (R$)', type: 'number', step: '0.01', required: true, placeholder: 'Ex: 85000.00' },
          { name: 'vencimento', label: 'Data de Vencimento', type: 'date', required: true },
          { name: 'status', label: 'Status', type: 'select', options: ['Pendente', 'Pago / Recebido', 'Em Atraso', 'Renegociado'] },
          { name: 'documento', label: 'Nº NF / Boleto / CPR', type: 'text', placeholder: 'Ex: CPR-98412' },
        ],
        tituloCampo: 'descricao',
        subtituloCampos: ['natureza', 'parceiro', 'status'],
        metrica: (itens) => {
          const saldo = itens.reduce(
            (acc, i) => acc + (String(i.natureza || '').includes('Receber') ? num(i.valor) : -num(i.valor)),
            0
          );
          return itens.length > 0 ? fmtBRL(saldo) : '0 títulos';
        },
      },
      {
        id: 'obrigacoes_fiscais_agro',
        titulo: 'Obrigações Fiscais do Agro',
        descricao: 'LCDPR (Livro Caixa Produtor Rural), ITR, Funrural, SENAR, FETHAB e CCIR.',
        icone: '🏛️',
        campos: [
          { name: 'obrigacao', label: 'Obrigação / Tributo', type: 'select', required: true, options: ['LCDPR (Livro Caixa Digital)', 'ITR (Imposto Territorial Rural)', 'FUNRURAL / GILRAT', 'SENAR', 'FETHAB / Fundeinfra', 'CCIR / INCRA', 'CAR / Licenciamento Ambiental', 'NFP-e / ICMS Produtor'] },
          { name: 'competencia', label: 'Competência / Ano-Base', type: 'text', required: true, placeholder: 'Ex: 12/2026 ou Exercício 2026' },
          { name: 'propriedade', label: 'Propriedade / Inscrição Estadual', type: 'text', placeholder: 'Ex: Faz. Santa Helena - IE 13.xxx' },
          { name: 'vencimento', label: 'Prazo / Vencimento', type: 'date', required: true },
          { name: 'valor', label: 'Valor / Guia (R$)', type: 'number', step: '0.01', placeholder: 'Ex: 14250.00' },
          { name: 'protocolo', label: 'Protocolo / Nº Recibo / DARF', type: 'text', placeholder: 'Ex: REC-2026-88412' },
          { name: 'status', label: 'Status', type: 'select', options: ['Pendente', 'Em Conferência Contábil', 'Entregue / Pago'] },
        ],
        tituloCampo: 'obrigacao',
        subtituloCampos: ['competencia', 'status'],
        metrica: (itens) => {
          const pend = itens.filter((i) => i.status === 'Pendente').length;
          return pend > 0 ? `${pend} pendente(s)` : `${itens.length} guia(s)`;
        },
      },
      {
        id: 'arrendamentos_parcerias',
        titulo: 'Arrendamentos e Parcerias',
        descricao: 'Contratos de terra em sacas/ha ou percentual de produção, vencimentos e apuração anual.',
        icone: '📜',
        campos: [
          { name: 'propriedade', label: 'Fazenda / Área Arrendada', type: 'text', required: true, placeholder: 'Ex: Fazenda Boa Esperança (Bloco B)' },
          { name: 'arrendador', label: 'Proprietário / Arrendador', type: 'text', required: true, placeholder: 'Ex: Espólio João Mendes' },
          { name: 'modalidade', label: 'Modalidade', type: 'select', required: true, options: ['Arrendamento Fixo (sc/ha)', 'Parceria Agrícola (% Produção)', 'Arrendamento em Reais (R$/ha)'] },
          { name: 'areaHa', label: 'Área Arrendada (ha)', type: 'number', step: '0.01', required: true, placeholder: 'Ex: 320' },
          { name: 'sacasPorHa', label: 'Valor em Sacas/ha (ou %)', type: 'number', step: '0.1', required: true, placeholder: 'Ex: 14' },
          { name: 'cotacaoSaca', label: 'Cotação Ref. da Saca (R$)', type: 'number', step: '0.01', placeholder: 'Ex: 120.00' },
          { name: 'vigenciaFim', label: 'Vencimento do Contrato', type: 'date' },
          { name: 'status', label: 'Status', type: 'select', options: ['Vigente', 'Em Renovação', 'Quitado / Encerrado'] },
        ],
        compute: (f) => {
          const totalSc = num(f.areaHa) * num(f.sacasPorHa);
          const totalBRL = totalSc * num(f.cotacaoSaca);
          const out = [];
          if (totalSc > 0 && String(f.modalidade || '').includes('sc/ha')) {
            out.push({ label: 'Total Anual em Sacas', valor: `${fmtNum(totalSc, 1)} sc` });
            if (totalBRL > 0) out.push({ label: 'Equivalente Financeiro', valor: fmtBRL(totalBRL) });
          }
          return out;
        },
        tituloCampo: 'propriedade',
        subtituloCampos: ['arrendador', 'modalidade'],
        metrica: (itens) => {
          const ha = itens.reduce((acc, i) => acc + num(i.areaHa), 0);
          return `${fmtNum(ha, 0)} ha`;
        },
      },
      {
        id: 'gerar_requisicao_agro',
        titulo: 'Gerar Requisição',
        descricao: 'Emissão e histórico de requisições oficiais de abastecimento, manutenção e troca de óleo das máquinas.',
        icone: '📄',
        modalEspecial: 'requisicao_frota',
        campos: [],
        tituloCampo: 'numero',
        subtituloCampos: ['tipoTitulo', 'placa'],
        metrica: () => 'Requisições',
      },
    ],
  },
];

export const ALL_AGRO_TOPICS = AGRO_MODULES.flatMap((mod) =>
  mod.topicos.map((top) => ({ ...top, moduloId: mod.id, moduloTitulo: mod.titulo, moduloCor: mod.cor }))
);
