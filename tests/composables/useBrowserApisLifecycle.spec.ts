import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { mount } from '@vue/test-utils'
import { useFullscreen } from '../../app/composables/useFullscreen'
import { useWindowKeydown } from '../../app/composables/useWindowKeydown'

describe('useWindowKeydown', () => {
  it('registers on mount and removes the handler on unmount', () => {
    const handler = vi.fn()
    const addSpy = vi.spyOn(window, 'addEventListener')
    const removeSpy = vi.spyOn(window, 'removeEventListener')

    const Comp = defineComponent({
      setup() {
        useWindowKeydown(handler)
        return () => h('div')
      },
    })
    const wrapper = mount(Comp)

    window.dispatchEvent(new KeyboardEvent('keydown', { key: '1' }))
    expect(handler).toHaveBeenCalledTimes(1)
    expect(addSpy).toHaveBeenCalledWith('keydown', handler)

    wrapper.unmount()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '2' }))
    expect(handler).toHaveBeenCalledTimes(1)
    expect(removeSpy).toHaveBeenCalledWith('keydown', handler)
    addSpy.mockRestore()
    removeSpy.mockRestore()
  })
})

describe('useFullscreen', () => {
  afterEach(() => {
    Object.defineProperty(document, 'fullscreenElement', { value: null, configurable: true })
  })

  const mountComposable = () => {
    let api!: ReturnType<typeof useFullscreen>
    const Comp = defineComponent({
      setup() {
        api = useFullscreen()
        return () => h('div')
      },
    })
    const wrapper = mount(Comp)
    return { api, wrapper }
  }

  it('enters fullscreen when not active and exits when active', async () => {
    Object.defineProperty(document, 'fullscreenElement', { value: null, configurable: true })
    const request = vi.fn().mockResolvedValue(undefined)
    const exit = vi.fn().mockResolvedValue(undefined)
    document.documentElement.requestFullscreen = request
    document.exitFullscreen = exit

    const { api, wrapper } = mountComposable()
    await api.toggle()
    expect(request).toHaveBeenCalled()
    expect(api.isFullscreen.value).toBe(true)

    Object.defineProperty(document, 'fullscreenElement', {
      value: document.documentElement,
      configurable: true,
    })
    await api.toggle()
    expect(exit).toHaveBeenCalled()
    expect(api.isFullscreen.value).toBe(false)
    wrapper.unmount()
  })

  it('syncs state on fullscreenchange events (e.g. Esc) and stops after unmount', () => {
    const { api, wrapper } = mountComposable()

    Object.defineProperty(document, 'fullscreenElement', {
      value: document.documentElement,
      configurable: true,
    })
    document.dispatchEvent(new Event('fullscreenchange'))
    expect(api.isFullscreen.value).toBe(true)

    wrapper.unmount()
    Object.defineProperty(document, 'fullscreenElement', { value: null, configurable: true })
    document.dispatchEvent(new Event('fullscreenchange'))
    expect(api.isFullscreen.value).toBe(true)
  })

  it('swallows API errors', async () => {
    Object.defineProperty(document, 'fullscreenElement', { value: null, configurable: true })
    document.documentElement.requestFullscreen = vi.fn().mockRejectedValue(new Error('denied'))
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)

    const { api, wrapper } = mountComposable()
    await expect(api.toggle()).resolves.toBeUndefined()
    expect(api.isFullscreen.value).toBe(false)
    warn.mockRestore()
    wrapper.unmount()
  })
})
