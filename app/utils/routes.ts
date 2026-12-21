/**
 * Mapeamento centralizado e fortemente tipado das rotas da aplicação.
 * Em conformidade com a convenção do projeto, todos os identificadores e rotas estão em inglês.
 */

export const APP_ROUTES = {
  home: '/',
  login: '/login',
  register: '/register',
  forgotPassword: '/forgot-password',
  resetPassword: '/reset-password',
  confirm: '/confirm',
  about: '/about',
  profile: '/profile',
  users: '/users',
  logs: '/logs',

  demands: {
    index: '/demands',
    reports: '/demands/reports',
    classSpending: '/demands/class-spending',
    detail: (id: string) => `/demands/${id}`,
    item: (demandId: string, itemId: string) => `/demands/${demandId}/items/${itemId}`,
    supplier: (demandId: string, supplierId: string) =>
      `/demands/${demandId}/suppliers/${supplierId}`,
  },

  warehouseSheets: {
    index: '/warehouse-sheets',
    detail: (id: string) => `/warehouse-sheets/${id}`,
  },

  commitments: {
    index: '/commitments',
    detail: (commitmentNumber: string) =>
      `/commitments/${encodeURIComponent(commitmentNumber.trim().toUpperCase())}`,
  },

  etps: {
    index: '/etps',
    detail: (id: string) => `/etps/${id}`,
  },

  trs: {
    index: '/trs',
    detail: (id: string) => `/trs/${id}`,
  },

  contractingNotices: {
    index: '/contracting-notices',
    detail: (id: string) => `/contracting-notices/${id}`,
  },

  suppliers: {
    index: '/suppliers',
    detail: (id: string) => `/suppliers/${id}`,
  },

  products: {
    index: '/products',
    detail: (id: string) => `/products/${id}`,
  },

  brands: {
    detail: (id: string) => `/brands/${id}`,
  },

  admin: {
    index: '/admin',
    units: '/admin/units',
    expenseNatures: '/admin/expense-natures',
    productClasses: '/admin/product-classes',
    productCharacteristics: '/admin/product-characteristics',
    brands: '/admin/brands',
    backup: '/admin/backup',
    iirgdSettings: '/admin/iirgd-settings',
    iirgdDocumentTypes: '/admin/iirgd-document-types',
    settings: '/admin/settings',
    etpTemplate: '/admin/etp-template',
    trTemplate: '/admin/tr-template',
    contractingNoticeTemplate: '/admin/contracting-notice-template',
  },

  iirgd: {
    index: '/iirgd',
    demands: '/iirgd/demands',
    detail: (id: string) => `/iirgd/${id}`,
    reports: '/iirgd/reports',
    citizens: '/iirgd/citizens',
    citizenDetail: (id: string) => `/iirgd/citizens/${id}`,
    statusGroup: (group: string) => `/iirgd/status/${group}`,
  },

  elections: {
    index: '/elections',
    voters: '/elections/voters',
    detail: (id: string) => `/elections/${id}`,
    ballotBox: (electionId: string, boxId: string) =>
      `/elections/${electionId}/ballot-box/${boxId}`,
  },

  schools: {
    index: '/schools',
    incidents: '/schools/incidents',
    incidentDetail: (id: string) => `/schools/incidents/${id}`,
  },
} as const
