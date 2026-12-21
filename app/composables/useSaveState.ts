import { ref } from 'vue'

export interface SaveStateRunOptions {
  /** Mensagem usada quando o erro lançado não é uma instância de `Error`. */
  fallbackMessage?: string
  /** Callback adicional executado após o erro ser registrado (ex.: toast, erros por campo). */
  onError?: (err: unknown, message: string) => void
  /** Permite sobrescrever a formatação da mensagem de erro. Retorne `''` para não exibir erro geral. */
  formatError?: (err: unknown) => string
}

/**
 * Estado de salvamento reutilizável para modais baseados em componente (v-model do pai),
 * que não cabem em `useFormModal`. Centraliza `isSaving`, `error` e o `try/catch/finally`.
 */
export function useSaveState() {
  const isSaving = ref(false)
  const error = ref('')

  const clearError = () => {
    error.value = ''
  }

  /**
   * Executa a ação gerenciando `isSaving`/`error`.
   * @returns `true` se a ação concluiu sem erro, `false` caso contrário.
   */
  const run = async (action: () => Promise<void>, options: SaveStateRunOptions = {}) => {
    isSaving.value = true
    error.value = ''
    try {
      await action()
      return true
    } catch (err: unknown) {
      const message = options.formatError
        ? options.formatError(err)
        : err instanceof Error
          ? err.message
          : options.fallbackMessage || 'Ocorreu um erro inesperado ao salvar.'
      error.value = message
      options.onError?.(err, message)
      return false
    } finally {
      isSaving.value = false
    }
  }

  return { isSaving, error, clearError, run }
}
