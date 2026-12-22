import type { Config } from 'tailwindcss';
import tailwindcssAnimate from 'tailwindcss-animate';

/**
 * Mundo MESA DE PLANEJAMENTO: tokens HSL de `app/globals.css`, cantos generosos, superfícies
 * suaves e tipografia arredondada (Figtree). O tema CLARO é o padrão; o escuro entra por
 * `data-theme="dark"` no <html> (escolha da pessoa, cookie `theme`). Sem variantes `dark:`:
 * os tokens trocam sozinhos.
 */
const withAlpha = (token: string) => `hsl(var(${token}) / <alpha-value>)`;

/**
 * Rede de segurança para telas legadas que ainda usam a paleta crua do Tailwind (red/amber/
 * emerald). Ela é remapeada para os tokens de estado, coerente nos dois temas.
 */
function stateScale(token: string): Record<string, string> {
  const soft = withAlpha(`${token}-soft`);
  const edge = `hsl(var(${token}) / 0.35)`;
  const full = withAlpha(token);
  return {
    50: soft, 100: soft, 200: soft,
    300: edge, 400: edge,
    500: full, 600: full, 700: full, 800: full, 900: full, 950: full,
  };
}

const config: Config = {
  darkMode: ['selector', ':root[data-theme="dark"]'],
  content: [
    './app/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './lib/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      container: {
        center: true,
        padding: '1rem',
        screens: { '2xl': '1400px' },
      },
      colors: {
        red: stateScale('--destructive'),
        amber: stateScale('--warning'),
        emerald: stateScale('--success'),
        border: withAlpha('--border'),
        input: withAlpha('--input'),
        ring: withAlpha('--ring'),
        background: withAlpha('--background'),
        foreground: withAlpha('--foreground'),
        primary: {
          DEFAULT: withAlpha('--primary'),
          foreground: withAlpha('--primary-foreground'),
        },
        secondary: {
          DEFAULT: withAlpha('--secondary'),
          foreground: withAlpha('--secondary-foreground'),
        },
        destructive: {
          DEFAULT: withAlpha('--destructive'),
          foreground: withAlpha('--destructive-foreground'),
          soft: withAlpha('--destructive-soft'),
        },
        success: {
          DEFAULT: withAlpha('--success'),
          foreground: withAlpha('--success-foreground'),
          soft: withAlpha('--success-soft'),
        },
        warning: {
          DEFAULT: withAlpha('--warning'),
          foreground: withAlpha('--warning-foreground'),
          soft: withAlpha('--warning-soft'),
        },
        muted: {
          DEFAULT: withAlpha('--muted'),
          foreground: withAlpha('--muted-foreground'),
        },
        accent: {
          DEFAULT: withAlpha('--accent'),
          foreground: withAlpha('--accent-foreground'),
        },
        popover: {
          DEFAULT: withAlpha('--popover'),
          foreground: withAlpha('--popover-foreground'),
        },
        card: {
          DEFAULT: withAlpha('--card'),
          foreground: withAlpha('--card-foreground'),
        },
        sidebar: {
          DEFAULT: withAlpha('--sidebar'),
          foreground: withAlpha('--sidebar-foreground'),
          muted: withAlpha('--sidebar-muted'),
          accent: withAlpha('--sidebar-accent'),
          'accent-foreground': withAlpha('--sidebar-accent-foreground'),
          border: withAlpha('--sidebar-border'),
        },
      },
      fontFamily: {
        sans: ['var(--font-ui)', 'system-ui', 'Segoe UI', 'Helvetica Neue', 'Arial', 'sans-serif'],
        numeral: ['var(--font-numeral)', 'system-ui', 'Segoe UI', 'Helvetica Neue', 'Arial', 'sans-serif'],
      },
      fontSize: {
        xs: ['0.75rem', { lineHeight: '1.05rem' }],
        sm: ['0.875rem', { lineHeight: '1.3rem' }],
        base: ['1rem', { lineHeight: '1.55rem' }],
        lg: ['1.125rem', { lineHeight: '1.65rem' }],
        xl: ['1.375rem', { lineHeight: '1.8rem' }],
        '2xl': ['1.75rem', { lineHeight: '2.1rem' }],
        '3xl': ['2.25rem', { lineHeight: '2.6rem' }],
      },
      borderRadius: {
        none: '0px',
        sm: '0.5rem',
        DEFAULT: '0.75rem',
        md: '0.875rem',
        lg: '1rem',
        xl: '1.25rem',
        '2xl': '1.5rem',
        '3xl': '2rem',
        full: '9999px',
      },
      boxShadow: {
        sm: '0 2px 8px -4px hsl(var(--foreground) / 0.16)',
        DEFAULT: '0 8px 24px -14px hsl(var(--foreground) / 0.22)',
        soft: '0 14px 34px -22px hsl(var(--foreground) / 0.28), 0 2px 6px hsl(var(--foreground) / 0.04)',
        card: '0 14px 34px -24px hsl(var(--foreground) / 0.26), 0 2px 6px hsl(var(--foreground) / 0.04)',
        float: '0 24px 60px -22px hsl(var(--foreground) / 0.38), 0 4px 12px hsl(var(--foreground) / 0.06)',
        lg: '0 24px 60px -22px hsl(var(--foreground) / 0.38), 0 4px 12px hsl(var(--foreground) / 0.06)',
      },
      keyframes: {
        'accordion-down': {
          from: { height: '0' },
          to: { height: 'var(--radix-accordion-content-height)' },
        },
        'accordion-up': {
          from: { height: 'var(--radix-accordion-content-height)' },
          to: { height: '0' },
        },
      },
      animation: {
        'accordion-down': 'accordion-down 0.2s ease-out',
        'accordion-up': 'accordion-up 0.2s ease-out',
      },
    },
  },
  plugins: [tailwindcssAnimate],
};

export default config;
