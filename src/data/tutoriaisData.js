// src/data/tutoriaisData.js

/**
 * Tutorial Geral de Boas-Vindas exibido no primeiro login do usuário no sistema.
 * Explica as funções universais fundamentais:
 * 1. Como alterar a Foto de Perfil
 * 2. Como alterar a Senha de Acesso
 * 3. Como abrir Chamados de Suporte Técnico
 * 4. Como funciona o guia interativo automático em cada tela
 */
export const TUTORIAL_BOAS_VINDAS_GERAL = {
  id: "boas-vindas",
  titulo: "👋 Bem-vindo ao Sistema!",
  subtitulo: "Guia Rápido de Primeiros Passos e Recursos Essenciais",
  passos: [
    {
      icone: "🌟",
      titulo: "1. Seja muito bem-vindo!",
      descricao: "Este sistema foi desenvolvido para facilitar todas as suas rotinas de trabalho com agilidade, controle e segurança.",
      comoFazer: [
        "Acesse todas as ferramentas liberadas para você através do Menu Lateral Esquerdo ou da Barra de Navegação no Celular.",
        "A cada nova tela que você acessar pela primeira vez, abriremos automaticamente um Guia Passo a Passo explicando exatamente como operar aquela tela.",
        "Você poderá reabrir o tutorial de qualquer tela a qualquer momento clicando no botão 🎓 Tutorial no topo da tela.",
      ],
      dica: "Fique tranquilo: todas as suas permissões foram configuradas pela administração central de acordo com o seu setor.",
    },
    {
      icone: "👤",
      titulo: "2. Como Mudar sua Foto de Perfil",
      descricao: "Personalize seu usuário com sua foto para facilitar a identificação nos atendimentos, logs e relatórios.",
      comoFazer: [
        "No canto superior direito da tela, clique no botão com seu Nome ou Foto.",
        "Na janela 'Meu Perfil' que se abrirá, clique no botão azul '📷 Foto' ou sobre o círculo do avatar.",
        "Selecione uma foto sua salva no celular ou computador (tamanho máximo de 2MB).",
        "Clique no botão verde '💾 Salvar Alterações' no final da janela. Sua foto será atualizada instantaneamente em todo o sistema!",
      ],
      dica: "Recomendamos fotos quadradas e com boa iluminação para que fiquem bem nítidas no topo.",
    },
    {
      icone: "🔑",
      titulo: "3. Como Mudar sua Senha de Acesso",
      descricao: "Mantenha sua conta segura alterando periodicamente sua senha de acesso pessoal.",
      comoFazer: [
        "Clique no seu Nome/Foto no canto superior direito para abrir o 'Meu Perfil'.",
        "No campo 'Senha Atual', digite a senha que você utilizou para entrar.",
        "No campo 'Nova Senha', digite a sua nova senha desejada (mínimo de 4 dígitos).",
        "No campo 'Confirmar Nova Senha', repita a nova senha para garantir que não digitou errado.",
        "Clique em '💾 Salvar Alterações'. Pronto! No próximo login, use sua nova senha.",
      ],
      dica: "Nunca compartilhe sua senha com outros colegas. O login é individual e intransferível.",
    },
    {
      icone: "🎧",
      titulo: "4. Como Abrir Chamados de Suporte",
      descricao: "Precisa de ajuda do T.I, suporte técnico ou manutenção? Abra um chamado diretamente no sistema.",
      comoFazer: [
        "No menu lateral, clique em '🎧 Atendimentos / Chamados' (ou no botão flutuante de suporte).",
        "Clique no botão verde '➕ Abrir Novo Chamado'.",
        "Selecione o Departamento (ex: T.I / Suporte, Manutenção, Financeiro) e a Prioridade.",
        "Descreva com clareza o que está acontecendo ou o que você precisa.",
        "Você pode anexar fotos ou prints do problema.",
        "Clique em 'Enviar Chamado'. Os técnicos responderão e você poderá conversar ao vivo pelo chat!",
      ],
      dica: "Você será avisado com som e notificação na tela assim que o suporte responder seu chamado.",
    },
    {
      icone: "🚀",
      titulo: "5. Tutoriais Disponíveis em Cada Tela",
      descricao: "Você está pronto para começar!",
      comoFazer: [
        "Sempre que tiver dúvidas ao navegar por qualquer tela (Estoque, Uniformes, Contas, RH, etc.), basta clicar no botão '🎓 Tutorial' no topo da tela.",
        "O guia interativo passo a passo da tela atual será aberto imediatamente com dicas práticas e instruções de operação.",
        "Você tem total liberdade para navegar pelo sistema e abrir os tutoriais quando desejar.",
      ],
      dica: "Clique no botão 'Começar a Explorar o Sistema' abaixo para iniciar sua jornada!",
    },
  ],
};

/**
 * Tutoriais Específicos para cada tela do sistema.
 * Mapeados pela chave da rota correspondente.
 */
export const TUTORIAIS_TELAS = {
  dashboard: {
    id: "dashboard",
    path: "/dashboard",
    titulo: "📊 Dashboard Principal",
    subtitulo: "Painel Geral de Indicadores, Gráficos e Acesso Rápido",
    icone: "📊",
    passos: [
      {
        icone: "🧭",
        titulo: "Visão Geral do Painel",
        descricao: "O Dashboard reúne os principais números e atalhos operacionais da sua unidade.",
        comoFazer: [
          "Observe os cartões superiores para ver o resumo de contas, ordens em andamento e movimentações do dia.",
          "No topo central, confira a Hora de Brasília, previsão do tempo ao vivo da sua cidade e cotações do Dólar e Euro em tempo real.",
          "Utilize os atalhos rápidos para navegar direto para as telas que você mais utiliza.",
        ],
        dica: "Os números do dashboard são atualizados automaticamente em tempo real.",
      },
      {
        icone: "📈",
        titulo: "Análise de Indicadores e Gráficos",
        descricao: "Entenda o fluxo financeiro e as metas da empresa de forma visual.",
        comoFazer: [
          "Passe o mouse sobre os gráficos para visualizar valores exatos de receitas e despesas.",
          "Filtre os dados por dia, semana ou mês utilizando os seletores de período.",
          "Verifique o painel de alertas para pendências que precisam de atenção imediata.",
        ],
        dica: "Usuários com permissão visualizam os dados financeiros da sua filial atribuída.",
      },
    ],
  },

  chamados: {
    id: "chamados",
    path: "/chamados",
    titulo: "🎧 Atendimentos & Chamados Técnicos",
    subtitulo: "Abertura de Chamados, Chat ao Vivo com Suporte e Acompanhamento",
    icone: "🎧",
    passos: [
      {
        icone: "➕",
        titulo: "Como Abrir um Novo Chamado",
        descricao: "Solicite suporte técnico de informática, internet, sistema ou manutenção geral.",
        comoFazer: [
          "1. Clique no botão verde '➕ Novo Chamado' no topo da tela.",
          "2. Preencha o Título do chamado resumindo o problema (ex: 'Impressora não liga').",
          "3. Selecione o Departamento responsável (ex: T.I, Manutenção, Financeiro, RH).",
          "4. Escolha o Nível de Prioridade (Baixa, Média, Alta ou Urgente).",
          "5. Escreva detalhadamente o ocorrido no campo 'Descrição'.",
          "6. Anexe fotos, comprovantes ou capturas de tela se necessário.",
          "7. Clique em 'Concluir Abertura'. Seu chamado receberá um número de protocolo único!",
        ],
        dica: "Chamados com fotos e descrições claras são resolvidos com maior rapidez pela equipe técnica.",
      },
      {
        icone: "💬",
        titulo: "Como Conversar pelo Chat ao Vivo",
        descricao: "Fale diretamente com o técnico responsável pelo seu atendimento.",
        comoFazer: [
          "1. Localize o seu chamado na lista e clique no botão '💬 Abrir Chat'.",
          "2. Uma janela flutuante de mensagens em tempo real será aberta.",
          "3. Digite sua mensagem no campo inferior e pressione Enter ou clique em Enviar.",
          "4. Você pode enviar arquivos, fotos e áudios diretamente pela conversa.",
          "5. Você pode minimizar o chat enquanto usa outras telas sem perder a conversa.",
        ],
        dica: "Quando o suporte responder, você ouvirá um alerta sonoro e verá um aviso visual na tela.",
      },
      {
        icone: "📋",
        titulo: "Como Acompanhar e Concluir Chamados",
        descricao: "Filtre seus chamados e confirme a resolução do problema.",
        comoFazer: [
          "1. Use os botões de filtro no topo: 'Todos', 'Abertos', 'Em Atendimento' ou 'Concluídos'.",
          "2. Verifique o status e o nome do técnico que assumiu o atendimento.",
          "3. Quando o problema for resolvido, o técnico finalizará o chamado e você poderá avaliar o serviço.",
        ],
        dica: "O histórico completo de mensagens e arquivos fica arquivado para consultas futuras.",
      },
    ],
  },

  contas: {
    id: "contas",
    path: "/contas",
    titulo: "💳 Gestão de Contas a Pagar e Receber",
    subtitulo: "Lançamentos Financeiros, Baixas de Boletos e Comprovantes",
    icone: "💳",
    passos: [
      {
        icone: "➕",
        titulo: "Como Lançar uma Nova Conta",
        descricao: "Cadastre despesas ou receitas da filial no sistema.",
        comoFazer: [
          "1. Clique no botão '➕ Nova Conta' no topo direito.",
          "2. Selecione o Tipo: 'Despesa' (a pagar) ou 'Receita' (a receber).",
          "3. Informe a Descrição (ex: 'Energia Elétrica Filial 2', 'Fornecedor de Carnes').",
          "4. Digite o Valor em Reais e a Data de Vencimento.",
          "5. Selecione a Categoria (ex: Fixa, Variável, Pessoal, Fornecedor).",
          "6. Escolha a Filial correspondente.",
          "7. Clique em 'Salvar Conta'.",
        ],
        dica: "Cadastrar a data correta de vencimento garante que o sistema emita alertas antes de vencer.",
      },
      {
        icone: "📄",
        titulo: "Como Anexar Boleto ou Comprovante",
        descricao: "Guarde os arquivos em PDF ou imagem junto ao lançamento.",
        comoFazer: [
          "1. Na tabela de contas, localize a linha da conta desejada.",
          "2. Clique no ícone de anexo ou no botão '📎 Boleto/Anexo'.",
          "3. Selecione o arquivo PDF do boleto ou foto da nota.",
          "4. O sistema gera uma pré-visualização instantânea para conferência.",
        ],
        dica: "Você pode baixar ou visualizar o boleto em tela cheia a qualquer momento.",
      },
      {
        icone: "✅",
        titulo: "Como Dar Baixa e Confirmar Pagamento",
        descricao: "Marque a conta como paga assim que liquidar no banco.",
        comoFazer: [
          "1. Clique no botão de status 'Pagar' ou 'Dar Baixa' da conta.",
          "2. Confirme a Data de Pagamento e a Forma utilizada (Pix, Transferência, Boleto).",
          "3. Anexe o comprovante bancário da liquidação.",
          "4. Confirme a operação. A conta mudará para 'Paga' com destaque verde!",
        ],
        dica: "Contas pagas alimentam automaticamente o Fluxo de Caixa do dia.",
      },
    ],
  },

  fluxo: {
    id: "fluxo",
    path: "/fluxo",
    titulo: "📈 Fluxo de Caixa",
    subtitulo: "Entradas, Saídas, Saldos Diários e Projeções Financeiras",
    icone: "📈",
    passos: [
      {
        icone: "📊",
        titulo: "Análise de Entradas e Saídas",
        descricao: "Acompanhe o dinheiro que entra e sai da empresa diariamente.",
        comoFazer: [
          "1. Verifique os cartões principais: Total de Entradas (verde), Total de Saídas (vermelho) e Saldo Líquido.",
          "2. Use o seletor de Mês e Ano para navegar por períodos históricos.",
          "3. Acompanhe a linha do gráfico para identificar picos de gastos e faturamento.",
        ],
        dica: "Um saldo líquido positivo em azul indica que a receita superou todas as despesas.",
      },
      {
        icone: "📑",
        titulo: "Exportação de Relatórios de Caixa",
        descricao: "Gere relatórios completos para a contabilidade ou diretoria.",
        comoFazer: [
          "1. Clique em 'Imprimir / Gerar PDF' no canto superior do painel.",
          "2. Escolha o período desejado e o nível de detalhamento.",
          "3. O sistema gerará o documento oficial formatado pronto para impressão ou envio por e-mail.",
        ],
        dica: "Todos os relatórios trazem data, hora e código de autenticação do sistema.",
      },
    ],
  },

  simulador: {
    id: "simulador",
    path: "/simulador",
    titulo: "🧮 Simulador de Créditos e Maquininhas",
    subtitulo: "Cálculo de Taxas, Parcelas, Antecipação e Prazos",
    icone: "🧮",
    passos: [
      {
        icone: "💳",
        titulo: "Como Simular Vendas em Cartão",
        descricao: "Calcule com exatidão o valor líquido a receber após as taxas da máquina.",
        comoFazer: [
          "1. Digite o Valor da Venda no campo inicial.",
          "2. Escolha a Modalidade: Débito, Crédito à Vista ou Crédito Parcelado.",
          "3. Selecione o Número de Parcelas (de 1x até 18x).",
          "4. Escolha se as taxas serão repassadas ao cliente ou absorvidas pela loja.",
          "5. Visualize na hora o Valor das Parcelas, Total de Desconto e Valor Líquido na Conta!",
        ],
        dica: "Perfeito para orçamentos e conferência dos descontos aplicados pelas operadoras de cartão.",
      },
    ],
  },

  notas: {
    id: "notas",
    path: "/notas",
    titulo: "📑 Notas Fiscais (NF-e)",
    subtitulo: "Importação de XML, Upload de DANFE e Consulta Fiscal",
    icone: "📑",
    passos: [
      {
        icone: "📥",
        titulo: "Como Importar XML de NF-e",
        descricao: "Adicione notas fiscais recebidas de fornecedores de forma automática.",
        comoFazer: [
          "1. Clique no botão '📥 Importar XML' no topo da tela.",
          "2. Selecione o arquivo .xml da nota fiscal emitido pelo fornecedor.",
          "3. O sistema preenche automaticamente Número da NF, Chave de Acesso de 44 dígitos, CNPJ, Razão Social, Itens e Valores!",
          "4. Confirme a importação. A nota ficará registrada para conciliação.",
        ],
        dica: "Você pode importar múltiplos XMLs de uma vez para agilizar a rotina fiscal.",
      },
      {
        icone: "📄",
        titulo: "Como Visualizar a DANFE em PDF",
        descricao: "Consulte o espelho visual da nota fiscal na tela.",
        comoFazer: [
          "1. Na tabela de notas, clique no ícone '📄 Ver DANFE'.",
          "2. O visualizador exibirá a nota completa formatada com código de barras e chave de acesso.",
          "3. Você pode imprimir diretamente ou fazer download do PDF.",
        ],
        dica: "Caso tenha o arquivo PDF da nota física, você pode anexá-lo clicando em 'Anexar PDF'.",
      },
    ],
  },

  "controle-notas": {
    id: "controle-notas",
    path: "/controle-notas",
    titulo: "📋 Controle de Notas Físicas & Canhotos",
    subtitulo: "Registro de Entrada, Conferência Física e Entrega de Notas",
    icone: "📋",
    passos: [
      {
        icone: "📝",
        titulo: "Como Registrar Nota Física Recebida",
        descricao: "Controle as notas fiscais em papel entregues pelos motoristas nas lojas.",
        comoFazer: [
          "1. Clique em '➕ Inserir Nota no Controle'.",
          "2. Digite o Número da Nota Fiscal e o Nome do Fornecedor.",
          "3. Informe o Valor Total e a Filial receptora.",
          "4. Anexe uma foto ou escaneamento da nota caso possua.",
          "5. Clique em 'Salvar Registro'.",
        ],
        dica: "Evita que notas fiscais fiquem perdidas no balcão antes de chegarem ao departamento fiscal.",
      },
      {
        icone: "📦",
        titulo: "Como Realizar a Entrega / Malote de Notas",
        descricao: "Registre para quem a nota física foi entregue.",
        comoFazer: [
          "1. Localize a nota na tabela e clique no botão 'Entregar'.",
          "2. Selecione quem recebeu (ex: Contabilidade, Gerência, Escritório Central).",
          "3. O sistema carimba a data, hora e operador que efetuou a entrega.",
        ],
        dica: "Gera protocolo com código único para rastreabilidade de malotes entre filiais.",
      },
    ],
  },

  "ordem-servico": {
    id: "ordem-servico",
    path: "/ordem-servico",
    titulo: "🛠️ Ordem de Serviços (O.S)",
    subtitulo: "Abertura, Designação de Técnicos, Peças, Serviços e Fechamento",
    icone: "🛠️",
    passos: [
      {
        icone: "➕",
        titulo: "Como Abrir uma Nova Ordem de Serviço",
        descricao: "Registre reparos, manutenções em equipamentos ou serviços contratados.",
        comoFazer: [
          "1. Clique em '➕ Nova Ordem de Serviço (O.S)'.",
          "2. Selecione o Cliente / Filial solicitante.",
          "3. Informe os Equipamentos envolvidos e o Defeito / Solicitação.",
          "4. Designe o Técnico responsável pelo atendimento.",
          "5. Clique em 'Salvar e Gerar O.S'. O sistema gera o código padrão ex: OS-2026-000001.",
        ],
        dica: "O código gerado contém QR Code para leitura rápida na bancada do técnico.",
      },
      {
        icone: "🔧",
        titulo: "Como Lançar Peças, Serviços e Custos",
        descricao: "Adicione os itens utilizados no conserto para formar o orçamento final.",
        comoFazer: [
          "1. Clique em 'Editar O.S' e acesse a aba 'Peças & Serviços'.",
          "2. Busque os produtos do estoque utilizados na manutenção.",
          "3. Adicione o valor da mão de obra e serviços prestados.",
          "4. O sistema calcula automaticamente o valor total e o lucro da operação.",
        ],
        dica: "As peças lançadas na O.S são baixadas automaticamente do Controle de Estoque.",
      },
      {
        icone: "✅",
        titulo: "Como Fechar a O.S e Imprimir o Termo",
        descricao: "Finalize o atendimento com a assinatura do cliente.",
        comoFazer: [
          "1. Altere o status da O.S para 'Concluída'.",
          "2. Clique em 'Imprimir Comprovante / Termo de Entrega'.",
          "3. O cliente assina o termo de garantia e entrega do equipamento.",
        ],
        dica: "O cliente pode escanear o QR Code da O.S para consultar o status pelo celular.",
      },
    ],
  },

  contratos: {
    id: "contratos",
    path: "/contratos",
    titulo: "📝 Gestão de Contratos",
    subtitulo: "Cadastro de Contratos Gerais, Prazos, Vigências e Assinaturas",
    icone: "📝",
    passos: [
      {
        icone: "📄",
        titulo: "Como Cadastrar um Contrato",
        descricao: "Arquive contratos de locação, fornecedores, terceirizados ou prestação de serviços.",
        comoFazer: [
          "1. Clique em '➕ Novo Contrato'.",
          "2. Preencha o Nome das partes (Contratante e Contratada).",
          "3. Informe a Data de Início e a Data de Término / Vigência.",
          "4. Defina o Valor Mensal e o Dia de Vencimento.",
          "5. Anexe o arquivo PDF assinado do contrato.",
          "6. Clique em 'Salvar Contrato'.",
        ],
        dica: "O sistema avisa antecipadamente quando um contrato estiver próximo de vencer.",
      },
    ],
  },

  "contrato-internet": {
    id: "contrato-internet",
    path: "/contrato-internet",
    titulo: "🌐 Contrato de Internet & Provedor",
    subtitulo: "Planos de Conexão, Clientes, Bloqueio Automático e Roteadores",
    icone: "🌐",
    passos: [
      {
        icone: "📡",
        titulo: "Gerenciamento de Assinantes de Internet",
        descricao: "Controle os pontos de internet das unidades, fazendas e clientes.",
        comoFazer: [
          "1. Visualize na tabela a velocidade contratada, IP e status de cada link.",
          "2. Clique em 'Novo Contrato Internet' para cadastrar um novo assinante ou ponto de rede.",
          "3. Acompanhe a adimplência e data de vencimento da mensalidade.",
        ],
        dica: "Links bloqueados por atraso podem ser liberados provisoriamente em 'Promessa de Pagamento'.",
      },
    ],
  },

  estoque: {
    id: "estoque",
    path: "/estoque",
    titulo: "📦 Controle de Estoque",
    subtitulo: "Produtos, Entradas e Saídas Rápidas, Código de Barras e Saldos",
    icone: "📦",
    passos: [
      {
        icone: "➕",
        titulo: "Como Cadastrar Produtos no Estoque",
        descricao: "Adicione mercadorias, peças e insumos com controle de saldo.",
        comoFazer: [
          "1. Clique no botão azul '➕ Novo Produto'.",
          "2. Digite o Código de Barras / EAN ou deixe o sistema gerar um código automático.",
          "3. Informe a Descrição completa, Categoria e Preço de Custo/Venda.",
          "4. Defina o Estoque Mínimo para que o sistema avise quando estiver acabando.",
          "5. Clique em 'Salvar Produto'.",
        ],
        dica: "Cadastre fotos do produto para facilitar a localização visual nas prateleiras.",
      },
      {
        icone: "⚡",
        titulo: "Entrada e Saída Rápida com Leitor de Código de Barras",
        descricao: "Movimente o estoque em segundos usando bipador USB ou digitação rápida.",
        comoFazer: [
          "1. Clique no botão '⚡ Entrada Rápida' ou '⚡ Saída Rápida'.",
          "2. Passe o leitor de código de barras no produto ou digite o código.",
          "3. Informe a quantidade movimentada e o motivo (compra, uso interno, transferência).",
          "4. Confirme a operação. O saldo é recalculado na hora!",
        ],
        dica: "Produtos com saldo abaixo do estoque mínimo ficam destacados em vermelho.",
      },
    ],
  },

  "consulta-produtos": {
    id: "consulta-produtos",
    path: "/consulta-produtos",
    titulo: "📷 Consulta de Produtos (Leitor de QR Code)",
    subtitulo: "Escaneamento com Câmera em Tempo Real e Busca Rápida",
    icone: "📷",
    passos: [
      {
        icone: "📹",
        titulo: "Como Ler QR Code ou Código de Barras com a Câmera",
        descricao: "Use a webcam do computador, notebook ou câmera do celular para consultar produtos.",
        comoFazer: [
          "1. Ao abrir a tela, o sistema solicitará permissão para usar a câmera do dispositivo. Clique em 'Permitir'.",
          "2. Aponte a câmera para o QR Code ou código de barras da etiqueta do produto.",
          "3. O sistema reconhecerá o código instantaneamente e abrirá a ficha completa do produto com preço e saldo!",
          "4. Se estiver sem câmera, digite o código no campo 'Consulta Manual' ou clique em 'Carregar Foto da Galeria'.",
        ],
        dica: "A leitura por câmera funciona perfeitamente em celulares Android e iPhone.",
      },
      {
        icone: "🔍",
        titulo: "Leitura de Códigos de Registro do Sistema",
        descricao: "Consulte relatórios, O.S e notas emitidas pelo sistema.",
        comoFazer: [
          "1. O leitor óptico reconhece códigos de registro como 'Unifi-2026-0001', 'OS-2026-000001', 'OC-2026-0001'.",
          "2. Ao ler o código do relatório impresso, o sistema traz todas as informações correspondentes.",
        ],
        dica: "Mantenha a etiqueta bem iluminada para leitura em menos de 1 segundo.",
      },
    ],
  },

  vendas: {
    id: "vendas",
    path: "/vendas",
    titulo: "🛒 Venda (PDV - Ponto de Venda)",
    subtitulo: "Registro de Vendas de Balcão, Formas de Pagamento e Cupom",
    icone: "🛒",
    passos: [
      {
        icone: "🛍️",
        titulo: "Como Realizar uma Venda no PDV",
        descricao: "Passe os produtos dos clientes e feche a venda com agilidade.",
        comoFazer: [
          "1. Digite o nome do produto ou bip com o leitor de código de barras para lançar no carrinho.",
          "2. Ajuste a quantidade vendida de cada item.",
          "3. Clique no botão verde 'Fechar Venda / Pagamento'.",
          "4. Selecione a forma de pagamento: Dinheiro, Pix, Cartão de Débito ou Crédito.",
          "5. Finalize a venda e imprima o comprovante / cupom para o cliente.",
        ],
        dica: "A venda baixa o estoque na mesma hora e alimenta o Fluxo de Caixa.",
      },
    ],
  },

  prevencao: {
    id: "prevencao",
    path: "/prevencao",
    titulo: "🛡️ Prevenção de Perdas & Segurança",
    subtitulo: "Registro de Ocorrências, Abordagens, Evidências e Relatórios",
    icone: "🛡️",
    passos: [
      {
        icone: "🚨",
        titulo: "Como Registrar uma Ocorrência",
        descricao: "Cadastre furtos, avarias, desacatos, quebras ou abordagens na loja.",
        comoFazer: [
          "1. Clique no botão '➕ Registrar Nova Ocorrência'.",
          "2. Escolha o Tipo de Ocorrência (Furto Tentado, Furto Consumado, Avaria, etc.).",
          "3. Informe a Filial e a data/hora exata do fato.",
          "4. Na aba 'Pessoas Envolvidas', descreva os suspeitos e funcionários que presenciaram.",
          "5. Na aba 'Produtos Envolvidos', adicione as mercadorias e valores recuperados ou perdidos.",
          "6. Anexe fotos das evidências e imagens de câmeras de segurança.",
          "7. Salve a ocorrência. O sistema gera o registro com código de segurança!",
        ],
        dica: "O relatório emitido gera um QR Code oficial para conferência e inquérito policial.",
      },
      {
        icone: "📊",
        titulo: "Relatórios de Prevenção e Indicadores",
        descricao: "Analise os índices de perdas por loja e setor.",
        comoFazer: [
          "1. Clique em '📊 Relatório de Ocorrências'.",
          "2. Filtre por período ou por filial.",
          "3. Exporte o documento consolidado para a diretoria de segurança patrimonial.",
        ],
        dica: "Mantenha o status atualizado entre 'Em Investigação', 'Boletim de Ocorrência Feito' e 'Encerrada'.",
      },
    ],
  },

  uniformes: {
    id: "uniformes",
    path: "/uniformes",
    titulo: "👔 Controle de Uniformes & EPIs",
    subtitulo: "Estoque por Setor, Entregas, Termos com Assinatura e Envio em Massa",
    icone: "👔",
    passos: [
      {
        icone: "📥",
        titulo: "1. Como Dar Entrada de Uniformes Novos",
        descricao: "Abasteça o almoxarifado de uniformes da empresa.",
        comoFazer: [
          "1. Clique no botão azul '📥 Entrada de Uniformes'.",
          "2. Selecione o Departamento / Setor (ex: Açougue, Padaria, Caixa, Limpeza).",
          "3. Escolha o Tipo de Peça (Camiseta, Calça, Bota, Avental) e o Tamanho (P, M, G, GG, 40, 42...).",
          "4. Digite a Quantidade recebida e o número da Nota de Compra.",
          "5. Confirme. O saldo de peças novas aumenta imediatamente!",
        ],
        dica: "Mantenha os tamanhos separados para facilitar a entrega correta a cada colaborador.",
      },
      {
        icone: "🤝",
        titulo: "2. Como Realizar Entrega para Funcionário (com Rascunho)",
        descricao: "Entregue o kit de uniformes e colete a assinatura do termo.",
        comoFazer: [
          "1. Clique no botão verde '🤝 Entregar Uniforme'.",
          "2. Digite o Nome do Colaborador, CPF e o Setor onde ele trabalha.",
          "3. Selecione as peças entregues e a quantidade.",
          "4. Se você precisar pausar para buscar peças, o sistema salva automaticamente como Rascunho para não perder nada!",
          "5. Quando preencher todos os campos obrigatórios, clique em 'Concluir Entrega'.",
          "6. Imprima o Termo de Responsabilidade oficial com o QR Code de registro (ex: Unifi-2026-0001) para o colaborador assinar.",
        ],
        dica: "O sistema baixa as peças do estoque novo e registra no prontuário do colaborador.",
      },
      {
        icone: "🚚",
        titulo: "3. Envio em Massa entre Filiais com Alerta Automático",
        descricao: "Transfira lotes de uniformes da matriz para as filiais de forma segura.",
        comoFazer: [
          "1. Clique em '🚚 Envio em Massa' no topo da tela.",
          "2. Selecione a Filial de Origem e a Filial de Destino (ex: Filial 4).",
          "3. Adicione os itens, tamanhos e quantidades a serem transferidos.",
          "4. O sistema gera a Nota de Envio com um Número de Envio exclusivo.",
          "5. Na tela da filial destinatária, aparecerá um alerta visual informando que há envio a caminho!",
          "6. A filial que recebe clica no alerta, digita o Número do Envio da nota para validação e, ao confirmar, todos os itens alimentam o estoque daquela filial automaticamente!",
        ],
        dica: "A integração só ocorre se o número digitado for idêntico ao da nota de envio em massa.",
      },
      {
        icone: "♻️",
        titulo: "4. Devoluções de Usados e Descarte Seguro",
        descricao: "Controle uniformes devolvidos por rescisão ou desgastados.",
        comoFazer: [
          "1. Clique em '♻️ Devolução / Descarte'.",
          "2. Registre as peças devolvidas: se estiverem em bom estado, entram como 'Usadas'.",
          "3. Se estiverem rasgadas ou sem condições de uso, registre como 'Descarte' com o motivo.",
        ],
        dica: "Gera relatórios consolidados de baixas e reposições periódicas.",
      },
    ],
  },

  agendamento: {
    id: "agendamento",
    path: "/agendamento",
    titulo: "📅 Gestão de Agendamento & Visitas Técnicas",
    subtitulo: "Calendário de Manutenções, Visitas Técnicas e Compromissos",
    icone: "📅",
    passos: [
      {
        icone: "📆",
        titulo: "Como Criar um Agendamento",
        descricao: "Organize visitas de técnicos, preventivas de equipamentos e reuniões.",
        comoFazer: [
          "1. Clique no dia desejado no calendário ou no botão '➕ Novo Agendamento'.",
          "2. Informe o Título do compromisso e a Filial/Local.",
          "3. Defina o Horário de Início e Término.",
          "4. Selecione os Técnicos ou Profissionais escalados.",
          "5. Salve o agendamento. Ele ficará visível no calendário de toda a equipe!",
        ],
        dica: "Você pode alternar a visualização entre Mês, Semana e Dia no topo do calendário.",
      },
    ],
  },

  "recursos-humanos": {
    id: "recursos-humanos",
    path: "/recursos-humanos",
    titulo: "👥 Recursos Humanos (RH)",
    subtitulo: "Gestão de Colaboradores, Setores, Cargos, Folha de Ponto e Documentos",
    icone: "👥",
    passos: [
      {
        icone: "👤",
        titulo: "Como Cadastrar e Gerenciar Colaboradores",
        descricao: "Mantenha o cadastro de todos os funcionários das filiais e fazendas atualizado.",
        comoFazer: [
          "1. Clique em '➕ Novo Colaborador'.",
          "2. Preencha Nome Completo, CPF, Data de Nascimento, Telefone e E-mail.",
          "3. Selecione a Filial / Fazenda de lotação, o Setor e o Cargo correspondente.",
          "4. Anexe os documentos admissionais (RG, Carteira de Trabalho, Contrato).",
          "5. Salve o cadastro.",
        ],
        dica: "Você pode consultar o histórico de cada colaborador, incluindo uniformes entregues e atestados.",
      },
      {
        icone: "⏰",
        titulo: "Controle de Folha de Ponto e Atestados",
        descricao: "Acompanhe a frequência, horas extras e justificativas médicas.",
        comoFazer: [
          "1. Acesse a aba 'Folha de Ponto' para visualizar as marcações diárias.",
          "2. Lance atestados médicos anexando o comprovante com CRM e dias de afastamento.",
          "3. Emita o espelho de ponto em PDF para assinatura mensal do colaborador.",
        ],
        dica: "Atestados geram comprovante oficial com código e autenticação do sistema.",
      },
    ],
  },

  usuarios: {
    id: "usuarios",
    path: "/admin/users",
    titulo: "👤 Gerenciador de Usuários & Acessos (Admin)",
    subtitulo: "Controle de Permissões, Liberação de Telas, Status e Filiais",
    icone: "👤",
    passos: [
      {
        icone: "➕",
        titulo: "Como Cadastrar um Novo Usuário",
        descricao: "Crie credenciais de acesso para funcionários e operadores do sistema.",
        comoFazer: [
          "1. Clique no botão '➕ Cadastrar Usuário' ou entre no Container da filial e clique em '➕ Novo Usuário'.",
          "2. Preencha Nome, Login (ex: nome.sobrenome), WhatsApp e E-mail.",
          "3. Selecione a Filial do usuário (Filiais 1 a 7, Filial Particular, RH ou Fazendas).",
          "4. Digite uma senha inicial e confirme.",
          "5. Clique em 'Concluir Cadastro'. O usuário já poderá acessar o sistema!",
        ],
        dica: "Nomes simples ou completos são aceitos. O login é gerado automaticamente.",
      },
      {
        icone: "🔐",
        titulo: "Como Liberar ou Bloquear Telas do Usuário",
        descricao: "Defina com precisão quais módulos o operador poderá visualizar.",
        comoFazer: [
          "1. Localize o usuário e clique no botão '📝 Editar'.",
          "2. Na seção 'Telas Liberadas', marque as caixas das telas permitidas (ex: Estoque, Uniformes, Contas).",
          "3. Telas desmarcadas ficarão invisíveis no menu e inacessíveis para o operador.",
          "4. Clique em 'Salvar Alterações'. As permissões entram em vigor imediatamente!",
        ],
        dica: "O Administrador Master possui acesso automático a todas as telas do sistema.",
      },
      {
        icone: "⚡",
        titulo: "Ativar / Inativar Usuário com Bloqueio Instantâneo",
        descricao: "Bloqueie imediatamente o acesso de colaboradores demitidos ou afastados.",
        comoFazer: [
          "1. No modal de edição do usuário, localize o botão '⚡ Status da Conta'.",
          "2. Clique para alternar entre '🟢 Ativo' e '🔴 Inativo'.",
          "3. Ao marcar como Inativo, o usuário é bloqueado na mesma hora e perde o acesso a todas as telas.",
        ],
        dica: "Para desconectar um operador que está online agora, clique em '🚫 Desconectar'.",
      },
    ],
  },

  logs: {
    id: "logs",
    path: "/admin/log",
    titulo: "📜 Logs e Auditoria do Sistema",
    subtitulo: "Rastreamento Completo de Ações, Horários e Segurança",
    icone: "📜",
    passos: [
      {
        icone: "🛡️",
        titulo: "Como Auditar as Operações do Sistema",
        descricao: "Verifique quem criou, editou ou excluiu registros no sistema.",
        comoFazer: [
          "1. Acompanhe a lista de eventos ordenada do mais recente para o mais antigo.",
          "2. Filtre por Nome do Usuário, Data ou Módulo (Contas, Estoque, O.S...).",
          "3. Clique em um registro para ver o endereço IP, navegador utilizado e dados anteriores à alteração.",
        ],
        dica: "Os logs são gravados de forma inviolável para conformidade e segurança da informação.",
      },
    ],
  },

  whatsapp: {
    id: "whatsapp",
    path: "/whatsapp",
    titulo: "💬 Central WhatsApp & Automações",
    subtitulo: "Disparos Automáticos, Notificações e Atendimento",
    icone: "💬",
    passos: [
      {
        icone: "📲",
        titulo: "Status e Conexão do Robô",
        descricao: "Monitore a integração oficial do WhatsApp conectada ao sistema.",
        comoFazer: [
          "1. Verifique se o indicador do robô consta como 'Conectado'.",
          "2. Em caso de desconexão, utilize o QR Code para parear o número oficial de atendimento.",
          "3. Acompanhe o histórico de disparos automáticos de lembretes, agendamentos e datas comemorativas.",
        ],
        dica: "Todas as mensagens enviadas aos clientes e colaboradores ficam registradas para auditoria.",
      },
    ],
  },
};

/**
 * Retorna os dados do tutorial correspondente à rota informada.
 * Se não houver tutorial específico mapeado, retorna null.
 */
export function obterTutorialPorRota(pathname) {
  if (!pathname) return null;
  const path = pathname.toLowerCase().trim();

  if (path === "/" || path === "/dashboard" || path.startsWith("/dashboard/")) {
    return TUTORIAIS_TELAS["dashboard"];
  }
  if (path === "/chamados" || path.startsWith("/chamados/")) {
    return TUTORIAIS_TELAS["chamados"];
  }
  if (path === "/contas" || path.startsWith("/contas/")) {
    return TUTORIAIS_TELAS["contas"];
  }
  if (path === "/fluxo" || path.startsWith("/fluxo/")) {
    return TUTORIAIS_TELAS["fluxo"];
  }
  if (path === "/simulador" || path.startsWith("/simulador/")) {
    return TUTORIAIS_TELAS["simulador"];
  }
  if (path === "/notas" || path.startsWith("/notas/")) {
    return TUTORIAIS_TELAS["notas"];
  }
  if (
    path === "/controle-notas" ||
    path.startsWith("/controle-notas/") ||
    path === "/controle-de-notas" ||
    path.startsWith("/controle-de-notas/")
  ) {
    return TUTORIAIS_TELAS["controle-notas"];
  }
  if (
    path === "/ordem-servico" ||
    path.startsWith("/ordem-servico/") ||
    path === "/ordens" ||
    path.startsWith("/ordens/")
  ) {
    return TUTORIAIS_TELAS["ordem-servico"];
  }
  if (path === "/contratos" || path.startsWith("/contratos/")) {
    return TUTORIAIS_TELAS["contratos"];
  }
  if (path === "/contrato-internet" || path.startsWith("/contrato-internet/")) {
    return TUTORIAIS_TELAS["contrato-internet"];
  }
  if (path === "/estoque" || path.startsWith("/estoque/")) {
    return TUTORIAIS_TELAS["estoque"];
  }
  if (path === "/consulta-produtos" || path.startsWith("/consulta-produtos/")) {
    return TUTORIAIS_TELAS["consulta-produtos"];
  }
  if (
    path === "/vendas" ||
    path.startsWith("/vendas/") ||
    path === "/pdv" ||
    path.startsWith("/pdv/")
  ) {
    return TUTORIAIS_TELAS["vendas"];
  }
  if (path === "/prevencao" || path.startsWith("/prevencao/")) {
    return TUTORIAIS_TELAS["prevencao"];
  }
  if (path === "/uniformes" || path.startsWith("/uniformes/")) {
    return TUTORIAIS_TELAS["uniformes"];
  }
  if (path === "/agendamento" || path.startsWith("/agendamento/")) {
    return TUTORIAIS_TELAS["agendamento"];
  }
  if (
    path === "/recursos-humanos" ||
    path.startsWith("/recursos-humanos/") ||
    path === "/rh" ||
    path.startsWith("/rh/")
  ) {
    return TUTORIAIS_TELAS["recursos-humanos"];
  }
  if (path === "/whatsapp" || path.startsWith("/whatsapp/")) {
    return TUTORIAIS_TELAS["whatsapp"];
  }
  if (path === "/admin/users" || path.startsWith("/admin/users/")) {
    return TUTORIAIS_TELAS["usuarios"];
  }
  if (path === "/admin/log" || path.startsWith("/admin/log/")) {
    return TUTORIAIS_TELAS["logs"];
  }

  return null;
}

