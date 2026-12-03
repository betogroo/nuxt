import { describe, expect, it, vi } from 'vitest'
import { useSaveState } from '../../app/composables/useSaveState'

describe('useSaveState', () => {
  it('toggles isSaving and returns true on success', async () => {
    const { isSaving, error, run } = useSaveState()
    let during = false
    const ok = await run(async () => {
      during = isSaving.value
    })
    expect(ok).toBe(true)
    expect(during).toBe(true)
    expect(isSaving.value).toBe(false)
    expect(error.value).toBe('')
  })

  it('captures Error messages and returns false', async () => {
    const { isSaving, error, run } = useSaveState()
    const ok = await run(async () => {
      throw new Error('boom')
    })
    expect(ok).toBe(false)
    expect(error.value).toBe('boom')
    expect(isSaving.value).toBe(false)
  })

  it('uses fallbackMessage for non-Error throws', async () => {
    const { error, run } = useSaveState()
    await run(
      async () => {
        throw 'x'
      },
      { fallbackMessage: 'Falha custom' },
    )
    expect(error.value).toBe('Falha custom')
  })

  it('supports custom formatError and onError callbacks', async () => {
    const { error, run } = useSaveState()
    const onError = vi.fn()
    await run(
      async () => {
        throw new Error('duplicate key')
      },
      { formatError: () => '', onError },
    )
    expect(error.value).toBe('')
    expect(onError).toHaveBeenCalledWith(expect.any(Error), '')
  })

  it('clears previous error on a new run and via clearError', async () => {
    const { error, run, clearError } = useSaveState()
    await run(async () => {
      throw new Error('first')
    })
    expect(error.value).toBe('first')
    await run(async () => undefined)
    expect(error.value).toBe('')

    await run(async () => {
      throw new Error('again')
    })
    clearError()
    expect(error.value).toBe('')
  })
})
