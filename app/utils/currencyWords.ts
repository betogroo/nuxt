const UNITS = ['', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove']
const TEENS = [
  'dez',
  'onze',
  'doze',
  'treze',
  'quatorze',
  'quinze',
  'dezesseis',
  'dezessete',
  'dezoito',
  'dezenove',
]
const TENS = [
  '',
  '',
  'vinte',
  'trinta',
  'quarenta',
  'cinquenta',
  'sessenta',
  'setenta',
  'oitenta',
  'noventa',
]
const HUNDREDS = [
  '',
  'cento',
  'duzentos',
  'trezentos',
  'quatrocentos',
  'quinhentos',
  'seiscentos',
  'setecentos',
  'oitocentos',
  'novecentos',
]

function convertHundreds(n: number): string {
  if (n === 0) return ''
  if (n === 100) return 'cem'

  const h = Math.floor(n / 100)
  const rem = n % 100
  const t = Math.floor(rem / 10)
  const u = rem % 10

  const parts: string[] = []
  if (h > 0) parts.push(HUNDREDS[h] || '')

  if (rem >= 10 && rem < 20) {
    parts.push(TEENS[rem - 10] || '')
  } else {
    if (t > 0) parts.push(TENS[t] || '')
    if (u > 0) parts.push(UNITS[u] || '')
  }

  return parts.filter(Boolean).join(' e ')
}

function integerToWords(n: number): string {
  if (n === 0) return 'zero'

  const scales = [
    { singular: '', plural: '' },
    { singular: 'mil', plural: 'mil' },
    { singular: 'milhão', plural: 'milhões' },
    { singular: 'bilhão', plural: 'bilhões' },
  ]

  const groups: number[] = []
  let current = n
  while (current > 0) {
    groups.push(current % 1000)
    current = Math.floor(current / 1000)
  }

  const parts: string[] = []
  for (let i = groups.length - 1; i >= 0; i--) {
    const val = groups[i] || 0
    if (val === 0) continue

    const scale = scales[i] || { singular: '', plural: '' }
    const words = convertHundreds(val)

    if (i === 1 && val === 1) {
      parts.push('mil')
    } else if (i > 0) {
      parts.push(`${words} ${val === 1 ? scale.singular : scale.plural}`)
    } else {
      parts.push(words)
    }
  }

  if (parts.length <= 1) return parts[0] || ''
  const lastGroup = groups[0] || 0
  if (parts.length === 2 && lastGroup > 0 && (lastGroup < 100 || lastGroup % 100 === 0)) {
    return `${parts[0]} e ${parts[1]}`
  }
  return parts.join(', ')
}

/**
 * Converte um valor monetário em reais para sua forma por extenso em Português (BR).
 */
export function numberToPtBrCurrencyWords(value: number): string {
  const safeValue = Number.isFinite(value) && value >= 0 ? value : 0
  const totalCents = Math.round(safeValue * 100)
  const reais = Math.floor(totalCents / 100)
  const cents = totalCents % 100

  const parts: string[] = []

  if (reais > 0) {
    const reaisWords = integerToWords(reais)
    parts.push(`${reaisWords} ${reais === 1 ? 'real' : 'reais'}`)
  }

  if (cents > 0) {
    const centsWords = integerToWords(cents)
    parts.push(`${centsWords} ${cents === 1 ? 'centavo' : 'centavos'}`)
  }

  if (parts.length === 0) {
    return 'zero reais'
  }

  return parts.join(' e ')
}
