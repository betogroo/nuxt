export type TrSectionSourceType = 'static' | 'demand_data' | 'user_input' | 'hybrid'

export interface TrSectionDefinition {
  number: number
  key: string
  title: string
  sourceType: TrSectionSourceType
  description: string
}

export const TR_INSTITUTIONAL_DEFAULTS = {
  organUnit: 'Delegacia Seccional de Polícia de São Joaquim da Barra/SP',
  ugeCode: '180297',
  managementUnit: '00001 / 180297 (Delegacia Seccional de Polícia de São Joaquim da Barra)',
  defaultFundingSource: '150010001',
  municipality: 'São Joaquim da Barra/SP',
} as const

export const TR_SECTIONS: TrSectionDefinition[] = [
  {
    number: 1,
    key: 'general_conditions',
    title: '1. Condições gerais da contratação',
    sourceType: 'hybrid',
    description:
      'Gera automaticamente a tabela de itens (CATMAT, descrição, unidade, quantidade, preços) e prazo de vigência.',
  },
  {
    number: 2,
    key: 'necessity_foundation',
    title: '2. Fundamentação e descrição da necessidade da contratação',
    sourceType: 'hybrid',
    description: 'Referência ao ETP e detalhamento do Plano de Contratações Anual (PCA/PNCP).',
  },
  {
    number: 3,
    key: 'solution_description',
    title:
      '3. Descrição da solução como um todo considerado o ciclo de vida do objeto e especificação do produto',
    sourceType: 'static',
    description:
      'Remissão ao ETP conforme art. 6º, inciso III, do Decreto Estadual nº 68.185/2023.',
  },
  {
    number: 4,
    key: 'contracting_requirements',
    title: '4. Requisitos da contratação',
    sourceType: 'static',
    description: 'Sustentabilidade, conformidade, embalagem/transporte e garantia da contratação.',
  },
  {
    number: 5,
    key: 'execution_model',
    title: '5. Modelo de execução do objeto',
    sourceType: 'static',
    description:
      'Condições de entrega, prazos, validade e garantia/substituição de bens com vício.',
  },
  {
    number: 6,
    key: 'contract_management',
    title: '6. Modelo de gestão do contrato',
    sourceType: 'static',
    description: 'Fiscalização técnica, administrativa e atribuições do gestor da contratação.',
  },
  {
    number: 7,
    key: 'measurement_and_payment',
    title: '7. Critérios de medição e de pagamento',
    sourceType: 'static',
    description: 'Recebimento provisório/definitivo, liquidação, prazos e forma de pagamento.',
  },
  {
    number: 8,
    key: 'supplier_selection',
    title: '8. Forma e critérios de seleção do fornecedor e forma de fornecimento',
    sourceType: 'static',
    description:
      'Dispensa eletrônica (menor preço por item), cadastros de impedimentos e habilitação simplificada.',
  },
  {
    number: 9,
    key: 'value_estimation',
    title: '9. Estimativas do valor da contratação',
    sourceType: 'demand_data',
    description: 'Valor estimado total (com extenso) calculado a partir dos itens da demanda.',
  },
  {
    number: 10,
    key: 'budget_adequacy',
    title: '10. Adequação orçamentária',
    sourceType: 'hybrid',
    description:
      'Dotação orçamentária com Programa de Trabalho, PTRES, Naturezas de Despesa, Classes e Nota de Reserva.',
  },
  {
    number: 11,
    key: 'signatures',
    title: 'Encerramento e Assinaturas',
    sourceType: 'user_input',
    description:
      'Local/data por extenso, servidor responsável pela elaboração e autoridade competente.',
  },
]
