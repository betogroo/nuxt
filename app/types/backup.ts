export interface BackupSummary {
  profiles: number
  suppliers: number
  expense_natures: number
  product_classes: number
  product_characteristic_keys?: number
  measurement_units: number
  measurement_unit_aliases: number
  measurement_unit_alias_links?: number
  products: number
  product_units: number
  product_characteristics?: number
  brands?: number
  real_products?: number
  product_keywords?: number
  demands: number
  demand_commitments?: number
  demand_commitment_liquidations?: number
  demand_etps?: number
  demand_trs?: number
  demand_contracting_notices?: number
  demand_products: number
  demand_product_bids: number
  demand_responsibles: number
  demand_item_status_history?: number
  warehouse_sheets?: number
  warehouse_sheet_items?: number
  iirgd_document_types: number
  iirgd_citizens: number
  iirgd_demands: number
  iirgd_demand_status_history: number
  iirgd_settings: number
  system_settings?: number
  elections?: number
  candidates?: number
  ballot_boxes?: number
  election_committee_members?: number
  election_voters?: number
  election_voter_attendance?: number
  election_votes?: number
  school_incidents?: number
  school_incident_participants?: number
  logs: number
}

export interface BackupMetadata {
  system: string
  version: string
  timestamp: string
  generated_by: {
    id: string
    name: string
  }
  summary: BackupSummary
}

export interface BackupData {
  profiles?: Record<string, unknown>[]
  suppliers?: Record<string, unknown>[]
  expense_natures?: Record<string, unknown>[]
  product_classes?: Record<string, unknown>[]
  product_characteristic_keys?: Record<string, unknown>[]
  measurement_units?: Record<string, unknown>[]
  measurement_unit_aliases?: Record<string, unknown>[]
  measurement_unit_alias_links?: Record<string, unknown>[]
  products?: Record<string, unknown>[]
  product_units?: Record<string, unknown>[]
  product_characteristics?: Record<string, unknown>[]
  brands?: Record<string, unknown>[]
  real_products?: Record<string, unknown>[]
  product_keywords?: Record<string, unknown>[]
  demands?: Record<string, unknown>[]
  demand_commitments?: Record<string, unknown>[]
  demand_commitment_liquidations?: Record<string, unknown>[]
  demand_etps?: Record<string, unknown>[]
  demand_trs?: Record<string, unknown>[]
  demand_contracting_notices?: Record<string, unknown>[]
  demand_products?: Record<string, unknown>[]
  demand_product_bids?: Record<string, unknown>[]
  demand_responsibles?: Record<string, unknown>[]
  demand_item_status_history?: Record<string, unknown>[]
  warehouse_sheets?: Record<string, unknown>[]
  warehouse_sheet_items?: Record<string, unknown>[]
  iirgd_document_types?: Record<string, unknown>[]
  iirgd_citizens?: Record<string, unknown>[]
  iirgd_demands?: Record<string, unknown>[]
  iirgd_demand_status_history?: Record<string, unknown>[]
  iirgd_settings?: Record<string, unknown>[]
  system_settings?: Record<string, unknown>[]
  elections?: Record<string, unknown>[]
  candidates?: Record<string, unknown>[]
  ballot_boxes?: Record<string, unknown>[]
  election_committee_members?: Record<string, unknown>[]
  election_voters?: Record<string, unknown>[]
  election_voter_attendance?: Record<string, unknown>[]
  election_votes?: Record<string, unknown>[]
  school_incidents?: Record<string, unknown>[]
  school_incident_participants?: Record<string, unknown>[]
  logs?: Record<string, unknown>[]
}

export interface BackupFileStructure extends BackupMetadata {
  data: BackupData
}

export interface BackupInspection {
  isValid: boolean
  errorMessage?: string
  system?: string
  version?: string
  timestamp?: string
  generatedBy?: string
  counts: Partial<BackupSummary>
  payload?: BackupFileStructure
}

export interface RestoreResult {
  success: boolean
  restored_at: string
  counts: BackupSummary
}
