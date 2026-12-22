/**
 * Tema do app: CLARO é o padrão da Mesa de Planejamento; o escuro entra por escolha da pessoa.
 * A escolha vive num cookie que o servidor lê (`app/layout.tsx`), então a página já chega no
 * tema certo, sem piscar.
 */

export type Theme = 'dark' | 'light';

export const THEME_COOKIE = 'theme';

/** Cor da barra do navegador por tema (mesa clara / mesa noturna). */
export const THEME_COLOR: Record<Theme, string> = {
  dark: '#0D161A',
  light: '#F8F5EF',
};

/** Qualquer valor que não seja `dark` é o padrão claro. */
export function resolveTheme(value: string | undefined | null): Theme {
  return value === 'dark' ? 'dark' : 'light';
}

/** Valor do cookie para `document.cookie`: um ano, no site todo. */
export function themeCookie(theme: Theme): string {
  return `${THEME_COOKIE}=${theme}; path=/; max-age=31536000; SameSite=Lax`;
}
