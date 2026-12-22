export type IirgdDemandStatus =
  | 'new'
  | 'confronted'
  | 'released'
  | 'issued'
  | 'mailbag'
  | 'cegaf'
  | 'no_data'
  | 'other_pending'
  | 'protocol_cancelled'
  | 'awaiting_collection'
  | 'confrontation_failed'
  | 'unknown_error'

export const IIRGD_STATUS_LABELS: Record<IirgdDemandStatus, string> = {
  new: 'Novo',
  confronted: 'Consultado',
  released: 'Liberado',
  issued: 'Emitido',
  mailbag: 'Malote',
  cegaf: 'Cegaf',
  no_data: 'Sem dados para Confronto',
  other_pending: 'Outra Pendência (constar)',
  protocol_cancelled: 'Protocolo Cancelado',
  awaiting_collection: 'Aguardando Nova Coleta',
  confrontation_failed: 'Confronto Fracassado',
  unknown_error: 'Erro Desconhecido',
}

export const IIRGD_STATUS_COLORS: Record<IirgdDemandStatus, string> = {
  // Success Flow (Blue -> Teal -> Green)
  new: 'info',
  confronted: 'primary',
  released: 'teal',
  issued: 'success',

  // Pending Flow (Warning / Orange)
  mailbag: 'warning',
  cegaf: 'warning',
  no_data: 'warning',
  other_pending: 'warning',

  // Error Flow (Red)
  protocol_cancelled: 'error',
  awaiting_collection: 'error',
  confrontation_failed: 'error',
  unknown_error: 'error',
}

export const IIRGD_STATUS_GROUPS = [
  {
    label: 'Fluxo Principal',
    options: ['new', 'confronted', 'released', 'issued'] as IirgdDemandStatus[],
  },
  {
    label: 'Pendências',
    options: ['mailbag', 'cegaf', 'no_data', 'other_pending'] as IirgdDemandStatus[],
  },
  {
    label: 'Erros e Cancelamentos',
    options: [
      'protocol_cancelled',
      'awaiting_collection',
      'confrontation_failed',
      'unknown_error',
    ] as IirgdDemandStatus[],
  },
]

export type IirgdStatusGroup =
  | 'in-progress'
  | 'pendencies'
  | 'consulted'
  | 'released'
  | 'issued'
  | 'issued-antecedents'
  | 'errors'

export const IIRGD_STATUS_GROUP_TITLES: Record<IirgdStatusGroup, string> = {
  'in-progress': 'Em Andamento',
  pendencies: 'Pendências',
  consulted: 'Consultados',
  released: 'Liberados',
  issued: 'RGs Emitidos',
  'issued-antecedents': 'Antecedentes Emitidos',
  errors: 'Erros e Cancelamentos',
}

export const IIRGD_STATUS_BY_GROUP: Record<IirgdStatusGroup, IirgdDemandStatus[]> = {
  'in-progress': ['new'],
  pendencies: ['mailbag', 'cegaf', 'no_data', 'other_pending'],
  consulted: ['confronted'],
  released: ['released'],
  issued: ['issued'],
  'issued-antecedents': ['issued'],
  errors: ['protocol_cancelled', 'awaiting_collection', 'confrontation_failed', 'unknown_error'],
}

export const IIRGD_ACTIVE_STATUSES: IirgdDemandStatus[] = [
  ...IIRGD_STATUS_BY_GROUP['in-progress'],
  ...IIRGD_STATUS_BY_GROUP.consulted,
  ...IIRGD_STATUS_BY_GROUP.released,
]

export const IIRGD_SLA_IGNORED_STATUSES: IirgdDemandStatus[] = [
  ...IIRGD_STATUS_BY_GROUP.issued,
  ...IIRGD_STATUS_BY_GROUP.errors,
]

export const IIRGD_CONCLUDED_STATUSES: IirgdDemandStatus[] = [
  'issued',
  'protocol_cancelled',
  'confrontation_failed',
  'unknown_error',
]

export function isIirgdDemandConcluded(status: string | null | undefined): boolean {
  if (!status) return false
  return IIRGD_CONCLUDED_STATUSES.includes(status as IirgdDemandStatus)
}

export function getIirgdStatusSelectOptions(): Array<{
  title: string
  value: IirgdDemandStatus
}> {
  return IIRGD_STATUS_GROUPS.flatMap((group) =>
    group.options.map((opt) => ({
      title: `${IIRGD_STATUS_LABELS[opt]} (${group.label})`,
      value: opt,
    })),
  )
}

export const IIRGD_AUTO_ISSUED_DOCUMENT_TYPE_NAMES = [
  'antecedentes numeral',
  'antecedentes nominal',
] as const

export function getInitialIirgdDemandStatus(documentTypeName?: string | null): IirgdDemandStatus {
  if (!documentTypeName) return 'new'
  const normalized = documentTypeName
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()

  return (IIRGD_AUTO_ISSUED_DOCUMENT_TYPE_NAMES as readonly string[]).includes(normalized)
    ? 'issued'
    : 'new'
}
