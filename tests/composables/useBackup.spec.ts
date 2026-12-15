import fs from 'node:fs'
import path from 'node:path'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { useBackup } from '~/composables/useBackup'
import type { BackupFileStructure } from '~/types/backup'

const rpcMock = vi.fn()
const fromMock = vi.fn()
const logActionMock = vi.fn()

const supabaseMock = {
  rpc: rpcMock,
  from: fromMock,
}

mockNuxtImport('useSupabaseClient', () => () => supabaseMock)
mockNuxtImport('useLogger', () => () => ({ logAction: logActionMock }))

describe('useBackup Composable', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('fetchCurrentCounts should query table counts and return structured summary', async () => {
    fromMock.mockReturnValue({
      select: vi.fn().mockResolvedValue({ count: 5, error: null }),
    })

    const { fetchCurrentCounts } = useBackup()
    const counts = await fetchCurrentCounts()

    expect(counts).toEqual({
      profiles: 5,
      suppliers: 5,
      expense_natures: 5,
      product_classes: 5,
      product_characteristic_keys: 5,
      measurement_units: 5,
      measurement_unit_aliases: 5,
      measurement_unit_alias_links: 5,
      products: 5,
      product_units: 5,
      product_characteristics: 5,
      brands: 5,
      real_products: 5,
      product_keywords: 5,
      demands: 5,
      demand_commitments: 5,
      demand_commitment_liquidations: 5,
      demand_etps: 5,
      demand_trs: 5,
      demand_contracting_notices: 5,
      demand_products: 5,
      demand_product_bids: 5,
      demand_responsibles: 5,
      demand_item_status_history: 5,
      iirgd_citizens: 5,
      iirgd_document_types: 5,
      iirgd_demands: 5,
      iirgd_demand_status_history: 5,
      iirgd_settings: 5,
      system_settings: 5,
      elections: 5,
      candidates: 5,
      ballot_boxes: 5,
      election_committee_members: 5,
      election_voters: 5,
      election_voter_attendance: 5,
      election_votes: 5,
      school_incidents: 5,
      school_incident_participants: 5,
      logs: 5,
    })
  })

  it('inspectBackupFile should report invalid JSON or missing data structure', async () => {
    const { inspectBackupFile } = useBackup()

    const invalidFile = {
      text: vi.fn().mockResolvedValue('invalid json string'),
    } as unknown as File

    const inspection = await inspectBackupFile(invalidFile)
    expect(inspection.isValid).toBe(false)
    expect(inspection.errorMessage).toBeDefined()

    const missingDataFile = {
      text: vi.fn().mockResolvedValue(JSON.stringify({ version: '1.0' })),
    } as unknown as File

    const inspectionMissing = await inspectBackupFile(missingDataFile)
    expect(inspectionMissing.isValid).toBe(false)
    expect(inspectionMissing.errorMessage).toContain('propriedade "data" não encontrada')
  })

  it('inspectBackupFile should correctly inspect valid backup payload including demand_commitments and liquidations', async () => {
    const { inspectBackupFile } = useBackup()

    const validPayload: BackupFileStructure = {
      system: 'Demandas & IIRGD',
      version: '1.9',
      timestamp: '2026-10-11T12:00:00Z',
      generated_by: { id: 'admin-id', name: 'Admin Test' },
      summary: {
        profiles: 2,
        suppliers: 1,
        expense_natures: 0,
        product_classes: 0,
        measurement_units: 0,
        measurement_unit_aliases: 0,
        products: 1,
        product_units: 0,
        demands: 1,
        demand_commitments: 1,
        demand_commitment_liquidations: 2,
        demand_products: 1,
        demand_product_bids: 2,
        demand_responsibles: 0,
        demand_item_status_history: 0,
        iirgd_citizens: 3,
        iirgd_document_types: 1,
        iirgd_demands: 2,
        iirgd_demand_status_history: 4,
        iirgd_settings: 0,
        system_settings: 1,
        elections: 2,
        candidates: 3,
        school_incidents: 1,
        school_incident_participants: 2,
        logs: 10,
      },
      data: {
        profiles: [{ id: '1' }, { id: '2' }],
        suppliers: [{ id: 'sup-1', name: 'Fornecedor A' }],
        products: [
          { id: 'prod-1', name: 'Cobertor Casal', cat_mat: 1001, cat_bec: 55555 },
          { id: 'prod-2', name: 'Cobertor Solteiro', cat_mat: 1002, cat_bec: 55555 },
        ],
        product_characteristic_keys: [{ id: 'pck-1', name: 'Cor' }],
        product_characteristics: [
          { id: 'pc-1', product_id: 'prod-1', key_id: 'pck-1', value: 'Azul' },
        ],
        demands: [{ id: 'dem-1', type: 'consumption', modality: 'dispensation' }],
        demand_commitments: [
          {
            id: 'dc-1',
            commitment_number: '2026NE00313',
            bank_order_number: '2026OBC2148',
          },
        ],
        demand_commitment_liquidations: [
          {
            id: 'nl-1',
            liquidation_number: '2026NL00001',
            is_cancellation: false,
            is_ir_retention: false,
            ir_retention_amount: null,
          },
          {
            id: 'nl-2',
            liquidation_number: '2026NL00002',
            is_cancellation: false,
            is_ir_retention: true,
            ir_retention_amount: 24.5,
          },
        ],
        system_settings: [{ key: 'bec_catalog_url', value: 'https://test' }],
        demand_products: [{ id: 'dp-1', demand_id: 'dem-1', product_id: 'prod-1', sort_order: 1 }],
        demand_product_bids: [
          {
            id: 'bid-1',
            demand_product_id: 'dp-1',
            supplier_id: 'sup-1',
            amount: 10.0,
            status: 'classified',
            created_at: '2026-11-19T12:22:50.889Z',
          },
          {
            id: 'bid-2',
            demand_product_id: 'dp-1',
            supplier_id: 'sup-2',
            amount: 10.0,
            status: 'classified',
            created_at: '2026-11-19T12:22:50.889Z',
          },
        ],
        demand_item_status_history: [{ id: 'dish-1', status: 'homologated' }],
        elections: [{ id: 'el-1' }, { id: 'el-2' }],
        candidates: [{ id: 'cnd-1' }, { id: 'cnd-2' }, { id: 'cnd-3' }],
        election_voters: [{ id: 'v-1' }],
        iirgd_citizens: [{ id: 'c-1' }, { id: 'c-2' }, { id: 'c-3' }],
        iirgd_demands: [{ id: 'id-1' }, { id: 'id-2' }],
        school_incidents: [{ id: 'si-1', title: 'Briga no pátio' }],
        school_incident_participants: [
          { id: 'sip-1', incident_id: 'si-1', role: 'offender', name: 'Aluno 1' },
          { id: 'sip-2', incident_id: 'si-1', role: 'victim', name: 'Aluno 2' },
        ],
        logs: [{ id: 'log-1' }],
        product_keywords: [{ id: 'pk-1', product_id: 'prod-1', keyword: 'Algodão' }],
      },
    }

    const file = {
      text: vi.fn().mockResolvedValue(JSON.stringify(validPayload)),
    } as unknown as File

    const inspection = await inspectBackupFile(file)
    expect(inspection.isValid).toBe(true)
    expect(inspection.counts.profiles).toBe(2)
    expect(inspection.counts.suppliers).toBe(1)
    expect(inspection.counts.products).toBe(2)
    expect(inspection.counts.product_characteristic_keys).toBe(1)
    expect(inspection.counts.product_characteristics).toBe(1)
    expect(inspection.counts.demands).toBe(1)
    expect(inspection.counts.demand_commitments).toBe(1)
    expect(inspection.counts.demand_commitment_liquidations).toBe(2)
    expect(inspection.counts.demand_products).toBe(1)
    expect(inspection.counts.demand_product_bids).toBe(2)
    expect(inspection.counts.iirgd_citizens).toBe(3)
    expect(inspection.counts.iirgd_demands).toBe(2)
    expect(inspection.counts.demand_item_status_history).toBe(1)
    expect(inspection.counts.system_settings).toBe(1)
    expect(inspection.counts.elections).toBe(2)
    expect(inspection.counts.candidates).toBe(3)
    expect(inspection.counts.product_keywords).toBe(1)
    expect(inspection.counts.election_voters).toBe(1)
    expect(inspection.counts.school_incidents).toBe(1)
    expect(inspection.counts.school_incident_participants).toBe(2)
    expect(inspection.counts.logs).toBe(1)
  })

  it('restoreBackup should call restore_system_backup RPC and log action', async () => {
    const mockResult = {
      success: true,
      restored_at: new Date().toISOString(),
      counts: {
        profiles: 2,
        suppliers: 1,
        expense_natures: 0,
        product_classes: 0,
        measurement_units: 0,
        measurement_unit_aliases: 0,
        products: 1,
        product_units: 0,
        demands: 1,
        demand_commitments: 1,
        demand_commitment_liquidations: 2,
        demand_products: 1,
        demand_product_bids: 2,
        demand_responsibles: 0,
        iirgd_citizens: 3,
        iirgd_document_types: 0,
        iirgd_demands: 2,
        iirgd_demand_status_history: 0,
        iirgd_settings: 0,
        logs: 0,
      },
    }

    rpcMock.mockResolvedValueOnce({ data: mockResult, error: null })

    const { restoreBackup } = useBackup()
    const payload = {
      system: 'Test',
      version: '1.9',
      timestamp: '2026-10-11T12:00:00Z',
      generated_by: { id: '1', name: 'Admin' },
      summary: mockResult.counts,
      data: { profiles: [{ id: '1' }] },
    }

    const result = await restoreBackup(payload)
    expect(rpcMock).toHaveBeenCalledWith('restore_system_backup', { p_payload: payload })
    expect(logActionMock).toHaveBeenCalledWith('RESTORE_BACKUP', expect.any(String))
    expect(result.success).toBe(true)
  })

  it('restoreBackup should pass profiles containing email and external user records', async () => {
    const mockResult = {
      success: true,
      restored_at: new Date().toISOString(),
      counts: {
        profiles: 1,
        school_incidents: 1,
      },
    }

    rpcMock.mockResolvedValueOnce({ data: mockResult, error: null })

    const { restoreBackup } = useBackup()
    const payload = {
      system: 'Test',
      version: '2.0',
      timestamp: '2026-11-23T12:00:00Z',
      generated_by: { id: 'admin-id', name: 'Admin' },
      summary: {
        profiles: 1,
        suppliers: 0,
        expense_natures: 0,
        product_classes: 0,
        measurement_units: 0,
        measurement_unit_aliases: 0,
        products: 0,
        product_units: 0,
        demands: 0,
        demand_products: 0,
        demand_product_bids: 0,
        demand_responsibles: 0,
        iirgd_document_types: 0,
        iirgd_citizens: 0,
        iirgd_demands: 0,
        iirgd_demand_status_history: 0,
        iirgd_settings: 0,
        logs: 0,
      },
      data: {
        profiles: [
          {
            id: '2d4245e9-627d-4e77-9b60-67a4ecadace3',
            name: 'Creuza das Couves',
            email: 'creuza@escola.com',
            role: 'school-user',
          },
        ],
        school_incidents: [
          {
            id: 'a93a5bcb-7235-45a9-b6a1-e4c2e0229e5b',
            title: 'Briga',
            created_by: '2d4245e9-627d-4e77-9b60-67a4ecadace3',
          },
        ],
      },
    }

    const result = await restoreBackup(payload)
    expect(rpcMock).toHaveBeenCalledWith('restore_system_backup', { p_payload: payload })
    expect(result.success).toBe(true)
  })

  it('restoreBackup should pass suppliers records with real schema columns (company_name, cnpj)', async () => {
    const mockResult = {
      success: true,
      restored_at: new Date().toISOString(),
      counts: {
        suppliers: 1,
      },
    }

    rpcMock.mockResolvedValueOnce({ data: mockResult, error: null })

    const { restoreBackup } = useBackup()
    const payload = {
      system: 'Test',
      version: '2.0',
      timestamp: '2026-11-26T08:00:00Z',
      generated_by: { id: 'admin-id', name: 'Admin' },
      summary: {
        profiles: 0,
        suppliers: 1,
        expense_natures: 0,
        product_classes: 0,
        measurement_units: 0,
        measurement_unit_aliases: 0,
        products: 0,
        product_units: 0,
        demands: 0,
        demand_products: 0,
        demand_product_bids: 0,
        demand_responsibles: 0,
        iirgd_document_types: 0,
        iirgd_citizens: 0,
        iirgd_demands: 0,
        iirgd_demand_status_history: 0,
        iirgd_settings: 0,
        logs: 0,
      },
      data: {
        suppliers: [
          {
            id: '550e8400-e29b-41d4-a716-446655440000',
            company_name: 'Fornecedor Exemplo LTDA',
            former_company_names: ['Fornecedor Exemplo ME'],
            cnpj: '12.345.678/0001-90',
            is_active: true,
          },
        ],
      },
    }

    const result = await restoreBackup(payload)
    expect(rpcMock).toHaveBeenCalledWith('restore_system_backup', { p_payload: payload })
    expect(result.success).toBe(true)
  })

  it('restoreBackup should pass demands records with bidding document columns', async () => {
    const mockResult = {
      success: true,
      restored_at: new Date().toISOString(),
      counts: {
        demands: 1,
      },
    }

    rpcMock.mockResolvedValueOnce({ data: mockResult, error: null })

    const { restoreBackup } = useBackup()
    const payload: BackupFileStructure = {
      system: 'Test',
      version: '2.0',
      timestamp: '2026-12-03T16:00:00Z',
      generated_by: { id: 'admin-id', name: 'Admin' },
      summary: {
        profiles: 0,
        suppliers: 0,
        expense_natures: 0,
        product_classes: 0,
        measurement_units: 0,
        measurement_unit_aliases: 0,
        products: 0,
        product_units: 0,
        demands: 1,
        demand_products: 0,
        demand_product_bids: 0,
        demand_responsibles: 0,
        iirgd_document_types: 0,
        iirgd_citizens: 0,
        iirgd_demands: 0,
        iirgd_demand_status_history: 0,
        iirgd_settings: 0,
        logs: 0,
      },
      data: {
        demands: [
          {
            id: '550e8400-e29b-41d4-a716-446655440001',
            name: 'Pregão Eletrônico 01/2026',
            type: 'consumption',
            modality: 'bidding',
            dfd_number: '00012/2026',
            reserve_note_number: '2026NR00045',
            risk_matrix_number: '00003/2026',
          },
        ],
        demand_etps: [
          {
            id: '550e8400-e29b-41d4-a716-446655440099',
            etp_number: '00008/2026',
            demand_id: '550e8400-e29b-41d4-a716-446655440001',
            issue_date: '2026-12-04',
          },
        ],
        demand_trs: [
          {
            id: '550e8400-e29b-41d4-a716-446655440101',
            tr_number: '00015/2026',
            demand_id: '550e8400-e29b-41d4-a716-446655440001',
            issue_date: '2026-12-08',
          },
        ],
      },
    }

    const result = await restoreBackup(payload)
    expect(rpcMock).toHaveBeenCalledWith('restore_system_backup', { p_payload: payload })
    expect(result.success).toBe(true)
  })
})

describe('Backup & Restore Schema Contract (all public tables)', () => {
  const rootDir = path.resolve(__dirname, '../..')

  const parsePublicTablesFromDatabaseTypes = (): Array<{ name: string; cols: string[] }> => {
    const typesSrc = fs.readFileSync(path.join(rootDir, 'app/types/database.types.ts'), 'utf8')
    const pubStart = typesSrc.indexOf('  public: {')
    const tablesStart = typesSrc.indexOf('    Tables: {', pubStart)
    const viewsStart = typesSrc.indexOf('    Views: {', tablesStart)
    const block = typesSrc.slice(tablesStart, viewsStart)
    const lines = block.split(/\r?\n/)
    const tables: Array<{ name: string; cols: string[] }> = []
    let curTable: { name: string; cols: string[] } | null = null
    let inRow = false

    for (const line of lines) {
      const tm = line.match(/^ {6}([a-z0-9_]+): \{$/)
      if (tm && tm[1]) {
        curTable = { name: tm[1], cols: [] }
        tables.push(curTable)
        inRow = false
        continue
      }
      if (curTable && /^ {8}Row: \{$/.test(line)) {
        inRow = true
        continue
      }
      if (inRow && /^ {8}\}$/.test(line)) {
        inRow = false
        continue
      }
      if (inRow && curTable) {
        const cm = line.match(/^ {10}([a-z0-9_]+):/)
        if (cm && cm[1]) curTable.cols.push(cm[1])
      }
    }
    return tables
  }

  const getLatestBackupMigrationSql = (): {
    file: string
    genSql: string
    restoreSql: string
  } => {
    const migrationsDir = path.join(rootDir, 'supabase/migrations')
    const files = fs
      .readdirSync(migrationsDir)
      .filter((f) => f.endsWith('.sql'))
      .sort()

    let latestGenFile = ''
    let latestRestoreFile = ''
    for (const file of files) {
      const content = fs.readFileSync(path.join(migrationsDir, file), 'utf8')
      if (content.includes('CREATE OR REPLACE FUNCTION public.generate_system_backup()')) {
        latestGenFile = file
      }
      if (
        content.includes('CREATE OR REPLACE FUNCTION public.restore_system_backup(p_payload jsonb)')
      ) {
        latestRestoreFile = file
      }
    }

    const genContent = fs.readFileSync(path.join(migrationsDir, latestGenFile), 'utf8')
    const restoreContent = fs.readFileSync(path.join(migrationsDir, latestRestoreFile), 'utf8')

    const genStart = genContent.indexOf(
      'CREATE OR REPLACE FUNCTION public.generate_system_backup()',
    )
    const genEnd = genContent.indexOf(
      'CREATE OR REPLACE FUNCTION public.restore_system_backup(p_payload jsonb)',
      genStart,
    )
    const genSql =
      genEnd > genStart ? genContent.slice(genStart, genEnd) : genContent.slice(genStart)

    const restoreStart = restoreContent.indexOf(
      'CREATE OR REPLACE FUNCTION public.restore_system_backup(p_payload jsonb)',
    )
    const restoreSql = restoreContent.slice(restoreStart)

    return { file: latestRestoreFile, genSql, restoreSql }
  }

  it('exports and directly restores every public table and its columns (including demand_etps and demand_trs)', () => {
    const tables = parsePublicTablesFromDatabaseTypes()
    expect(tables.length).toBeGreaterThanOrEqual(39)

    const { genSql, restoreSql } = getLatestBackupMigrationSql()

    const intentionallyOmittedColumns: Record<string, string[]> = {
      ballot_boxes: ['current_voter_id', 'current_voter_name', 'current_voter_registration_number'],
      profiles: ['created_at'],
    }

    const missingInGenerate: string[] = []
    const missingDirectRestore: string[] = []
    const missingRestoreCols: string[] = []

    for (const table of tables) {
      if (!new RegExp(`'${table.name}'`).test(genSql)) {
        missingInGenerate.push(table.name)
      }

      if (!new RegExp(`IF v_data \\? '${table.name}'`).test(restoreSql)) {
        missingDirectRestore.push(table.name)
        continue
      }

      const insertRe = new RegExp(`INSERT INTO public\\.${table.name}\\s*\\(([\\s\\S]*?)\\)`, 'g')
      const matches = [...restoreSql.matchAll(insertRe)]
      const firstMatchCols = matches[0]?.[1]
        ? matches[0][1]
            .replace(/\s+/g, ' ')
            .trim()
            .split(',')
            .map((s) => s.trim())
        : []

      const insertedSet = new Set(firstMatchCols)
      const allowedOmissions = new Set(intentionallyOmittedColumns[table.name] || [])
      const missing = table.cols.filter((c) => !insertedSet.has(c) && !allowedOmissions.has(c))
      if (missing.length > 0) {
        missingRestoreCols.push(`${table.name}: ${missing.join(', ')}`)
      }
    }

    expect(missingInGenerate).toEqual([])
    expect(missingDirectRestore).toEqual([])
    expect(missingRestoreCols).toEqual([])
  })

  it('lists every public table in app/constants/backup-categories.ts BACKUP_CATEGORIES', () => {
    const tables = parsePublicTablesFromDatabaseTypes()
    const backupCategoriesSrc = fs.readFileSync(
      path.join(rootDir, 'app/constants/backup-categories.ts'),
      'utf8',
    )

    const missingInUi = tables
      .map((t) => t.name)
      .filter((name) => !backupCategoriesSrc.includes(`key: '${name}'`))

    expect(missingInUi).toEqual([])
  })

  it('fetchCurrentCounts selects an existing column for every table (including composite-key demand_responsibles)', () => {
    const tables = parsePublicTablesFromDatabaseTypes()
    const tableColsMap = new Map(tables.map((t) => [t.name, new Set(t.cols)]))
    const useBackupSrc = fs.readFileSync(path.join(rootDir, 'app/composables/useBackup.ts'), 'utf8')

    const queryRe =
      /\.from\('([^']+)'\)\s*\.select\('([^']+)',\s*\{\s*count:\s*'exact',\s*head:\s*true\s*\}\)/g
    const matches = [...useBackupSrc.matchAll(queryRe)]
    expect(matches.length).toBeGreaterThanOrEqual(39)

    const invalidSelects: string[] = []
    for (const match of matches) {
      const tableName = match[1]!
      const selectedCol = match[2]!
      if (selectedCol === '*') continue
      const cols = tableColsMap.get(tableName)
      if (!cols || !cols.has(selectedCol)) {
        invalidSelects.push(`${tableName}.${selectedCol}`)
      }
    }

    expect(invalidSelects).toEqual([])
    expect(matches.some((m) => m[1] === 'demand_responsibles' && m[2] === 'demand_id')).toBe(true)
  })

  it('upserts demand_responsibles on conflict in restore_system_backup so ROW_COUNT is accurate', () => {
    const { restoreSql } = getLatestBackupMigrationSql()
    const blockStart = restoreSql.indexOf("IF v_data ? 'demand_responsibles'")
    expect(blockStart).toBeGreaterThan(-1)
    const blockEnd = restoreSql.indexOf('END IF;', blockStart)
    const block = restoreSql.slice(blockStart, blockEnd)

    expect(block).toContain('ON CONFLICT (demand_id, user_id) DO UPDATE SET')
    expect(block).toContain('created_at = EXCLUDED.created_at')
    expect(block).not.toContain('DO NOTHING')
  })
})
