export type EtpSectionSourceType = 'static' | 'demand_data' | 'user_input' | 'hybrid'

export interface EtpSectionDefinition {
  number: number
  key: string
  title: string
  sourceType: EtpSectionSourceType
  requiredFields?: Array<'information_number' | 'pca_publication_date' | 'responsibles_text'>
  description: string
}

export const ETP_INSTITUTIONAL_DEFAULTS = {
  requestingArea: 'Setor de Almoxarifado',
  municipality: 'Delegacia Seccional de Polícia de São Joaquim da Barra / SP',
  originSystem: 'Compras.gov.br',
  ugeCode: '180297',
} as const

export const ETP_SECTION_STATUS_OPTIONS = [
  { title: 'Rascunho', value: 'draft' },
  { title: 'Finalizado', value: 'completed' },
] as const

export const ETP_SECTIONS: EtpSectionDefinition[] = [
  {
    number: 1,
    key: 'basic_info',
    title: '01 - Informações Básicas',
    sourceType: 'demand_data',
    description: 'Recupera o número da contratação / processo da demanda.',
  },
  {
    number: 2,
    key: 'necessity_description',
    title: '02 - Descrição da Necessidade',
    sourceType: 'hybrid',
    requiredFields: ['information_number'],
    description:
      'Combina o número da Informação (usuário) com Processo SEI e tipo de material da demanda.',
  },
  {
    number: 3,
    key: 'requesting_area',
    title: '03 - Área Requisitante',
    sourceType: 'static',
    description: 'Setor de Almoxarifado (fixo).',
  },
  {
    number: 4,
    key: 'contracting_requirements',
    title: '04 - Descrição dos Requisitos da Contratação',
    sourceType: 'static',
    description:
      'Texto padrão institucional sobre bens comuns, vedação a bens de luxo e sustentabilidade.',
  },
  {
    number: 5,
    key: 'market_survey',
    title: '05 - Levantamento de Mercado',
    sourceType: 'static',
    description: 'Texto padrão institucional sobre pesquisa de preços e adoção da mediana.',
  },
  {
    number: 6,
    key: 'solution_description',
    title: '06 - Descrição da Solução como um Todo',
    sourceType: 'demand_data',
    description:
      'Texto padrão adaptado automaticamente ao tipo da demanda (consumo ou permanente).',
  },
  {
    number: 7,
    key: 'quantities_estimation',
    title: '07 - Estimativa das Quantidades a Serem Contratadas',
    sourceType: 'hybrid',
    requiredFields: ['information_number'],
    description:
      'Gera automaticamente a Tabela 1 com itens, CATMAT, unidades e quantidades da demanda.',
  },
  {
    number: 8,
    key: 'value_estimation',
    title: '08 - Estimativa do Valor da Contratação',
    sourceType: 'demand_data',
    description:
      'Calcula o valor global (com extenso) e gera a Tabela 2 de controle de limite por classe.',
  },
  {
    number: 9,
    key: 'parceling_justification',
    title: '09 - Justificativa para o Parcelamento ou Não da Solução',
    sourceType: 'static',
    description: 'Texto padrão sobre adjudicação por item e Súmula nº 247 do TCU.',
  },
  {
    number: 10,
    key: 'related_contracts',
    title: '10 - Contratações Correlatas e/ou Interdependentes',
    sourceType: 'static',
    description:
      'Declaração padrão de inexistência de contratações correlatas ou interdependentes.',
  },
  {
    number: 11,
    key: 'planning_alignment',
    title: '11 - Alinhamento entre a Contratação e o Planejamento',
    sourceType: 'hybrid',
    requiredFields: ['pca_publication_date'],
    description: 'Recupera ID do PCA da demanda e solicita a data de publicação no PNCP.',
  },
  {
    number: 12,
    key: 'expected_benefits',
    title: '12 - Resultados e Benefícios a Serem Alcançados com a Contratação',
    sourceType: 'static',
    description: 'Texto padrão institucional com os resultados esperados.',
  },
  {
    number: 13,
    key: 'administration_actions',
    title: '13 - Providências a Serem Adotadas pela Administração',
    sourceType: 'static',
    description:
      'Texto padrão sobre dispensa de adaptações prévias e substituição por Nota de Empenho.',
  },
  {
    number: 14,
    key: 'environmental_impacts',
    title: '14 - Possíveis Impactos Ambientais e Medidas Mitigadoras',
    sourceType: 'static',
    description: 'Texto padrão sobre resíduos de embalagens, logística e conformidade técnica.',
  },
  {
    number: 15,
    key: 'viability_declaration',
    title: '15 - Declaração de Viabilidade da Contratação',
    sourceType: 'demand_data',
    description:
      'Declaração de viabilidade preenchida com PTRES, Natureza de Despesa e Nota de Reserva.',
  },
  {
    number: 16,
    key: 'responsibles',
    title: '16 - Responsáveis',
    sourceType: 'user_input',
    requiredFields: ['responsibles_text'],
    description:
      'Campo de texto livre para identificação dos responsáveis pela equipe de planejamento.',
  },
]
