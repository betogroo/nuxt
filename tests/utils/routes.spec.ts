import { describe, expect, it } from 'vitest'
import { APP_ROUTES } from '../../app/utils/routes'

describe('utils/routes', () => {
  it('exposes static routes', () => {
    expect(APP_ROUTES.home).toBe('/')
    expect(APP_ROUTES.login).toBe('/login')
    expect(APP_ROUTES.register).toBe('/register')
    expect(APP_ROUTES.users).toBe('/users')
    expect(APP_ROUTES.logs).toBe('/logs')
    expect(APP_ROUTES.demands.index).toBe('/demands')
    expect(APP_ROUTES.demands.classSpending).toBe('/demands/class-spending')
    expect(APP_ROUTES.suppliers.index).toBe('/suppliers')
    expect(APP_ROUTES.products.index).toBe('/products')
    expect(APP_ROUTES.admin.index).toBe('/admin')
    expect(APP_ROUTES.admin.backup).toBe('/admin/backup')
    expect(APP_ROUTES.iirgd.index).toBe('/iirgd')
    expect(APP_ROUTES.iirgd.demands).toBe('/iirgd/demands')
    expect(APP_ROUTES.iirgd.reports).toBe('/iirgd/reports')
    expect(APP_ROUTES.elections.index).toBe('/elections')
    expect(APP_ROUTES.elections.voters).toBe('/elections/voters')
    expect(APP_ROUTES.schools.index).toBe('/schools')
    expect(APP_ROUTES.schools.incidents).toBe('/schools/incidents')
  })

  it('builds dynamic routes', () => {
    expect(APP_ROUTES.demands.detail('d-1')).toBe('/demands/d-1')
    expect(APP_ROUTES.demands.item('d-1', 'i-2')).toBe('/demands/d-1/items/i-2')
    expect(APP_ROUTES.demands.supplier('d-1', 's-3')).toBe('/demands/d-1/suppliers/s-3')
    expect(APP_ROUTES.suppliers.detail('s-1')).toBe('/suppliers/s-1')
    expect(APP_ROUTES.products.detail('p-1')).toBe('/products/p-1')
    expect(APP_ROUTES.brands.detail('b-1')).toBe('/brands/b-1')
    expect(APP_ROUTES.iirgd.detail('x-1')).toBe('/iirgd/x-1')
    expect(APP_ROUTES.iirgd.citizenDetail('c-1')).toBe('/iirgd/citizens/c-1')
    expect(APP_ROUTES.iirgd.statusGroup('in-progress')).toBe('/iirgd/status/in-progress')
    expect(APP_ROUTES.elections.detail('e-1')).toBe('/elections/e-1')
    expect(APP_ROUTES.elections.ballotBox('e-1', 'b-2')).toBe('/elections/e-1/ballot-box/b-2')
    expect(APP_ROUTES.schools.incidentDetail('i-1')).toBe('/schools/incidents/i-1')
  })

  it('normalizes and encodes commitment numbers', () => {
    expect(APP_ROUTES.commitments.detail(' 2026ne000123 ')).toBe('/commitments/2026NE000123')
    expect(APP_ROUTES.commitments.detail('a/b')).toBe('/commitments/A%2FB')
  })

  it('builds ETP and TR routes by UUID', () => {
    expect(APP_ROUTES.etps.index).toBe('/etps')
    expect(APP_ROUTES.etps.detail('etp-uuid-1')).toBe('/etps/etp-uuid-1')
    expect(APP_ROUTES.admin.etpTemplate).toBe('/admin/etp-template')
    expect(APP_ROUTES.trs.index).toBe('/trs')
    expect(APP_ROUTES.trs.detail('tr-uuid-1')).toBe('/trs/tr-uuid-1')
    expect(APP_ROUTES.admin.trTemplate).toBe('/admin/tr-template')
  })
})
