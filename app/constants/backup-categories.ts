import type { IconName } from '~/components/ui/icons'
import type { BackupSummary } from '~/types/backup'

export interface BackupTableMeta {
  key: keyof BackupSummary
  label: string
  suffix: string
  color: string
}

export interface BackupCategoryMeta {
  title: string
  icon: IconName
  color: string
  tables: BackupTableMeta[]
}

export const BACKUP_CATEGORIES: BackupCategoryMeta[] = [
  {
    title: 'Demandas & Compras',
    icon: 'document',
    color: 'primary',
    tables: [
      { key: 'demands', label: 'Demandas Gerais', suffix: 'demandas', color: 'primary' },
      {
        key: 'demand_etps',
        label: 'Estudos Técnicos Preliminares (ETP)',
        suffix: 'ETPs',
        color: 'primary',
      },
      {
        key: 'demand_trs',
        label: 'Termos de Referência (TR)',
        suffix: 'TRs',
        color: 'primary',
      },
      {
        key: 'demand_contracting_notices',
        label: 'Avisos de Contratação Direta',
        suffix: 'avisos',
        color: 'primary',
      },
      {
        key: 'demand_commitments',
        label: 'Notas de Empenho (NE)',
        suffix: 'empenhos',
        color: 'primary',
      },
      {
        key: 'demand_commitment_liquidations',
        label: 'Notas de Liquidação (NL)',
        suffix: 'liquidações',
        color: 'primary',
      },
      { key: 'demand_products', label: 'Itens de Demandas', suffix: 'itens', color: 'primary' },
      {
        key: 'demand_product_bids',
        label: 'Propostas / Lances',
        suffix: 'propostas',
        color: 'primary',
      },
      {
        key: 'demand_responsibles',
        label: 'Responsáveis Vinculados',
        suffix: 'vínculos',
        color: 'primary',
      },
      {
        key: 'demand_item_status_history',
        label: 'Histórico de Execução de Itens',
        suffix: 'histórico',
        color: 'primary',
      },
      {
        key: 'warehouse_sheets',
        label: 'Planilhas de Almoxarifado',
        suffix: 'planilhas',
        color: 'primary',
      },
      {
        key: 'warehouse_sheet_items',
        label: 'Itens de Planilhas de Almoxarifado',
        suffix: 'itens',
        color: 'primary',
      },
    ],
  },
  {
    title: 'Catálogo & Cadastros',
    icon: 'product',
    color: 'teal',
    tables: [
      { key: 'suppliers', label: 'Fornecedores', suffix: 'fornecedores', color: 'indigo' },
      { key: 'products', label: 'Produtos', suffix: 'produtos', color: 'teal' },
      { key: 'product_classes', label: 'Classes de Produtos', suffix: 'classes', color: 'teal' },
      {
        key: 'expense_natures',
        label: 'Naturezas de Despesa',
        suffix: 'naturezas',
        color: 'teal',
      },
      {
        key: 'measurement_units',
        label: 'Unidades de Medida',
        suffix: 'unidades',
        color: 'teal',
      },
      {
        key: 'measurement_unit_aliases',
        label: 'Sinônimos de Unidades',
        suffix: 'sinônimos',
        color: 'teal',
      },
      {
        key: 'measurement_unit_alias_links',
        label: 'Vínculos de Sinônimos',
        suffix: 'vínculos',
        color: 'teal',
      },
      { key: 'product_units', label: 'Unidades por Produto', suffix: 'vínculos', color: 'teal' },
      {
        key: 'product_characteristic_keys',
        label: 'Chaves de Características',
        suffix: 'chaves',
        color: 'teal',
      },
      {
        key: 'product_characteristics',
        label: 'Características por Produto',
        suffix: 'vínculos',
        color: 'teal',
      },
      { key: 'brands', label: 'Marcas', suffix: 'marcas', color: 'teal' },
      {
        key: 'real_products',
        label: 'Produtos de Referência',
        suffix: 'referências',
        color: 'teal',
      },
      {
        key: 'product_keywords',
        label: 'Palavras-Chave de Produtos',
        suffix: 'palavras-chave',
        color: 'teal',
      },
    ],
  },
  {
    title: 'Módulo IIRGD',
    icon: 'contactDetails',
    color: 'info',
    tables: [
      { key: 'iirgd_demands', label: 'Demandas IIRGD', suffix: 'demandas', color: 'info' },
      { key: 'iirgd_citizens', label: 'Cidadãos Cadastrados', suffix: 'cidadãos', color: 'info' },
      {
        key: 'iirgd_document_types',
        label: 'Tipos de Documento',
        suffix: 'tipos',
        color: 'info',
      },
      {
        key: 'iirgd_demand_status_history',
        label: 'Histórico de Status',
        suffix: 'eventos',
        color: 'deep-purple',
      },
      {
        key: 'iirgd_settings',
        label: 'Parâmetros do IIRGD',
        suffix: 'registros',
        color: 'deep-purple',
      },
    ],
  },
  {
    title: 'Módulo de Eleições',
    icon: 'vote',
    color: 'deep-purple',
    tables: [
      {
        key: 'elections',
        label: 'Eleições Cadastradas',
        suffix: 'eleições',
        color: 'deep-purple',
      },
      {
        key: 'candidates',
        label: 'Candidatos',
        suffix: 'candidatos',
        color: 'purple',
      },
      {
        key: 'ballot_boxes',
        label: 'Urnas Virtuais',
        suffix: 'urnas',
        color: 'indigo',
      },
      {
        key: 'election_committee_members',
        label: 'Comissão Eleitoral',
        suffix: 'membros',
        color: 'deep-purple',
      },
      {
        key: 'election_voters',
        label: 'Eleitores Cadastrados',
        suffix: 'eleitores',
        color: 'primary',
      },
      {
        key: 'election_voter_attendance',
        label: 'Presença de Eleitores',
        suffix: 'presenças',
        color: 'teal',
      },
      {
        key: 'election_votes',
        label: 'Votos Computados',
        suffix: 'votos',
        color: 'success',
      },
    ],
  },
  {
    title: 'Módulo Escola',
    icon: 'school',
    color: 'teal',
    tables: [
      {
        key: 'school_incidents',
        label: 'Ocorrências Escolares',
        suffix: 'ocorrências',
        color: 'teal',
      },
      {
        key: 'school_incident_participants',
        label: 'Participantes de Ocorrências',
        suffix: 'participantes',
        color: 'primary',
      },
    ],
  },
  {
    title: 'Sistema & Auditoria',
    icon: 'security',
    color: 'secondary',
    tables: [
      { key: 'profiles', label: 'Perfis de Usuários', suffix: 'usuários', color: 'secondary' },
      {
        key: 'system_settings',
        label: 'Configurações do Sistema',
        suffix: 'parâmetros',
        color: 'secondary',
      },
      { key: 'logs', label: 'Logs de Auditoria', suffix: 'logs', color: 'warning' },
    ],
  },
]
