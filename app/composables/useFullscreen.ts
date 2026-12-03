import { onMounted, onUnmounted, ref } from 'vue'

/**
 * Controle da Fullscreen API do navegador com sincronização do estado
 * (inclui saída por tecla Esc) e limpeza do listener ao desmontar.
 */
export function useFullscreen() {
  const isFullscreen = ref(false)

  const syncState = () => {
    isFullscreen.value = !!document.fullscreenElement
  }

  const toggle = async (): Promise<void> => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen()
        isFullscreen.value = true
      } else {
        await document.exitFullscreen()
        isFullscreen.value = false
      }
    } catch (err: unknown) {
      console.warn('Erro ao alternar modo tela cheia:', err)
    }
  }

  onMounted(() => {
    document.addEventListener('fullscreenchange', syncState)
  })

  onUnmounted(() => {
    document.removeEventListener('fullscreenchange', syncState)
  })

  return { isFullscreen, toggle }
}
