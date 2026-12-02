// @ts-check
import withNuxt from './.nuxt/eslint.config.mjs'
import eslintPluginPrettierRecommended from 'eslint-plugin-prettier/recommended'

const MDI_SYNTAX_SELECTORS = [
  {
    selector: 'Literal[value=/mdi-/]',
    message:
      'Uso de strings "mdi-*" é proibido fora de app/components/ui/. Mapeie ícones de forma agnóstica em icons.ts.',
  },
  {
    selector: 'TemplateElement[value.raw=/mdi-/]',
    message:
      'Uso de strings "mdi-*" é proibido fora de app/components/ui/. Mapeie ícones de forma agnóstica em icons.ts.',
  },
]

const PRESENTATION_SYNTAX_SELECTORS = [
  {
    selector: 'CallExpression[callee.name="useSupabaseClient"]',
    message:
      'Proibido chamar useSupabaseClient() diretamente em páginas, componentes ou layouts. Utilize composables de domínio em app/composables/.',
  },
  {
    selector: 'CallExpression[callee.property.name="channel"]',
    message:
      'Proibido criar canais Realtime manualmente (.channel()) na camada de apresentação. Utilize useRealtimeChannel.',
  },
  {
    selector: 'MemberExpression[object.name="ROLES"]',
    message:
      'Proibido comparar perfis diretamente com ROLES.* na camada de apresentação. Utilize o composable centralizado usePermissions.',
  },
]

const WINDOW_CONFIRM_SELECTOR = {
  selector: 'MemberExpression[object.name="window"][property.name="confirm"]',
  message: 'Proibido usar window.confirm(). Utilize toast.confirm() do composable useToast.',
}

export default withNuxt([
  { ignores: ['app/schemas/generated/**', 'node_modules_old'] },
  eslintPluginPrettierRecommended,
  {
    rules: {
      'vue/valid-v-slot': ['error', { allowModifiers: true }],
      'vue/block-order': ['error', { order: ['script', 'template', 'style'] }],
      'vue/define-macros-order': [
        'error',
        { order: ['defineOptions', 'defineProps', 'defineEmits'] },
      ],
      'vue/attributes-order': [
        'error',
        {
          order: [
            'DEFINITION',
            'LIST_RENDERING',
            'CONDITIONALS',
            'RENDER_MODIFIERS',
            'GLOBAL',
            ['UNIQUE', 'SLOT'],
            'TWO_WAY_BINDING',
            'OTHER_DIRECTIVES',
            'OTHER_ATTR',
            'EVENTS',
            'CONTENT',
          ],
          alphabetical: true,
        },
      ],
    },
  },

  // 1. UI Wrappers & Icon Decoupling (all app files outside components/ui)
  {
    files: ['app/**/*.{vue,ts,js}'],
    ignores: [
      'app/schemas/generated/**',
      'app/components/ui/**/*.vue',
      'app/components/ui/**/*.ts',
      'app/components/ui/**/*.js',
    ],
    rules: {
      'vue/no-restricted-syntax': [
        'error',
        {
          selector: 'VElement[name=/^v-/]',
          message:
            'Uso de tags do Vuetify (<v-*>) é proibido fora de app/components/ui/. Utilize os componentes wrappers Ui*.',
        },
        {
          selector: 'VAttribute[value.value=/mdi-/]',
          message:
            'Uso de classes ou strings "mdi-*" é proibido fora de app/components/ui/. Utilize as propriedades nativas dos componentes Ui* ou UiIcon.',
        },
        {
          selector: 'VLiteral[value=/mdi-/]',
          message:
            'Uso de strings "mdi-*" é proibido fora de app/components/ui/. Utilize as propriedades nativas dos componentes Ui* ou UiIcon.',
        },
      ],
      'no-restricted-syntax': ['error', ...MDI_SYNTAX_SELECTORS, WINDOW_CONFIRM_SELECTOR],
    },
  },

  // 2. Presentation Layer Decoupling (pages, non-ui components, layouts)
  {
    files: [
      'app/pages/**/*.{vue,ts,js}',
      'app/components/**/*.{vue,ts,js}',
      'app/layouts/**/*.{vue,ts,js}',
    ],
    ignores: [
      'app/components/ui/**/*.vue',
      'app/components/ui/**/*.ts',
      'app/components/ui/**/*.js',
    ],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['*database.types*'],
              message:
                'Não importe tipos gerados do banco diretamente na camada de apresentação. Reexporte tipos de domínio pelos composables.',
            },
          ],
        },
      ],
      'no-restricted-syntax': [
        'error',
        ...MDI_SYNTAX_SELECTORS,
        ...PRESENTATION_SYNTAX_SELECTORS,
        WINDOW_CONFIRM_SELECTOR,
      ],
    },
  },

  // 3. Temporary Phase 3 Legacy Allowlist for window.confirm (keeps all other restrictions active)
  {
    files: [
      'app/components/schools/SchoolIncidentDetailsModal.vue',
      'app/pages/schools/incidents/[id].vue',
    ],
    rules: {
      'no-restricted-syntax': ['error', ...MDI_SYNTAX_SELECTORS, ...PRESENTATION_SYNTAX_SELECTORS],
    },
  },
])
