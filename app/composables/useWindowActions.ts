/**
 * Ações de janela/navegador (popup, fechar janela aberta por outra, mailto, histórico)
 * isoladas da camada de apresentação.
 */
export function useWindowActions() {
  /** Abre uma janela popup. Retorna `false` se foi bloqueada ou indisponível. */
  const openPopup = (url: string, name: string, features: string): boolean => {
    if (typeof window === 'undefined') return false
    const win = window.open(url, name, features)
    return !!win && !win.closed && typeof win.closed !== 'undefined'
  }

  /** Fecha a janela atual se ela foi aberta por outra (`window.opener`). Retorna se fechou. */
  const closeIfOpenedByScript = (): boolean => {
    if (typeof window === 'undefined' || !window.opener) return false
    window.close()
    return true
  }

  /** Abre o cliente de e-mail padrão com um link `mailto:`. */
  const openMailto = (href: string): void => {
    if (typeof window === 'undefined') return
    window.location.href = href
  }

  /** Indica se há histórico de navegação para voltar. */
  const canGoBack = (): boolean => typeof window !== 'undefined' && window.history.length > 1

  return { openPopup, closeIfOpenedByScript, openMailto, canGoBack }
}
