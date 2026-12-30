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

export const IIRGD_DEFAULT_OTHER_PENDING_OBSERVATION = 'Aguardando Receita Federal'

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

export function getAllowedIirgdStatusSelectOptions(
  canManage: boolean,
  currentStatus?: IirgdDemandStatus | null,
): Array<{
  title: string
  value: IirgdDemandStatus
}> {
  const allOptions = getIirgdStatusSelectOptions()
  if (canManage) {
    return allOptions
  }

  const allowedSet = new Set<IirgdDemandStatus>(['other_pending'])
  if (currentStatus) {
    allowedSet.add(currentStatus)
  }

  return allOptions.filter((option) => allowedSet.has(option.value))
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

export type IirgdPendencyStatus = 'mailbag' | 'cegaf' | 'no_data' | 'other_pending'

export type IirgdPriorityFilter = 'all' | 'delay' | 'alert' | 'normal'

export interface IirgdPendencyTypeMeta {
  status: IirgdPendencyStatus
  label: string
  shortLabel: string
  description: string
  icon: string
  color: 'warning' | 'primary' | 'info' | 'secondary'
}

export const IIRGD_PENDENCY_TYPE_CONFIG: Record<IirgdPendencyStatus, IirgdPendencyTypeMeta> = {
  mailbag: {
    status: 'mailbag',
    label: IIRGD_STATUS_LABELS.mailbag,
    shortLabel: 'Malote',
    description: 'Aguardando envio ou retorno via malote',
    icon: 'delivery',
    color: 'warning',
  },
  cegaf: {
    status: 'cegaf',
    label: IIRGD_STATUS_LABELS.cegaf,
    shortLabel: 'Cegaf',
    description: 'Encaminhado para análise do CEGAF',
    icon: 'building',
    color: 'primary',
  },
  no_data: {
    status: 'no_data',
    label: IIRGD_STATUS_LABELS.no_data,
    shortLabel: 'Sem dados',
    description: 'Sem dados suficientes para confronto',
    icon: 'searchDocument',
    color: 'info',
  },
  other_pending: {
    status: 'other_pending',
    label: IIRGD_STATUS_LABELS.other_pending,
    shortLabel: 'Outra Pendência',
    description: 'Pendências diversas registradas em observação',
    icon: 'alertCircle',
    color: 'secondary',
  },
}

export const IIRGD_PENDENCY_STATUS_ORDER: IirgdPendencyStatus[] = [
  'mailbag',
  'cegaf',
  'no_data',
  'other_pending',
]

export const IIRGD_PRIORITY_FILTER_OPTIONS: Array<{
  title: string
  value: IirgdPriorityFilter
}> = [
  { title: 'Todas as prioridades', value: 'all' },
  { title: 'Em Atraso', value: 'delay' },
  { title: 'Em Alerta', value: 'alert' },
  { title: 'Normal', value: 'normal' },
]
