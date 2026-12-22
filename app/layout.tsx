import type { Metadata, Viewport } from 'next';
import { cookies } from 'next/headers';
import localFont from 'next/font/local';
import { PwaRegister } from '@/components/pwa/pwa-register';
import { THEME_COOKIE, THEME_COLOR, resolveTheme } from '@/components/nav/theme';
import './globals.css';

/**
 * Tipografia do mundo Mesa de Planejamento, servida do PRÓPRIO projeto (`app/fonts`, Figtree,
 * licença OFL): nenhum pedido a terceiros em tempo de execução.
 *
 * - `--font-ui`: Figtree variável, uma face arredondada e legível para toda a interface.
 * - `--font-numeral`: a mesma Figtree, com numerais tabulares para valores e parcelas.
 */
const uiFont = localFont({
  src: './fonts/figtree-latin.woff2',
  weight: '300 800',
  variable: '--font-ui',
  display: 'swap',
});

const numeralFont = localFont({
  src: './fonts/figtree-latin.woff2',
  weight: '300 800',
  variable: '--font-numeral',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'APPFIN',
  description: 'Controle financeiro domestico',
  // PWA (T-403): instalavel no celular, leitura offline do ultimo estado carregado.
  manifest: '/manifest.webmanifest',
  // Marca: o canhoto.png (favicon dos navegadores antigos) e o apple touch; o SVG do
  // canhoto (app/icon.svg) é servido e anunciado pelo próprio Next como <link rel="icon">.
  icons: {
    icon: [{ url: '/icons/favicon-32.png', sizes: '32x32', type: 'image/png' }],
    apple: '/icons/apple-touch-icon.png',
  },
  appleWebApp: { capable: true, title: 'APPFIN', statusBarStyle: 'default' },
};

/**
 * Viewport por pedido (lê o cookie de tema): a barra do navegador acompanha o tema escolhido.
 */
export async function generateViewport(): Promise<Viewport> {
  const theme = resolveTheme((await cookies()).get(THEME_COOKIE)?.value);
  return {
    width: 'device-width',
    initialScale: 1,
    viewportFit: 'cover',
    themeColor: THEME_COLOR[theme],
    colorScheme: theme,
  };
}

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const theme = resolveTheme((await cookies()).get(THEME_COOKIE)?.value);
  return (
    <html lang="pt-BR" data-theme={theme} className={`${uiFont.variable} ${numeralFont.variable}`}>
      <body className="min-h-screen bg-background font-sans text-foreground antialiased">
        <PwaRegister />
        {children}
      </body>
    </html>
  );
}
