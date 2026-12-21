import { getCurrentScope, onScopeDispose, ref, shallowRef } from 'vue'

/**
 * Encapsula a pré-visualização local de arquivos (`URL.createObjectURL` / `URL.revokeObjectURL`),
 * garantindo a liberação de memória ao trocar/limpar o arquivo e ao destruir o escopo.
 */
export function useFilePreview() {
  const file = shallowRef<File | null>(null)
  const previewUrl = ref('')

  const revoke = () => {
    if (previewUrl.value) {
      URL.revokeObjectURL(previewUrl.value)
    }
    previewUrl.value = ''
  }

  const select = (newFile: File) => {
    revoke()
    file.value = newFile
    previewUrl.value = URL.createObjectURL(newFile)
  }

  const clear = () => {
    revoke()
    file.value = null
  }

  if (getCurrentScope()) {
    onScopeDispose(revoke)
  }

  return { file, previewUrl, select, clear }
}
