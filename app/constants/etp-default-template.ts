import { ETP_INSTITUTIONAL_DEFAULTS } from '~/constants/etp-sections'

export interface EtpTemplateVariable {
  token: string
  label: string
  description: string
}

export const ETP_TEMPLATE_VARIABLES: EtpTemplateVariable[] = [
  {
    token: '{{numero_contratacao}}',
    label: 'Nº da Contratação',
    description: 'Número da disputa, processo interno ou nº do ETP',
  },
  {
    token: '{{informacao_numero}}',
    label: 'Informação nº',
    description: 'Número da Informação preenchido pelo usuário no ETP',
  },
  {
    token: '{{processo_sei}}',
    label: 'Processo SEI',
    description: 'Número do Processo SEI cadastrado na demanda',
  },
  {
    token: '{{tipo_material}}',
    label: 'Tipo de Material',
    description: '"materiais de consumo" ou "materiais permanentes"',
  },
  {
    token: '{{tipo_material_titulo}}',
    label: 'Tipo de Material (Título)',
    description: '"Material de Consumo" ou "Material Permanente"',
  },
  {
    token: '{{valor_total}}',
    label: 'Valor Total',
    description: 'Valor global estimado formatado (sem "R$")',
  },
  {
    token: '{{valor_extenso}}',
    label: 'Valor por Extenso',
    description: 'Valor global estimado escrito por extenso',
  },
  {
    token: '{{id_pca}}',
    label: 'ID do PCA',
    description: 'ID do PCA no PNCP cadastrado na demanda',
  },
  {
    token: '{{data_pca}}',
    label: 'Data de Publicação PCA',
    description: 'Data de publicação no PNCP informada pelo usuário no ETP',
  },
  {
    token: '{{ptres}}',
    label: 'PTRES',
    description: 'Código PTRES da demanda (ou padrão por tipo)',
  },
  {
    token: '{{natureza_despesa}}',
    label: 'Natureza da Despesa',
    description: 'Naturezas de despesa dos produtos da demanda',
  },
  {
    token: '{{nota_reserva}}',
    label: 'Nota de Reserva',
    description: 'Número da Nota de Reserva cadastrada na demanda',
  },
  {
    token: '{{responsaveis}}',
    label: 'Responsáveis',
    description: 'Texto de responsáveis informado pelo usuário no ETP',
  },
]

export const DEFAULT_ETP_SECTION_TEMPLATES: Record<string, string> = {
  basic_info: 'Número da contratação: {{numero_contratacao}}',

  necessity_description: [
    'A presente demanda, formalizada pela unidade requisitante por meio da Informação nº {{informacao_numero}} (Processo SEI nº {{processo_sei}}), visa à aquisição dos {{tipo_material}} detalhados na Tabela 1 (Seção 07) deste Estudo Técnico Preliminar. A contratação fundamenta-se no interesse público disposto no art. 18, § 1º, inciso I, da Lei Federal nº 14.133/2021 e no art. 5º, inciso I, do Decreto Estadual nº 68.017/2023, constituindo condição indispensável para a continuidade ininterrupta das atividades de polícia judiciária e para a formalização regular dos atos administrativos e cartorários no âmbito da Delegacia Seccional de Polícia de São Joaquim da Barra e de suas unidades policiais subordinadas.',
    'Trata-se de contratação direta por dispensa de licitação em razão do valor, com fulcro no art. 75, inciso II, da Lei Federal nº 14.133/2021, a ser processada pelo rito eletrônico com fase de disputa (lances) por meio do sistema Compras.gov.br. Em observância aos princípios da eficiência, economicidade e ampla competitividade, o dimensionamento das quantidades baseou-se no histórico de consumo institucional das unidades. Complementarmente, a prospecção de mercado e os parâmetros de custo foram pautados em dados técnicos de contratações públicas similares extraídos do Compras.gov.br/PNCP e em consultas ao mercado de varejo nacional (sítios eletrônicos especializados e de amplo domínio), em conformidade com o art. 23, § 1º, da Lei Federal nº 14.133/2021 e com o Decreto Estadual nº 67.888/2023, garantindo que o valor referencial reflita fielmente as condições vigentes de mercado e atenda plenamente ao serviço público sem solução de continuidade.',
  ].join('\n\n'),

  requesting_area: ETP_INSTITUTIONAL_DEFAULTS.requestingArea,

  contracting_requirements: [
    'Em atendimento ao art. 18, § 1º, inciso III, da Lei Federal nº 14.133/2021 e ao art. 5º, inciso II, do Decreto Estadual nº 68.017/2023, os materiais a serem adquiridos caracterizam-se como bens comuns, cujos padrões de desempenho e qualidade são definidos de forma objetiva neste estudo e no Termo de Referência, por meio de especificações usuais de mercado. Declara-se, expressamente, que nenhum dos itens se enquadra na categoria de bem de luxo, nos termos dos arts. 2º e 3º do Decreto Estadual nº 67.985/2023.',
    'O fornecimento deverá observar estritamente as especificações técnicas, os padrões de acondicionamento, as marcas de referência quando cabível e as unidades de medida padronizadas no Termo de Referência. Tais parâmetros foram dimensionados para otimizar o recebimento, o controle de estoque, o armazenamento e a distribuição logística entre a Delegacia Seccional e suas unidades operacionais subordinadas.',
    'Quanto aos critérios de sustentabilidade ambiental, em consonância com o art. 5º da Lei Federal nº 14.133/2021, os bens e seus respectivos invólucros deverão observar as normas técnicas vigentes e as diretrizes de menor impacto ambiental, priorizando embalagens recicláveis, redução do uso de plásticos descartáveis no empacotamento secundário e estrita conformidade com os regulamentos de descarte e segurança emitidos pelos órgãos competentes (como ABNT e Inmetro), sem prejuízo de outras exigências detalhadas no Termo de Referência.',
  ].join('\n\n'),

  market_survey: [
    'Em conformidade com o art. 18, § 1º, inciso V, da Lei Federal nº 14.133/2021 e com o art. 5º, inciso III, do Decreto Estadual nº 68.017/2023, procedeu-se à análise das soluções disponíveis no mercado aptas a suprir a necessidade institucional. Por se tratar de materiais de consumo padronizados e de uso rotineiro, não se identificaram soluções tecnológicas inovadoras, modelos de locação ou comodato economicamente viáveis ou alternativos que superassem as vantagens da aquisição direta e definitiva dos bens.',
    'Constatou-se ampla competitividade e elevada disponibilidade de fornecedores no mercado nacional, aptos a atender às especificações e padrões logísticos exigidos pela Administração. Foram analisadas contratações públicas similares de outros órgãos estaduais e federais, considerando aspectos de escala e as particularidades de entrega regionalizada na sede da Delegacia Seccional, conforme prevê o art. 2º do Decreto Estadual nº 67.888/2023.',
    'Para a prospecção dos valores de referência e análise da viabilidade econômica, foram adotados os parâmetros do art. 3º, incisos I e IV, do Decreto Estadual nº 67.888/2023, combinando consultas ao Painel de Preços / Compras.gov.br com pesquisas diretas no mercado de varejo nacional (comércio eletrônico de amplo domínio). Consideraram-se dados de contratações formalizadas no período de até 12 (doze) meses anteriores à pesquisa, priorizando-se o cenário mais recente e fidedigno.',
    'Para a apuração do valor estimado, adotou-se a mediana dos preços coletados, metodologia respaldada pelo art. 4º do referido decreto estadual. A utilização da mediana mitiga distorções ocasionadas por eventuais valores atípicos ou discrepantes (outliers), refletindo com maior precisão o ponto de equilíbrio do mercado competitivo e assegurando parâmetros justos para a fase de lances da dispensa eletrônica.',
  ].join('\n\n'),

  solution_description: [
    'Em atendimento ao disposto no art. 18, § 1º, inciso VII, da Lei Federal nº 14.133/2021 e no art. 5º, inciso IV, do Decreto Estadual nº 68.017/2023, a solução identificada como mais eficiente e econômica consiste na aquisição de {{tipo_material}} com entrega imediata e em parcela única (integral), diretamente na sede da Delegacia Seccional de Polícia de São Joaquim da Barra.',
    'A solução compreende o ciclo completo de fornecimento, incluindo:',
    '1. Fornecimento e Transporte: entrega dos bens devidamente acondicionados em suas embalagens originais, lacradas e padronizadas, com frete e descarga sob inteira responsabilidade da contratada;',
    '2. Validade e Qualidade: exigência de prazo mínimo de validade/garantia de 12 (doze) meses, contados a partir da data do recebimento provisório (para os itens perecíveis ou sujeitos a degradação temporal), assegurando tempo hábil para consumo sem risco de obsolescência ou perda de material no estoque;',
    '3. Recebimento e Fiscalização: conferência em duas etapas (recebimento provisório para verificação de quantidade e integridade física, e recebimento definitivo após conferência técnica de conformidade com as especificações do Termo de Referência);',
    '4. Garantia e Substituição: obrigação do fornecedor de substituir, às suas expensas e no prazo fixado no Termo de Referência, qualquer item entregue com defeito, vício oculto, prazo de validade inferior ao exigido ou divergência quanto às especificações pactuadas.',
    'Por se tratar de materiais comuns, a solução dispensa serviços pós-venda complexos, assistência técnica contínua ou treinamento de servidores, exaurindo-se a obrigação da contratada com a entrega regular e a aceitação definitiva dos bens.',
  ].join('\n\n'),

  quantities_estimation:
    'Em atendimento ao art. 18, § 1º, inciso IV, da Lei Federal nº 14.133/2021 e ao art. 5º, inciso V, do Decreto Estadual nº 68.017/2023, as especificações técnicas, os códigos de catálogo (CATMAT/Siasg), as unidades de fornecimento e os quantitativos demandados encontram-se consolidados na Tabela 1 a seguir:',

  quantities_estimation__after_table: [
    'A estimativa das quantidades tomou por base a memória de cálculo constante do levantamento técnico formalizado pela unidade requisitante na Informação nº {{informacao_numero}} (Processo SEI nº {{processo_sei}}), pautada no consumo médio histórico e na projeção de demanda da Delegacia Seccional de Polícia e de suas unidades subordinadas para o período de suprimento planejado.',
    'O dimensionamento estabelecido assegura o abastecimento regular indispensável às rotinas de polícia judiciária e aos serviços cartorários, observando rigorosamente a capacidade física de armazenamento das dependências locais. Com isso, previne-se tanto o desabastecimento das atividades essenciais quanto a sobrecarga de almoxarifado, a imobilização desnecessária de capital público e o risco de deterioração ou perda de validade dos materiais.',
  ].join('\n\n'),

  value_estimation: [
    'Em atendimento ao art. 18, § 1º, inciso VI, da Lei Federal nº 14.133/2021 e ao art. 5º, inciso VI, do Decreto Estadual nº 68.017/2023, o valor global estimado para a presente contratação é de R$ {{valor_total}} ({{valor_extenso}}).',
    'O preço de referência de cada item resultou da composição de custos unitários pautada na mediana dos valores obtidos, atendendo rigorosamente ao disposto nos arts. 3º (incisos I e IV) e 4º do Decreto Estadual nº 67.888/2023. A cesta de preços combinou dados técnicos de contratações públicas extraídos do sistema Compras.gov.br/PNCP e consultas diretas ao mercado de varejo nacional de amplo domínio, garantindo que o parâmetro reflita fielmente as condições vigentes e assegure a vantajosidade para a fase de lances.',
  ].join('\n\n'),

  value_estimation__after_table:
    'Ressalta-se que a presente despesa não configura fracionamento ilegal de contratação, em estrita observância ao art. 75, inciso II e § 1º, da Lei Federal nº 14.133/2021. O montante estimado, somado a todas as contratações diretas realizadas pela Unidade Gestora para objetos de mesma natureza (mesma classe/ramo de atividade) no presente exercício financeiro, mantém-se rigorosamente dentro do limite legalmente autorizado para dispensa de licitação em razão do valor, conforme demonstrado no controle orçamentário constante da Tabela 2 a seguir:',

  parceling_justification: [
    'Em atendimento ao art. 18, § 1º, inciso VIII, art. 40, inciso V, alínea "b", e art. 47, inciso II, da Lei Federal nº 14.133/2021, bem como ao art. 5º, inciso VII, do Decreto Estadual nº 68.017/2023, adotou-se o parcelamento do objeto, definindo-se como critério de julgamento o menor preço por item.',
    'A divisibilidade da demanda justifica-se pela natureza individualizada e autônoma dos materiais pretendidos, cuja aquisição fracionada em itens independentes não acarreta prejuízo à integridade do conjunto nem acarreta deseconomia de escala. A medida encontra consonância com a jurisprudência consolidada na Súmula nº 247 do Tribunal de Contas da União (TCU):',
    '"É obrigatória a admissão da adjudicação por item e não por preço global, nos editais das licitações para a contratação de obras, serviços, compras e alienações, cujo objeto seja divisível, desde que não haja prejuízo para o conjunto ou complexo ou perda de economia de escala, tendo em vista o objetivo de propiciar a ampla participação de licitantes que, embora não dispondo de capacidade para a execução, fornecimento ou aquisição da totalidade do objeto, possam fazê-lo com relação a itens ou unidades autônomas, devendo as exigências de habilitação adequar-se a essa divisibilidade."',
    'Ademais, a adjudicação por item no procedimento de dispensa eletrônica com lances via Compras.gov.br amplia significativamente a competitividade, facilitando o acesso e a participação de microempresas e empresas de pequeno porte (ME/EPP) do comércio regional e nacional, permitindo à Administração Pública obter a proposta economicamente mais vantajosa para cada item licitado.',
  ].join('\n\n'),

  related_contracts: [
    'Em atendimento ao art. 18, § 1º, inciso XI, da Lei Federal nº 14.133/2021 e ao art. 5º, inciso VIII, do Decreto Estadual nº 68.017/2023, declara-se que não há contratações correlatas nem interdependentes vinculadas à presente demanda no âmbito da Delegacia Seccional de Polícia de São Joaquim da Barra.',
    'Os materiais a serem adquiridos possuem aplicação direta e imediata, com funcionamento e utilização autônomos, não exigindo a realização de obras, reformas, instalações acessórias, licenciamentos de sistemas ou contratação concomitante de serviços de suporte técnico para a sua plena fruição operacional.',
  ].join('\n\n'),

  planning_alignment: [
    'Em atendimento ao art. 18, § 1º, inciso II, da Lei Federal nº 14.133/2021 e ao art. 5º, inciso IX, do Decreto Estadual nº 68.017/2023, declara-se que a presente demanda encontra-se devidamente contemplada e alinhada ao Plano de Contratações Anual (PCA) vigente desta Unidade Gestora, garantindo a integração entre o planejamento orçamentário e as necessidades operacionais de suprimento.',
    'A contratação guarda estrita consonância com os dados cadastrados e divulgados no Portal Nacional de Contratações Públicas (PNCP), conforme as seguintes informações de identificação:',
    '• ID do PCA no PNCP: {{id_pca}}',
    '• Data de publicação no PNCP: {{data_pca}}',
    `• Unidade / Município: ${ETP_INSTITUTIONAL_DEFAULTS.municipality}`,
    `• Sistema de Origem: ${ETP_INSTITUTIONAL_DEFAULTS.originSystem}`,
    'Demonstra-se, assim, que a aquisição decorre de planejamento prévio e estruturado, inexistindo improvisação ou descontinuidade nas aquisições indispensáveis ao regular funcionamento das atividades de polícia judiciária e dos serviços cartorários.',
  ].join('\n\n'),

  expected_benefits: [
    'Em atendimento ao art. 18, § 1º, inciso IX, da Lei Federal nº 14.133/2021 e ao art. 5º, inciso X, do Decreto Estadual nº 68.017/2023, a presente contratação visa à concretização dos seguintes resultados e benefícios para a Administração Pública:',
    '• Continuidade dos Serviços Públicos e Eficiência Operacional: assegurar o suprimento tempestivo e regular de insumos indispensáveis ao funcionamento diário da Unidade Gestora e de suas unidades subordinadas, eliminando o risco de desabastecimento ou paralisação de rotinas administrativas e operacionais;',
    '• Economicidade e Eficiência no Gasto Público: obtenção da melhor proposta financeira por meio de ampla disputa eletrônica, conjugada ao parcelamento por itens, garantindo preços vantajosos e compatíveis com a realidade do mercado;',
    '• Padronização e Qualidade dos Bens: fornecimento de itens que atendem de forma estrita às especificações usuais de mercado e aos parâmetros técnicos oficiais vigentes, prevenindo a aquisição de materiais com desempenho insatisfatório ou vida útil comprometida;',
    '• Otimização Logística e Gestão de Estoques: recebimento programado e dimensionado de acordo com o histórico real de consumo e a capacidade de armazenagem local, reduzindo custos operacionais de controle, imobilização desnecessária de capital e perdas por deterioração ou expiração de validade;',
    '• Atendimento ao Interesse Público: garantia de suporte logístico adequado para que as equipes técnicas executem suas atribuições institucionais com celeridade, segurança e presteza no atendimento à sociedade.',
  ].join('\n\n'),

  administration_actions: [
    'Em atendimento ao art. 18, § 1º, inciso X, da Lei Federal nº 14.133/2021 e ao art. 5º, inciso XI, do Decreto Estadual nº 68.017/2023, declara-se que não há necessidade de providências complexas ou adaptações prévias à formalização da contratação ou à execução do objeto.',
    'Por se tratar de aquisição de bens comuns com entrega imediata e integral:',
    '1. Adequação de Infraestrutura e Licenças: inexiste a necessidade de obras, reformas, intervenções prediais, adequações de redes lógicas/elétricas ou obtenção de licenças, outorgas e alvarás para o recebimento e uso dos materiais;',
    '2. Instrumentalização Contratual: nos termos do art. 95, incisos I e II, da Lei Federal nº 14.133/2021, o termo de contrato será substituído por Nota de Empenho de Despesa, formalizada no Sistema Integrado de Administração Financeira para Estados e Municípios (SIAFEM/SP);',
    '3. Gestão e Fiscalização: dispensa-se a capacitação técnica específica de pessoal, uma vez que a Unidade Gestora dispõe de servidores habilitados para os atos ordinários de conferência física, recebimento provisório/definitivo e ateste fiscal, limitando-se as providências prévias à designação formal do responsável pelo recebimento e à prévia disponibilização do espaço físico no almoxarifado/depósito local.',
  ].join('\n\n'),

  environmental_impacts: [
    'Em atendimento ao art. 18, § 1º, inciso XII, da Lei Federal nº 14.133/2021 e ao art. 5º, inciso XII, do Decreto Estadual nº 68.017/2023, procedeu-se à identificação dos potenciais impactos ambientais decorrentes do fornecimento dos materiais e à definição das respectivas medidas mitigadoras.',
    'Por se tratar de aquisição de bens comuns padronizados de entrega imediata, os riscos ambientais identificados são de baixo impacto, concentrando-se fundamentalmente no transporte e no descarte de invólucros. As medidas de mitigação vinculam-se à Política Estadual de Resíduos Sólidos (Lei Estadual nº 12.300/2006) e à Política Estadual de Mudanças Climáticas (Lei Estadual nº 13.798/2009), nos seguintes termos:',
    '1. Geração de Resíduos Sólidos de Embalagens: Impacto: geração de resíduos pós-entrega (caixas de papelão, fitas adesivas, plásticos e invólucros secundários); Mitigação: exigência de que os bens sejam fornecidos com o estritamente necessário para garantir sua integridade física durante o transporte, priorizando-se o uso de materiais recicláveis ou reutilizáveis, cabendo à Unidade Gestora destinar os descartes resultantes da abertura de volumes para programas de coleta seletiva e reciclagem locais;',
    '2. Emissão de Poluentes Atmosféricos e Pegada de Carbono: Impacto: emissão de gases de efeito estufa e queima de combustíveis fósseis no deslocamento logístico até a sede da Seccional; Mitigação: entrega realizada em parcela única (integral), evitando viagens fracionadas e otimizando a malha de distribuição do contratado;',
    '3. Conformidade Técnica dos Produtos: Impacto: aquisição de insumos químicos, poliméricos ou descartáveis que contenham substâncias nocivas à saúde humana ou ao meio ambiente; Mitigação: observância às normas técnicas brasileiras vigentes (ABNT e portarias do Inmetro), assegurando que os itens atendam aos padrões oficiais de atoxidade, segurança sanitária e sustentabilidade ambiental.',
  ].join('\n\n'),

  viability_declaration: [
    'Em atendimento ao disposto no art. 18, § 1º, inciso XIII, da Lei Federal nº 14.133/2021 e no art. 5º, inciso XIII, do Decreto Estadual nº 68.017/2023, a Equipe de Planejamento da Contratação declara técnica, operacional e economicamente viável a presente aquisição, com fundamento no conjunto de elementos, levantamentos e justificativas coligidos neste Estudo Técnico Preliminar.',
    'A seleção do fornecedor pautar-se-á pela contratação direta por dispensa de licitação em razão do valor, fundamentada no art. 75, inciso II, da Lei Federal nº 14.133/2021, demonstrando-se que o valor referencial global apurado encontra-se rigorosamente dentro dos limites legais permitidos e não configura fracionamento indevido de despesa.',
    'O procedimento observará o rito da dispensa eletrônica com fase de disputa (lances) por meio do sistema Compras.gov.br, em estrita consonância com os artigos 1º, § 1º, e 8º do Decreto Estadual nº 68.304/2024, assegurando ampla publicidade, transparência e isonomia entre os participantes.',
    `No que tange ao suporte orçamentário-financeiro, atesta-se a disponibilidade de recursos para suportar a integralidade da despesa no presente exercício, onerando a U.G.E. ${ETP_INSTITUTIONAL_DEFAULTS.ugeCode} (Delegacia Seccional de Polícia de São Joaquim da Barra), PTRES {{ptres}} (Polícia Judiciária – {{tipo_material_titulo}}), Natureza da Despesa {{natureza_despesa}}, conforme formalizado na Nota de Reserva nº {{nota_reserva}} encartada aos autos deste processo administrativo.`,
    'Diante do exposto, considera-se a demanda plenamente madura, motivada e apta ao regular prosseguimento das etapas subsequentes da fase preparatória, com a remessa dos autos para elaboração/consolidação do Termo de Referência e deliberação da Autoridade Competente.',
  ].join('\n\n'),

  responsibles: '{{responsaveis}}',
}
