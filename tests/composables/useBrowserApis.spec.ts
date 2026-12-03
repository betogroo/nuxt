import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick } from 'vue'
import { useFilePreview } from '../../app/composables/useFilePreview'
import { useStoredPreference } from '../../app/composables/useStoredPreference'
import { useWindowActions } from '../../app/composables/useWindowActions'

describe('useFilePreview', () => {
  let createSpy: ReturnType<typeof vi.fn>
  let revokeSpy: ReturnType<typeof vi.fn>
  let counter = 0

  beforeEach(() => {
    counter = 0
    createSpy = vi.fn(() => `blob:mock/${++counter}`)
    revokeSpy = vi.fn()
    globalThis.URL.createObjectURL = createSpy as unknown as typeof URL.createObjectURL
    globalThis.URL.revokeObjectURL = revokeSpy as unknown as typeof URL.revokeObjectURL
  })

  it('creates a preview URL and revokes the previous one when replacing the file', () => {
    const scope = effectScope()
    const preview = scope.run(() => useFilePreview())!
    const a = new File(['a'], 'a.png')
    const b = new File(['b'], 'b.png')

    preview.select(a)
    expect(preview.file.value).toBe(a)
    expect(preview.previewUrl.value).toBe('blob:mock/1')

    preview.select(b)
    expect(revokeSpy).toHaveBeenCalledWith('blob:mock/1')
    expect(preview.previewUrl.value).toBe('blob:mock/2')
    scope.stop()
  })

  it('clears file and revokes URL', () => {
    const scope = effectScope()
    const preview = scope.run(() => useFilePreview())!
    preview.select(new File(['a'], 'a.png'))
    preview.clear()

    expect(revokeSpy).toHaveBeenCalledWith('blob:mock/1')
    expect(preview.file.value).toBeNull()
    expect(preview.previewUrl.value).toBe('')
    scope.stop()
  })

  it('does not call revoke when there is nothing to clear', () => {
    const scope = effectScope()
    const preview = scope.run(() => useFilePreview())!
    preview.clear()
    expect(revokeSpy).not.toHaveBeenCalled()
    scope.stop()
  })

  it('revokes the URL when the owning scope is disposed', async () => {
    const scope = effectScope()
    const preview = scope.run(() => useFilePreview())!
    preview.select(new File(['a'], 'a.png'))
    scope.stop()
    await nextTick()
    expect(revokeSpy).toHaveBeenCalledWith('blob:mock/1')
  })
})

describe('useStoredPreference', () => {
  beforeEach(() => localStorage.clear())

  it('reads null when empty and persists written values', () => {
    const pref = useStoredPreference('test_pref_key')
    expect(pref.read()).toBeNull()
    pref.write('abc')
    expect(pref.read()).toBe('abc')
    expect(localStorage.getItem('test_pref_key')).toBe('abc')
  })

  it('does not throw when storage is unavailable', () => {
    const getSpy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('denied')
    })
    const setSpy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota')
    })
    const pref = useStoredPreference('k')
    expect(pref.read()).toBeNull()
    expect(() => pref.write('v')).not.toThrow()
    getSpy.mockRestore()
    setSpy.mockRestore()
  })
})

describe('useWindowActions', () => {
  afterEach(() => vi.restoreAllMocks())

  it('openPopup returns true for an open window and false when blocked', () => {
    const { openPopup } = useWindowActions()
    const openSpy = vi.spyOn(window, 'open')

    openSpy.mockReturnValueOnce({ closed: false } as Window)
    expect(openPopup('/x', 'n', 'f')).toBe(true)

    openSpy.mockReturnValueOnce(null)
    expect(openPopup('/x', 'n', 'f')).toBe(false)

    openSpy.mockReturnValueOnce({ closed: true } as Window)
    expect(openPopup('/x', 'n', 'f')).toBe(false)
  })

  it('closeIfOpenedByScript closes only when window.opener exists', () => {
    const { closeIfOpenedByScript } = useWindowActions()
    const closeSpy = vi.spyOn(window, 'close').mockImplementation(() => undefined)

    Object.defineProperty(window, 'opener', { value: null, configurable: true })
    expect(closeIfOpenedByScript()).toBe(false)
    expect(closeSpy).not.toHaveBeenCalled()

    Object.defineProperty(window, 'opener', { value: {}, configurable: true })
    expect(closeIfOpenedByScript()).toBe(true)
    expect(closeSpy).toHaveBeenCalledTimes(1)

    Object.defineProperty(window, 'opener', { value: null, configurable: true })
  })

  it('canGoBack reflects history length', () => {
    const { canGoBack } = useWindowActions()
    const lenSpy = vi.spyOn(window.history, 'length', 'get')
    lenSpy.mockReturnValue(1)
    expect(canGoBack()).toBe(false)
    lenSpy.mockReturnValue(3)
    expect(canGoBack()).toBe(true)
  })
})
