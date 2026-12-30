import { describe, it, expect } from 'vitest'
import { escapeHtml } from '~/utils/reportHtml'
import { escapeCsvField, formatUnquotedCsvField } from '~/utils/reportCsv'

describe('XSS & Output Sanitization Security', () => {
  describe('escapeHtml', () => {
    it('escapes script tag injection payloads', () => {
      const payload = '<script>alert("xss")</script>'
      const sanitized = escapeHtml(payload)

      expect(sanitized).toBe('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;')
      expect(sanitized).not.toContain('<script>')
      expect(sanitized).not.toContain('</script>')
    })

    it('escapes HTML attribute and event handler breakout payloads', () => {
      const payload = `" onmouseover="alert('pwn')" data-x='1' & <img src=x onerror=alert(1)>`
      const sanitized = escapeHtml(payload)

      expect(sanitized).not.toContain('<img')
      expect(sanitized).not.toContain('"')
      expect(sanitized).not.toContain("'")
      expect(sanitized).toContain('&quot;')
      expect(sanitized).toContain('&#039;')
      expect(sanitized).toContain('&amp;')
      expect(sanitized).toContain('&lt;img')
    })

    it('returns empty string safely for nullish values', () => {
      expect(escapeHtml(null)).toBe('')
      expect(escapeHtml(undefined)).toBe('')
    })
  })

  describe('CSV Escaping (RFC 4180)', () => {
    it('doubles embedded quotes and wraps fields safely', () => {
      expect(escapeCsvField('value "with" quotes')).toBe('"value ""with"" quotes"')
      expect(escapeCsvField('line1\nline2;col2')).toBe('"line1\nline2;col2"')
    })

    it('quotes unquoted CSV fields containing delimiters, quotes, or newlines', () => {
      expect(formatUnquotedCsvField('safe')).toBe('safe')
      expect(formatUnquotedCsvField('a;b')).toBe('"a;b"')
      expect(formatUnquotedCsvField('say "hi"')).toBe('"say ""hi"""')
      expect(formatUnquotedCsvField('row1\nrow2')).toBe('"row1\nrow2"')
    })
  })
})
