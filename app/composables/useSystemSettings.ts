import { ref } from 'vue'
import type { Database } from '~/types/database.types'
import {
  DEFAULT_BEC_CATALOG_URL,
  DEFAULT_CLASS_CEILING_2026,
  DEFAULT_DEMAND_BATCH_SUBFOLDERS,
  DEFAULT_IR_RETENTION_RATE,
  DEFAULT_PRODUCT_CLASS_ANNUAL_CEILINGS,
} from '~/schemas/forms/system-settings'

export const SYSTEM_SETTING_KEYS = {
  BEC_CATALOG_URL: 'bec_catalog_url',
  PRODUCT_CLASS_ANNUAL_CEILINGS: 'product_class_annual_ceilings',
  IR_RETENTION_RATE: 'ir_retention_rate_percent',
  DEMAND_BATCH_SUBFOLDERS: 'demand_batch_subfolders',
  ETP_DEFAULT_TEMPLATE: 'etp_default_template',
  TR_DEFAULT_TEMPLATE: 'tr_default_template',
  CONTRACTING_NOTICE_DEFAULT_TEMPLATE: 'contracting_notice_default_template',
} as const

const becCatalogUrl = ref<string>(DEFAULT_BEC_CATALOG_URL)
const irRetentionRate = ref<number>(DEFAULT_IR_RETENTION_RATE)
const demandBatchSubfolders = ref<string[]>([...DEFAULT_DEMAND_BATCH_SUBFOLDERS])
const etpDefaultTemplate = ref<Record<string, string>>({})
const trDefaultTemplate = ref<Record<string, string>>({})
const contractingNoticeDefaultTemplate = ref<Record<string, string>>({})
const productClassAnnualCeilings = ref<Record<string, number>>({
  ...DEFAULT_PRODUCT_CLASS_ANNUAL_CEILINGS,
})

export function parseAnnualCeilingsJson(raw: string | null | undefined): Record<string, number> {
  const result: Record<string, number> = {
    ...DEFAULT_PRODUCT_CLASS_ANNUAL_CEILINGS,
  }
  if (!raw || typeof raw !== 'string') return result

  try {
    const parsed = JSON.parse(raw) as unknown
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
        const yearNum = Number(k)
        const valNum = Number(v)
        if (
          Number.isInteger(yearNum) &&
          yearNum >= 1990 &&
          yearNum <= 2100 &&
          Number.isFinite(valNum) &&
          valNum > 0
        ) {
          result[String(yearNum)] = Number(valNum.toFixed(2))
        }
      }
    }
  } catch {
    // Keep defaults on malformed JSON
  }

  return result
}

export function parseIrRetentionRate(raw: string | null | undefined): number {
  if (raw === null || raw === undefined) return DEFAULT_IR_RETENTION_RATE
  const str = String(raw).trim().replace(',', '.')
  const num = Number(str)
  if (Number.isFinite(num) && num >= 0 && num <= 100) {
    return Number(num.toFixed(2))
  }
  return DEFAULT_IR_RETENTION_RATE
}

export function parseDemandBatchSubfolders(raw: string | null | undefined): string[] {
  if (!raw || typeof raw !== 'string') return [...DEFAULT_DEMAND_BATCH_SUBFOLDERS]
  try {
    const parsed = JSON.parse(raw) as unknown
    if (Array.isArray(parsed)) {
      const cleaned = parsed.map((s) => String(s).trim()).filter((s) => s.length > 0)
      return cleaned.length > 0 ? cleaned : [...DEFAULT_DEMAND_BATCH_SUBFOLDERS]
    }
  } catch {
    const split = raw
      .split(/[\n,;]+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0)
    if (split.length > 0) return split
  }
  return [...DEFAULT_DEMAND_BATCH_SUBFOLDERS]
}

export function parseEtpDefaultTemplate(raw: string | null | undefined): Record<string, string> {
  if (!raw || typeof raw !== 'string') return {}
  try {
    const parsed = JSON.parse(raw) as unknown
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const result: Record<string, string> = {}
      for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
        if (typeof v === 'string' && v.trim().length > 0) {
          result[k] = v
        }
      }
      return result
    }
  } catch {
    // Keep empty overrides on malformed JSON
  }
  return {}
}

export const useSystemSettings = () => {
  const fetchBecCatalogUrl = async (): Promise<string> => {
    try {
      const supabase = useSupabaseClient<Database>()
      const { data, error } = await supabase
        .from('system_settings')
        .select('value')
        .eq('key', SYSTEM_SETTING_KEYS.BEC_CATALOG_URL)
        .maybeSingle()

      if (error) {
        console.error('Erro ao buscar URL do catálogo BEC:', error)
        return becCatalogUrl.value
      }

      if (data?.value) {
        becCatalogUrl.value = data.value
      }
      return becCatalogUrl.value
    } catch (err) {
      console.error('Erro inesperado ao buscar URL do catálogo BEC:', err)
      return becCatalogUrl.value
    }
  }

  const updateBecCatalogUrl = async (newUrl: string): Promise<void> => {
    const supabase = useSupabaseClient<Database>()
    const user = useSupabaseUser()
    const { logAction } = useLogger()

    const trimmed = newUrl.trim()
    const now = new Date().toISOString()

    const { error } = await supabase.from('system_settings').upsert({
      key: SYSTEM_SETTING_KEYS.BEC_CATALOG_URL,
      value: trimmed,
      description: 'URL base do catálogo BEC para redirecionamento direto aos produtos.',
      updated_at: now,
      updated_by: user.value?.id || null,
    })

    if (error) throw error

    becCatalogUrl.value = trimmed

    await logAction(
      'UPDATE_SYSTEM_SETTING',
      `URL base do catálogo BEC atualizada para "${trimmed}"`,
      user.value?.id,
    )
  }

  const resetBecCatalogUrl = async (): Promise<void> => {
    await updateBecCatalogUrl(DEFAULT_BEC_CATALOG_URL)
  }

  const getBecProductUrl = (catBec: string | number | null | undefined): string | null => {
    if (catBec === null || catBec === undefined) return null
    const str = String(catBec).trim()
    if (!str || str === '-') return null

    const base = becCatalogUrl.value || DEFAULT_BEC_CATALOG_URL
    return `${base}${str}`
  }

  const fetchIrRetentionRate = async (): Promise<number> => {
    try {
      const supabase = useSupabaseClient<Database>()
      const { data, error } = await supabase
        .from('system_settings')
        .select('value')
        .eq('key', SYSTEM_SETTING_KEYS.IR_RETENTION_RATE)
        .maybeSingle()

      if (error) {
        console.error('Erro ao buscar alíquota de retenção de IR:', error)
        return irRetentionRate.value
      }

      if (data?.value !== undefined && data?.value !== null) {
        irRetentionRate.value = parseIrRetentionRate(data.value)
      } else {
        irRetentionRate.value = DEFAULT_IR_RETENTION_RATE
      }
      return irRetentionRate.value
    } catch (err) {
      console.error('Erro inesperado ao buscar alíquota de retenção de IR:', err)
      return irRetentionRate.value
    }
  }

  const updateIrRetentionRate = async (newRate: number): Promise<void> => {
    const supabase = useSupabaseClient<Database>()
    const user = useSupabaseUser()
    const { logAction } = useLogger()

    const numericRate = Number(newRate)
    if (!Number.isFinite(numericRate) || numericRate < 0 || numericRate > 100) {
      throw new Error('A alíquota de retenção de IR deve ser um percentual válido entre 0% e 100%.')
    }

    const rounded = Number(numericRate.toFixed(2))
    const now = new Date().toISOString()

    const { error } = await supabase.from('system_settings').upsert({
      key: SYSTEM_SETTING_KEYS.IR_RETENTION_RATE,
      value: String(rounded),
      description:
        'Alíquota padrão para cálculo sugerido de retenção de Imposto de Renda (IR) em Notas de Liquidação (%).',
      updated_at: now,
      updated_by: user.value?.id || null,
    })

    if (error) throw error

    irRetentionRate.value = rounded

    await logAction(
      'UPDATE_SYSTEM_SETTING',
      `Alíquota padrão de retenção de IR atualizada para ${rounded}%`,
      user.value?.id,
    )
  }

  const resetIrRetentionRate = async (): Promise<void> => {
    await updateIrRetentionRate(DEFAULT_IR_RETENTION_RATE)
  }

  const fetchDemandBatchSubfolders = async (): Promise<string[]> => {
    try {
      const supabase = useSupabaseClient<Database>()
      const { data, error } = await supabase
        .from('system_settings')
        .select('value')
        .eq('key', SYSTEM_SETTING_KEYS.DEMAND_BATCH_SUBFOLDERS)
        .maybeSingle()

      if (error) {
        console.error('Erro ao buscar subpastas padrão da demanda:', error)
        return demandBatchSubfolders.value
      }

      if (data?.value !== undefined && data?.value !== null) {
        demandBatchSubfolders.value = parseDemandBatchSubfolders(data.value)
      } else {
        demandBatchSubfolders.value = [...DEFAULT_DEMAND_BATCH_SUBFOLDERS]
      }
      return demandBatchSubfolders.value
    } catch (err) {
      console.error('Erro inesperado ao buscar subpastas padrão da demanda:', err)
      return demandBatchSubfolders.value
    }
  }

  const updateDemandBatchSubfolders = async (subfolders: string[]): Promise<void> => {
    const supabase = useSupabaseClient<Database>()
    const user = useSupabaseUser()
    const { logAction } = useLogger()

    const cleaned = subfolders.map((s) => s.trim()).filter((s) => s.length > 0)

    const listToSave = cleaned.length > 0 ? cleaned : [...DEFAULT_DEMAND_BATCH_SUBFOLDERS]
    const serialized = JSON.stringify(listToSave)
    const now = new Date().toISOString()

    const { error } = await supabase.from('system_settings').upsert({
      key: SYSTEM_SETTING_KEYS.DEMAND_BATCH_SUBFOLDERS,
      value: serialized,
      description:
        'Lista de subpastas criadas automaticamente pelo script batch (.bat) da demanda.',
      updated_at: now,
      updated_by: user.value?.id || null,
    })

    if (error) throw error

    demandBatchSubfolders.value = listToSave

    await logAction(
      'UPDATE_SYSTEM_SETTING',
      `Estrutura de subpastas do arquivo batch atualizada para [${listToSave.join(', ')}]`,
      user.value?.id,
    )
  }

  const resetDemandBatchSubfolders = async (): Promise<void> => {
    await updateDemandBatchSubfolders([...DEFAULT_DEMAND_BATCH_SUBFOLDERS])
  }

  const fetchProductClassAnnualCeilings = async (): Promise<Record<string, number>> => {
    try {
      const supabase = useSupabaseClient<Database>()
      const { data, error } = await supabase
        .from('system_settings')
        .select('value')
        .eq('key', SYSTEM_SETTING_KEYS.PRODUCT_CLASS_ANNUAL_CEILINGS)
        .maybeSingle()

      if (error) {
        console.error('Erro ao buscar tetos anuais por classe:', error)
        return productClassAnnualCeilings.value
      }

      if (data?.value) {
        productClassAnnualCeilings.value = parseAnnualCeilingsJson(data.value)
      } else {
        productClassAnnualCeilings.value = { ...DEFAULT_PRODUCT_CLASS_ANNUAL_CEILINGS }
      }
      return productClassAnnualCeilings.value
    } catch (err) {
      console.error('Erro inesperado ao buscar tetos anuais por classe:', err)
      return productClassAnnualCeilings.value
    }
  }

  const saveProductClassAnnualCeilingsMap = async (
    nextMap: Record<string, number>,
    actionDescription: string,
  ): Promise<Record<string, number>> => {
    const supabase = useSupabaseClient<Database>()
    const user = useSupabaseUser()
    const { logAction } = useLogger()

    const now = new Date().toISOString()
    const serialized = JSON.stringify(nextMap)

    const { error } = await supabase.from('system_settings').upsert({
      key: SYSTEM_SETTING_KEYS.PRODUCT_CLASS_ANNUAL_CEILINGS,
      value: serialized,
      description:
        'Tetos anuais de gastos por classe de produtos (em R$) cadastrados ano a ano para controle de dispensa/licitação.',
      updated_at: now,
      updated_by: user.value?.id || null,
    })

    if (error) throw error

    productClassAnnualCeilings.value = { ...nextMap }

    await logAction('UPDATE_SYSTEM_SETTING', actionDescription, user.value?.id)

    return productClassAnnualCeilings.value
  }

  const upsertProductClassAnnualCeiling = async (
    year: number | string,
    amount: number,
  ): Promise<Record<string, number>> => {
    const yearInt = Number(year)
    const numericAmount = Number(amount)

    if (!Number.isInteger(yearInt) || yearInt < 1990 || yearInt > 2100) {
      throw new Error('Informe um ano válido entre 1990 e 2100.')
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      throw new Error('O valor do teto por classe deve ser maior que zero.')
    }

    const current = await fetchProductClassAnnualCeilings()
    const roundedAmount = Number(numericAmount.toFixed(2))
    const nextMap: Record<string, number> = {
      ...current,
      [String(yearInt)]: roundedAmount,
    }

    return await saveProductClassAnnualCeilingsMap(
      nextMap,
      `Teto anual por classe de produtos para o exercício ${yearInt} configurado em R$ ${roundedAmount.toFixed(2)}`,
    )
  }

  const removeProductClassAnnualCeiling = async (
    year: number | string,
  ): Promise<Record<string, number>> => {
    const yearKey = String(Number(year))
    if (yearKey === '2026') {
      throw new Error(
        'O ano de 2026 possui valor padrão de referência e não pode ser removido, apenas editado ou restaurado para R$ 65.492,11.',
      )
    }

    const current = await fetchProductClassAnnualCeilings()
    const nextMap: Record<string, number> = Object.fromEntries(
      Object.entries(current).filter(([key]) => key !== yearKey),
    )

    return await saveProductClassAnnualCeilingsMap(
      nextMap,
      `Configuração de teto anual por classe removida para o exercício ${yearKey}`,
    )
  }

  const getCeilingForYear = (
    yearOrMap: number | string | Record<string, number>,
    mapOrYear?: Record<string, number> | number | string,
  ): { amount: number; isConfigured: boolean } => {
    const isFirstArgMap = typeof yearOrMap === 'object' && yearOrMap !== null
    const map = isFirstArgMap
      ? (yearOrMap as Record<string, number>)
      : (mapOrYear as Record<string, number> | undefined) || productClassAnnualCeilings.value
    const rawYear = isFirstArgMap ? mapOrYear : yearOrMap
    const yearKey = String(Number(rawYear))

    if (map && typeof map[yearKey] === 'number' && map[yearKey] > 0) {
      return { amount: map[yearKey], isConfigured: true }
    }
    if (yearKey === '2026') {
      return { amount: DEFAULT_CLASS_CEILING_2026, isConfigured: true }
    }
    return { amount: DEFAULT_CLASS_CEILING_2026, isConfigured: false }
  }

  const fetchEtpDefaultTemplate = async (): Promise<Record<string, string>> => {
    try {
      const supabase = useSupabaseClient<Database>()
      const { data, error } = await supabase
        .from('system_settings')
        .select('value')
        .eq('key', SYSTEM_SETTING_KEYS.ETP_DEFAULT_TEMPLATE)
        .maybeSingle()

      if (error) {
        console.error('Erro ao buscar minuta padrão do ETP:', error)
        return etpDefaultTemplate.value
      }

      etpDefaultTemplate.value = parseEtpDefaultTemplate(data?.value)
      return etpDefaultTemplate.value
    } catch (err) {
      console.error('Erro inesperado ao buscar minuta padrão do ETP:', err)
      return etpDefaultTemplate.value
    }
  }

  const saveEtpDefaultTemplate = async (
    templates: Record<string, string>,
  ): Promise<Record<string, string>> => {
    const supabase = useSupabaseClient<Database>()
    const user = useSupabaseUser()
    const { logAction } = useLogger()

    const cleaned: Record<string, string> = {}
    for (const [k, v] of Object.entries(templates)) {
      if (typeof v === 'string' && v.trim().length > 0) {
        cleaned[k] = v.trim()
      }
    }

    const { error } = await supabase.from('system_settings').upsert({
      key: SYSTEM_SETTING_KEYS.ETP_DEFAULT_TEMPLATE,
      value: JSON.stringify(cleaned),
      description: 'Minuta padrão customizada das 16 seções do Estudo Técnico Preliminar (ETP)',
      updated_by: user.value?.id || null,
    })

    if (error) throw error

    etpDefaultTemplate.value = cleaned
    await logAction(
      'UPDATE_ETP_TEMPLATE',
      `Atualizou a minuta padrão do ETP (${Object.keys(cleaned).length} seção(ões) customizada(s))`,
    )

    return cleaned
  }

  const resetEtpDefaultTemplate = async (): Promise<Record<string, string>> => {
    return await saveEtpDefaultTemplate({})
  }

  const fetchTrDefaultTemplate = async (): Promise<Record<string, string>> => {
    try {
      const supabase = useSupabaseClient<Database>()
      const { data, error } = await supabase
        .from('system_settings')
        .select('value')
        .eq('key', SYSTEM_SETTING_KEYS.TR_DEFAULT_TEMPLATE)
        .maybeSingle()

      if (error) {
        console.error('Erro ao buscar minuta padrão do TR:', error)
        return trDefaultTemplate.value
      }

      trDefaultTemplate.value = parseEtpDefaultTemplate(data?.value)
      return trDefaultTemplate.value
    } catch (err) {
      console.error('Erro inesperado ao buscar minuta padrão do TR:', err)
      return trDefaultTemplate.value
    }
  }

  const saveTrDefaultTemplate = async (
    templates: Record<string, string>,
  ): Promise<Record<string, string>> => {
    const supabase = useSupabaseClient<Database>()
    const user = useSupabaseUser()
    const { logAction } = useLogger()

    const cleaned: Record<string, string> = {}
    for (const [k, v] of Object.entries(templates)) {
      if (typeof v === 'string' && v.trim().length > 0) {
        cleaned[k] = v.trim()
      }
    }

    const { error } = await supabase.from('system_settings').upsert({
      key: SYSTEM_SETTING_KEYS.TR_DEFAULT_TEMPLATE,
      value: JSON.stringify(cleaned),
      description: 'Minuta padrão customizada do Termo de Referência (TR)',
      updated_by: user.value?.id || null,
    })

    if (error) throw error

    trDefaultTemplate.value = cleaned
    await logAction(
      'UPDATE_TR_TEMPLATE',
      `Atualizou a minuta padrão do TR (${Object.keys(cleaned).length} seção(ões) customizada(s))`,
    )

    return cleaned
  }

  const resetTrDefaultTemplate = async (): Promise<Record<string, string>> => {
    return await saveTrDefaultTemplate({})
  }

  const fetchContractingNoticeDefaultTemplate = async (): Promise<Record<string, string>> => {
    try {
      const supabase = useSupabaseClient<Database>()
      const { data, error } = await supabase
        .from('system_settings')
        .select('value')
        .eq('key', SYSTEM_SETTING_KEYS.CONTRACTING_NOTICE_DEFAULT_TEMPLATE)
        .maybeSingle()

      if (error) {
        console.error('Erro ao buscar minuta padrão do Aviso de Contratação:', error)
        return contractingNoticeDefaultTemplate.value
      }

      contractingNoticeDefaultTemplate.value = parseEtpDefaultTemplate(data?.value)
      return contractingNoticeDefaultTemplate.value
    } catch (err) {
      console.error('Erro inesperado ao buscar minuta padrão do Aviso de Contratação:', err)
      return contractingNoticeDefaultTemplate.value
    }
  }

  const saveContractingNoticeDefaultTemplate = async (
    templates: Record<string, string>,
  ): Promise<Record<string, string>> => {
    const supabase = useSupabaseClient<Database>()
    const user = useSupabaseUser()
    const { logAction } = useLogger()

    const cleaned: Record<string, string> = {}
    for (const [k, v] of Object.entries(templates)) {
      if (typeof v === 'string' && v.trim().length > 0) {
        cleaned[k] = v.trim()
      }
    }

    const { error } = await supabase.from('system_settings').upsert({
      key: SYSTEM_SETTING_KEYS.CONTRACTING_NOTICE_DEFAULT_TEMPLATE,
      value: JSON.stringify(cleaned),
      description: 'Minuta padrão customizada do Aviso de Contratação Direta',
      updated_by: user.value?.id || null,
    })

    if (error) throw error

    contractingNoticeDefaultTemplate.value = cleaned
    await logAction(
      'UPDATE_CONTRACTING_NOTICE_TEMPLATE',
      `Atualizou a minuta padrão do Aviso de Contratação (${Object.keys(cleaned).length} seção(ões) customizada(s))`,
    )

    return cleaned
  }

  const resetContractingNoticeDefaultTemplate = async (): Promise<Record<string, string>> => {
    return await saveContractingNoticeDefaultTemplate({})
  }

  return {
    becCatalogUrl,
    fetchBecCatalogUrl,
    updateBecCatalogUrl,
    resetBecCatalogUrl,
    getBecProductUrl,
    irRetentionRate,
    fetchIrRetentionRate,
    updateIrRetentionRate,
    resetIrRetentionRate,
    demandBatchSubfolders,
    fetchDemandBatchSubfolders,
    updateDemandBatchSubfolders,
    resetDemandBatchSubfolders,
    etpDefaultTemplate,
    fetchEtpDefaultTemplate,
    saveEtpDefaultTemplate,
    resetEtpDefaultTemplate,
    trDefaultTemplate,
    fetchTrDefaultTemplate,
    saveTrDefaultTemplate,
    resetTrDefaultTemplate,
    contractingNoticeDefaultTemplate,
    fetchContractingNoticeDefaultTemplate,
    saveContractingNoticeDefaultTemplate,
    resetContractingNoticeDefaultTemplate,
    productClassAnnualCeilings,
    fetchProductClassAnnualCeilings,
    upsertProductClassAnnualCeiling,
    removeProductClassAnnualCeiling,
    getCeilingForYear,
  }
}
