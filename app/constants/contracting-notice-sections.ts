export type ContractingNoticeSectionSourceType = 'static' | 'demand_data' | 'user_input' | 'hybrid'

export interface ContractingNoticeSectionDefinition {
  number: number
  key: string
  title: string
  sourceType: ContractingNoticeSectionSourceType
  description: string
}

export const CONTRACTING_NOTICE_INSTITUTIONAL_DEFAULTS = {
  organUnit: 'Delegacia Seccional de Polícia de São Joaquim da Barra',
  organUnitFull: '180297 – Delegacia Seccional de Polícia de São Joaquim da Barra',
  ugeCode: '180297',
  address: 'Rua Marechal Deodoro, nº 230, Centro, São Joaquim da Barra/SP, CEP 14.600-059',
  municipality: 'São Joaquim da Barra/SP',
  portalUrl: 'https://www.gov.br/compras',
  portalDisplay: 'https://www.gov.br/compras (Portal de Compras do Governo Federal)',
  judgmentCriterion: 'Menor Preço por Item',
  executionRegime: 'Fornecimento com Entrega Imediata (Remessa Única)',
  realizationForm: 'Procedimento Eletrônico com Disputa via Compras.gov.br',
  applicableLegislation:
    'Lei Federal nº 14.133/2021, Decreto Estadual nº 68.304/2024, Decreto Estadual nº 68.185/2023, Decreto Estadual nº 67.985/2023, Decreto Estadual nº 67.608/2023 e Decreto Estadual nº 68.220/2023',
  contractualInstrument:
    'Substituição de Contrato por Nota de Empenho (art. 95, I e II, Lei nº 14.133/2021)',
} as const

export const ME_EPP_PREFERENCE_OPTIONS = [
  {
    title: 'SIM – Exclusivo ME/EPP (Art. 48, I, da LC nº 123/2006)',
    value: 'SIM – Exclusivo ME/EPP (Art. 48, I, da LC nº 123/2006)',
  },
  {
    title: 'PARCIAL – Cota Reservada / Ampla Concorrência (Art. 48, III, da LC nº 123/2006)',
    value: 'PARCIAL – Cota Reservada / Ampla Concorrência (Art. 48, III, da LC nº 123/2006)',
  },
  {
    title: 'NÃO – Ampla Concorrência',
    value: 'NÃO – Ampla Concorrência',
  },
] as const

export const CONTRACTING_NOTICE_SECTIONS: ContractingNoticeSectionDefinition[] = [
  {
    number: 0,
    key: 'general_info',
    title: 'Quadro Informativo Geral e Preâmbulo',
    sourceType: 'hybrid',
    description:
      'Gera automaticamente o Quadro Informativo Geral (valor estimado, sessão pública, horário de lances, preferência ME/EPP) e o preâmbulo oficial.',
  },
  {
    number: 1,
    key: 'object_description',
    title: '1. Objeto da Contratação Direta',
    sourceType: 'demand_data',
    description:
      'Definição do objeto, autonomia dos itens, critério de julgamento (Menor Preço por Item) e enquadramento como bem comum.',
  },
  {
    number: 2,
    key: 'price_registration',
    title: '2. Registro de Preços',
    sourceType: 'static',
    description: 'Inaplicabilidade do Sistema de Registro de Preços para entrega imediata.',
  },
  {
    number: 3,
    key: 'participation',
    title: '3. Participação na Dispensa Eletrônica',
    sourceType: 'hybrid',
    description:
      'Regras do Compras.gov.br, tratamento favorecido ME/EPP, vedações do art. 14 da Lei nº 14.133/2021, consórcios e cooperativas.',
  },
  {
    number: 4,
    key: 'initial_proposal',
    title: '4. Ingresso na Dispensa Eletrônica e Cadastramento da Proposta Inicial',
    sourceType: 'static',
    description:
      'Requisitos da proposta inicial, validade mínima de 60 dias e declarações eletrônicas obrigatórias.',
  },
  {
    number: 5,
    key: 'bidding_phase',
    title: '5. Fase de Lances',
    sourceType: 'demand_data',
    description:
      'Regras da disputa eletrônica, lance por valor unitário, tabela automática de intervalos mínimos entre lances por item (monetário ou percentual) e encerramento automático.',
  },
  {
    number: 6,
    key: 'proposal_judgment',
    title: '6. Julgamento e Aceitação das Propostas',
    sourceType: 'hybrid',
    description:
      'Negociação, consulta aos cadastros impeditivos (SICAF, CEIS, CNEP, CNCIAI, e-Sanções, TCE-SP, CADIN), desclassificação e cláusula facultativa de amostras.',
  },
  {
    number: 7,
    key: 'qualification',
    title: '7. Habilitação',
    sourceType: 'hybrid',
    description:
      'Rito de habilitação simplificada para entrega imediata (art. 18, I, do Decreto Estadual nº 68.304/2024) e prazo de envio complementar.',
  },
  {
    number: 8,
    key: 'price_registration_minutes',
    title: '8. Ata de Registro de Preços',
    sourceType: 'static',
    description: 'Inaplicabilidade da Ata de Registro de Preços.',
  },
  {
    number: 9,
    key: 'reserve_registry',
    title: '9. Formação do Cadastro de Reserva',
    sourceType: 'static',
    description: 'Inaplicabilidade da formação de Cadastro de Reserva.',
  },
  {
    number: 10,
    key: 'contracting',
    title: '10. Contratação',
    sourceType: 'hybrid',
    description:
      'Formalização por Nota de Empenho, prazo de retirada/aceite, checagem prévia no CADIN/SICAF e integridade.',
  },
  {
    number: 11,
    key: 'infractions_and_sanctions',
    title: '11. Infrações e Sanções Administrativas',
    sourceType: 'hybrid',
    description:
      'Condutas tipificadas (art. 155 da Lei nº 14.133/2021), advertência, multas moratória e compensatória, impedimento e inidoneidade.',
  },
  {
    number: 12,
    key: 'general_provisions',
    title: '12. Disposições Gerais',
    sourceType: 'hybrid',
    description:
      'Procedimento fracassado/deserto, prazo recursal (1 dia útil), e-mail institucional, foro e relação de Anexos.',
  },
  {
    number: 13,
    key: 'signatures',
    title: 'Encerramento e Assinatura',
    sourceType: 'user_input',
    description:
      'Local/data por extenso e assinatura da Autoridade Competente (Delegado Seccional).',
  },
  {
    number: 14,
    key: 'annex_iv_declaration',
    title: 'Anexo IV – Modelos de Declaração Complementar',
    sourceType: 'demand_data',
    description:
      'Modelo de declaração complementar do fornecedor vencedor (Constituição Estadual, Lei do Amianto, CADMINÉRIO/CADMADEIRA).',
  },
]
