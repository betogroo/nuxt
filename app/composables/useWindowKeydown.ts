import { onMounted, onUnmounted } from 'vue'

/**
 * Registra um handler global de `keydown` durante o ciclo de vida do componente,
 * removendo-o automaticamente ao desmontar.
 */
export function useWindowKeydown(handler: (event: KeyboardEvent) => void) {
  onMounted(() => {
    window.addEventListener('keydown', handler)
  })

  onUnmounted(() => {
    window.removeEventListener('keydown', handler)
  })
}
