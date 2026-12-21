import { describe, it, expect } from 'vitest'
import { numberToPtBrCurrencyWords } from '~/utils/currencyWords'

describe('numberToPtBrCurrencyWords', () => {
  it('formats zero, singular, plural, cents, and thousands', () => {
    expect(numberToPtBrCurrencyWords(0)).toBe('zero reais')
    expect(numberToPtBrCurrencyWords(1)).toBe('um real')
    expect(numberToPtBrCurrencyWords(1.5)).toBe('um real e cinquenta centavos')
    expect(numberToPtBrCurrencyWords(1234.56)).toBe(
      'mil, duzentos e trinta e quatro reais e cinquenta e seis centavos',
    )
    expect(numberToPtBrCurrencyWords(10000)).toBe('dez mil reais')
  })
})
