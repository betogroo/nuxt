/**
 * Persistência de preferências simples do usuário no navegador (`localStorage`),
 * segura para SSR e para ambientes em que o storage está indisponível.
 */
export function useStoredPreference(key: string) {
  const read = (): string | null => {
    if (!import.meta.client) return null
    try {
      return localStorage.getItem(key)
    } catch {
      return null
    }
  }

  const write = (value: string): void => {
    if (!import.meta.client) return
    try {
      localStorage.setItem(key, value)
    } catch {
      // storage indisponível (modo privado/cota): preferência simplesmente não é persistida
    }
  }

  return { read, write }
}
