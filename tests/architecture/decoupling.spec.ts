import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const APP_ROOT = path.resolve(process.cwd(), 'app')

function collectSourceFiles(dir: string, baseDir = process.cwd()): string[] {
  const entries = fs.readdirSync(dir, { withFileTypes: true })
  const files: string[] = []

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name)
    const relativePath = path.relative(baseDir, fullPath).replace(/\\/g, '/')

    if (entry.isDirectory()) {
      if (relativePath === 'app/schemas/generated') continue
      files.push(...collectSourceFiles(fullPath, baseDir))
    } else if (/\.(vue|ts|js)$/.test(entry.name)) {
      if (relativePath === 'app/types/database.types.ts') continue
      files.push(relativePath)
    }
  }

  return files.sort()
}

function stripComments(source: string): string {
  return source
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '')
}

/**
 * Ratcheting assertion:
 * - Fails if any NEW file violates the architectural rule.
 * - Fails if an allowlisted file was already fixed and not removed from the allowlist,
 *   guaranteeing allowlists can only shrink across phases until reaching zero.
 */
function assertRatchetedAllowlist(
  ruleName: string,
  actualViolatingFiles: string[],
  allowlist: readonly string[],
) {
  const actualSet = new Set(actualViolatingFiles)
  const allowSet = new Set(allowlist)

  const unexpected = actualViolatingFiles.filter((f) => !allowSet.has(f))
  const resolved = allowlist.filter((f) => !actualSet.has(f))

  expect(
    unexpected,
    `[${ruleName}] Novas violações detectadas fora da allowlist:\n${unexpected.map((f) => `  - ${f}`).join('\n')}`,
  ).toEqual([])

  expect(
    resolved,
    `[${ruleName}] Arquivos corrigidos ainda constam na allowlist (remova-os para travar o avanço):\n${resolved.map((f) => `  - ${f}`).join('\n')}`,
  ).toEqual([])
}

describe('Architecture & Decoupling Guardrails', () => {
  const allAppFiles = collectSourceFiles(APP_ROOT)
  const fileContents = new Map<string, string>(
    allAppFiles.map((relPath) => [
      relPath,
      fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf8'),
    ]),
  )
  const strippedContents = new Map<string, string>(
    allAppFiles.map((relPath) => [relPath, stripComments(fileContents.get(relPath) || '')]),
  )

  const isUiWrapperFile = (f: string) => f.startsWith('app/components/ui/')
  const isPresentationFile = (f: string) =>
    (f.startsWith('app/pages/') ||
      f.startsWith('app/components/') ||
      f.startsWith('app/layouts/')) &&
    !isUiWrapperFile(f)

  it('1. forbids raw Vuetify tags (<v-*>) outside app/components/ui/', () => {
    const violations = allAppFiles.filter((file) => {
      if (isUiWrapperFile(file)) return false
      const content = strippedContents.get(file) || ''
      return /<v-[a-z0-9-]+[\s>/]/i.test(content)
    })

    assertRatchetedAllowlist('UI Wrappers (<v-*>)', violations, [])
  })

  it('2. forbids raw Material Design icon strings (mdi-*) outside app/components/ui/', () => {
    const violations = allAppFiles.filter((file) => {
      if (isUiWrapperFile(file)) return false
      const content = strippedContents.get(file) || ''
      return /\bmdi-[a-z0-9-]+\b/i.test(content)
    })

    assertRatchetedAllowlist('Icon Decoupling (mdi-*)', violations, [])
  })

  it('3. forbids Supabase client or manual Realtime channel usage in presentation layer', () => {
    // Phase 3 target: remove typeof useSupabaseClient reference from elections/[id]/index.vue
    const PHASE_3_SUPABASE_TYPE_ALLOWLIST = ['app/pages/elections/[id]/index.vue'] as const

    const violations = allAppFiles.filter((file) => {
      if (!isPresentationFile(file)) return false
      const content = strippedContents.get(file) || ''
      return (
        /\buseSupabaseClient\b/.test(content) ||
        /\bsupabase\.from\s*\(/.test(content) ||
        /\.channel\s*\(/.test(content)
      )
    })

    assertRatchetedAllowlist(
      'Supabase Presentation Decoupling',
      violations,
      PHASE_3_SUPABASE_TYPE_ALLOWLIST,
    )
  })

  it('4. forbids direct imports of generated database.types in presentation layer', () => {
    const violations = allAppFiles.filter((file) => {
      if (!isPresentationFile(file)) return false
      const content = strippedContents.get(file) || ''
      return /from\s+['"][^'"]*database\.types['"]/.test(content)
    })

    assertRatchetedAllowlist('Database Types Decoupling', violations, [])
  })

  it('5. forbids explicit `any` types across app/ (excluding generated files)', () => {
    const violations = allAppFiles.filter((file) => {
      const content = strippedContents.get(file) || ''
      return /:\s*any\b|\bas\s+any\b|<any>|:\s*any\[\]/.test(content)
    })

    assertRatchetedAllowlist('Strict TypeScript (no any)', violations, [])
  })

  it('6. forbids cross-imports between report generation composables', () => {
    const reportComposables = [
      'app/composables/useDemandReports.ts',
      'app/composables/useDemandGeneralReports.ts',
      'app/composables/useElectionReports.ts',
      'app/composables/useElectionVoterCards.ts',
      'app/composables/useIirgdReports.ts',
      'app/composables/useWarehouseSheetReports.ts',
    ]

    const crossImportRegex =
      /from\s+['"][^'"]*(useDemandReports|useDemandGeneralReports|useElectionReports|useElectionVoterCards|useIirgdReports|useWarehouseSheetReports)['"]/

    const violations = reportComposables.filter((file) => {
      const content = strippedContents.get(file) || ''
      return crossImportRegex.test(content)
    })

    assertRatchetedAllowlist('Report Composables Zero Cross-Coupling', violations, [])
  })

  it('7. keeps app/utils/ pure (no Nuxt stateful composables or Supabase client hooks)', () => {
    const utilFiles = allAppFiles.filter((f) => f.startsWith('app/utils/'))
    const violations = utilFiles.filter((file) => {
      const content = strippedContents.get(file) || ''
      return /\b(useSupabaseClient|useSupabaseUser|useToast|useRoute|useRouter)\s*\(/.test(content)
    })

    assertRatchetedAllowlist('Pure Utils Layer', violations, [])
  })

  it('8. restricts direct role comparisons (profile.role === / ROLES.*) in presentation layer to usePermissions', () => {
    const violations = allAppFiles.filter((file) => {
      if (!isPresentationFile(file)) return false
      const content = strippedContents.get(file) || ''
      return /profile(?:\.value)?\??\.role\s*(?:===|!==|==|!=)|\bROLES\.[A-Z_]+/.test(content)
    })

    assertRatchetedAllowlist('Centralized Permissions (usePermissions)', violations, [])
  })

  it('9. restricts direct browser APIs in presentation layer to dedicated composables/utils', () => {
    const browserApiRegex =
      /\b(localStorage|sessionStorage|window\.confirm|window\.close|URL\.createObjectURL|URL\.revokeObjectURL|document\.fullscreenElement|requestFullscreen|exitFullscreen|window\.open|window\.opener|window\.location|window\.history|window\.addEventListener|window\.removeEventListener|document\.addEventListener|document\.removeEventListener)\b/

    const violations = allAppFiles.filter((file) => {
      if (!isPresentationFile(file)) return false
      const content = strippedContents.get(file) || ''
      return browserApiRegex.test(content)
    })

    assertRatchetedAllowlist('Browser API Encapsulation', violations, [])
  })

  it('10. prevents presentation layer from importing pure formatters/helpers from stateful composables', () => {
    // Phase 5 target: move pure helpers to app/utils/ and empty this allowlist
    const PHASE_5_PURE_HELPER_FROM_COMPOSABLE_ALLOWLIST = [
      'app/components/commitments/CommitmentQuickViewModal.vue',
      'app/components/elections/ElectionReportModal.vue',
      'app/components/elections/ElectionVoterCard.vue',
      'app/components/elections/ElectionVoterCardModal.vue',
      'app/pages/commitments/[number].vue',
      'app/pages/commitments/index.vue',
      'app/pages/demands/reports.vue',
      'app/pages/elections/[id]/index.vue',
    ] as const

    const pureHelperImportRegex =
      /import\s*\{[\s\S]*?\b(isOrdinaryLiquidationNote|formatPercentageBr|formatCardDate|formatDecimalBr|getMonthDateRange|parseAnnualCeilingsJson|parseIrRetentionRate|parseDemandBatchSubfolders|buildDisputeReportCsv|buildDisputeReportHtml|buildClassSpendingReportCsv|buildClassSpendingReportHtml|buildDemandCommitmentsReportHtml|buildDemandCommitmentsReportCsv|buildInitialElectionReportHtml|buildFinalElectionReportHtml|buildSingleVoterCardHtml|buildBatchVoterCardsHtml)\b[\s\S]*?\}\s*from\s*['"]~\/composables\/[^'"]+['"]/

    const violations = allAppFiles.filter((file) => {
      if (!isPresentationFile(file)) return false
      const content = strippedContents.get(file) || ''
      return pureHelperImportRegex.test(content)
    })

    assertRatchetedAllowlist(
      'Pure Helpers in Utils (not Composables)',
      violations,
      PHASE_5_PURE_HELPER_FROM_COMPOSABLE_ALLOWLIST,
    )
  })

  it('11. forbids hardcoded internal route paths in presentation layer (use APP_ROUTES)', () => {
    // definePageMeta is hoisted by the Nuxt compiler and cannot reference imports,
    // so its body is excluded from the check.
    const stripPageMeta = (source: string): string => {
      const start = source.indexOf('definePageMeta(')
      if (start === -1) return source
      let depth = 0
      for (let i = start + 'definePageMeta'.length; i < source.length; i++) {
        if (source[i] === '(') depth++
        else if (source[i] === ')') {
          depth--
          if (depth === 0) return source.slice(0, start) + source.slice(i + 1)
        }
      }
      return source
    }

    const hardcodedRouteRegex =
      /\b(?:back-)?to="\/|:(?:back-)?to="`\/|(?:router\.(?:push|replace)|navigateTo)\(\s*['"`]\//

    const violations = allAppFiles.filter((file) => {
      if (!isPresentationFile(file) || !file.endsWith('.vue')) return false
      return hardcodedRouteRegex.test(stripPageMeta(strippedContents.get(file) || ''))
    })

    assertRatchetedAllowlist('Centralized Navigation (APP_ROUTES)', violations, [])
  })

  it('12. forbids manual isSaving refs in presentation layer (use useSaveState / useFormModal)', () => {
    // Phase 4 carry-over: multi-flag modals and giant pages migrate in Phase 7
    const PHASE_7_MANUAL_SAVING_ALLOWLIST = [
      'app/components/iirgd/NewDemandModal.vue',
      'app/pages/admin/settings.vue',
      'app/pages/brands/[id].vue',
      'app/pages/demands/[id]/index.vue',
      'app/pages/demands/[id]/items/[itemId].vue',
      'app/pages/elections/[id]/index.vue',
      'app/pages/iirgd/[id].vue',
      'app/pages/iirgd/citizens/[id].vue',
      'app/pages/products/[id].vue',
    ] as const

    const violations = allAppFiles.filter((file) => {
      if (!isPresentationFile(file) || !file.endsWith('.vue')) return false
      return /\bis(?:Saving|Submitting)\w*\s*=\s*ref\(/.test(strippedContents.get(file) || '')
    })

    assertRatchetedAllowlist(
      'Centralized Save State (useSaveState)',
      violations,
      PHASE_7_MANUAL_SAVING_ALLOWLIST,
    )
  })

  it('13. forbids deprecated `dense` prop on <Ui*> components (use density="compact")', () => {
    const violations = allAppFiles.filter((file) => {
      if (!file.endsWith('.vue')) return false
      const content = strippedContents.get(file) || ''
      return /<Ui[A-Za-z]+(?:"[^"]*"|'[^']*'|[^>"'])*?\s+dense(?=[\s/>])/.test(content)
    })

    assertRatchetedAllowlist('Deprecated Vuetify dense prop on <Ui*>', violations, [])
  })

  it('14. forbids native blocking alert/confirm/prompt dialogs in app/ (use useToast)', () => {
    const nativeDialogRegex = /(?<![.\w])(?:window\.)?(?:alert|confirm|prompt)\s*\(/

    const violations = allAppFiles.filter((file) => {
      const content = strippedContents.get(file) || ''
      return nativeDialogRegex.test(content)
    })

    assertRatchetedAllowlist('No Native Browser Dialogs (alert/confirm/prompt)', violations, [])
  })

  it('15. forbids duplicate resolved Ui* component names in app/components/ui/ (NUXT_B3011)', () => {
    const uiDir = path.resolve(process.cwd(), 'app/components/ui')
    const vueFiles = fs
      .readdirSync(uiDir)
      .filter((name) => name.endsWith('.vue'))
      .sort()

    const resolvedMap = new Map<string, string[]>()
    for (const file of vueFiles) {
      const base = file.replace(/\.vue$/, '')
      const normalizedName = base.startsWith('Ui') ? base : `Ui${base}`
      const list = resolvedMap.get(normalizedName) || []
      list.push(file)
      resolvedMap.set(normalizedName, list)
    }

    const collisions = Array.from(resolvedMap.entries())
      .filter(([, files]) => files.length > 1)
      .map(([resolved, files]) => `${resolved}: ${files.join(', ')}`)

    expect(
      collisions,
      `Colisões de nome em app/components/ui/ (NUXT_B3011):\n${collisions.join('\n')}`,
    ).toEqual([])
  })

  it('16. forbids hardcoded hex colors in <style> blocks of .vue files (use Vuetify theme tokens)', () => {
    const INTENTIONAL_FIXED_VISUAL_ALLOWLIST = [
      'app/components/elections/ElectionVoterCard.vue',
      'app/components/elections/VirtualBallotBox.vue',
    ] as const

    const scriptBlockRegex = /<script\b[^>]*>[\s\S]*?<\/script>/gi
    const styleBlockRegex = /<style\b[^>]*>([\s\S]*?)<\/style>/gi
    const hexColorRegex = /#[0-9a-fA-F]{3,8}\b/

    const violations = allAppFiles.filter((file) => {
      if (!file.endsWith('.vue')) return false
      const contentWithoutScript = (strippedContents.get(file) || '').replace(scriptBlockRegex, '')
      const styleBlocks = Array.from(contentWithoutScript.matchAll(styleBlockRegex))
      return styleBlocks.some((match) => hexColorRegex.test(match[1] || ''))
    })

    assertRatchetedAllowlist(
      'No Hardcoded Hex Colors in <style> (use Vuetify theme tokens)',
      violations,
      INTENTIONAL_FIXED_VISUAL_ALLOWLIST,
    )
  })

  it('17. forbids non-existent useFormModal properties (.saveError.value / .targetItem.value)', () => {
    const wrongModalPropRegex = /\.(?:saveError|targetItem)\.value\b/

    const violations = allAppFiles.filter((file) => {
      if (!file.endsWith('.vue')) return false
      const content = strippedContents.get(file) || ''
      return wrongModalPropRegex.test(content)
    })

    assertRatchetedAllowlist(
      'Valid useFormModal Properties (use .error.value and .target.value)',
      violations,
      [],
    )
  })
})
