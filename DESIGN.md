---
name: APPFIN
description: Controle financeiro doméstico com a Mesa de Planejamento — superfícies arredondadas, claras e acolhedoras.
colors:
  background: "hsl(35 38% 96%)"
  foreground: "hsl(195 28% 12%)"
  card: "hsl(0 0% 100%)"
  primary: "hsl(173 60% 25%)"
  primary-foreground: "hsl(40 40% 98%)"
  secondary: "hsl(165 24% 92%)"
  muted: "hsl(38 22% 93%)"
  muted-foreground: "hsl(200 11% 36%)"
  accent: "hsl(170 32% 88%)"
  destructive: "hsl(4 70% 44%)"
  destructive-soft: "hsl(4 78% 94%)"
  success: "hsl(158 62% 24%)"
  success-soft: "hsl(152 50% 91%)"
  warning: "hsl(32 86% 27%)"
  warning-soft: "hsl(40 92% 90%)"
  border: "hsl(200 16% 84%)"
  input: "hsl(200 12% 48%)"
  ring: "hsl(173 60% 32%)"
  sidebar: "hsl(177 46% 18%)"
  sidebar-foreground: "hsl(40 40% 96%)"
  sidebar-muted: "hsl(170 20% 78%)"
  sidebar-accent: "hsl(172 36% 29%)"
typography:
  ui:
    fontFamily: "Figtree, system-ui, Segoe UI, Helvetica Neue, Arial, sans-serif"
    variable: "--font-ui"
    weights: "300–800"
  numeral:
    fontFamily: "Figtree, system-ui, Segoe UI, Helvetica Neue, Arial, sans-serif"
    variable: "--font-numeral"
    fontFeature: "tabular-nums lining-nums"
    weight: 600
  display:
    fontFamily: "Figtree"
    fontSize: "2.25rem"
    fontWeight: 600
    lineHeight: "2.6rem"
  headline:
    fontFamily: "Figtree"
    fontSize: "1.75rem"
    fontWeight: 700
    lineHeight: "2.1rem"
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Figtree"
    fontSize: "1rem"
    fontWeight: 600
    lineHeight: "1.5rem"
  body:
    fontFamily: "Figtree"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: "1.3rem"
  label:
    fontFamily: "Figtree"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: "1.05rem"
rounded:
  sm: "0.5rem"
  md: "0.875rem"
  lg: "1rem"
  xl: "1.25rem"
  2xl: "1.5rem"
  3xl: "2rem"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  panel: "20px"
  xl: "24px"
shadows:
  card: "0 14px 34px -24px hsl(var(--foreground) / 0.26), 0 2px 6px hsl(var(--foreground) / 0.04)"
  float: "0 24px 60px -22px hsl(var(--foreground) / 0.38), 0 4px 12px hsl(var(--foreground) / 0.06)"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
    rounded: "{rounded.full}"
    height: "44px (40px em sm+)"
  button-outline:
    backgroundColor: "{colors.card}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.full}"
  input:
    backgroundColor: "{colors.card}"
    borderColor: "{colors.border}"
    rounded: "{rounded.xl}"
    height: "44px (40px em sm+)"
  canhoto:
    backgroundColor: "{colors.card}"
    rounded: "{rounded.2xl}"
    shadow: "{shadows.card}"
  placar:
    backgroundColor: "{colors.card}"
    rounded: "{rounded.3xl}"
    shadow: "{shadows.float}"
  faixa:
    rounded: "{rounded.2xl}"
    border: "1px tom suave"
---

# APPFIN — Mesa de Planejamento

## World

O oposto do Carnê de Prestações: nada de papel rígido, cantos retos ou carimbos. A Mesa de
Planejamento é uma mesa de trabalho clara e quente, com cartões brancos arredondados, sombra
suave, verde-petróleo de identidade, tipografia Figtree arredondada e pontinhos discretos de
mesa de planejamento nas áreas de identidade.

- **Claro é o padrão**; escuro existe por escolha da pessoa (cookie `theme`).
- **Formas:** pílulas para ações, chips e navegação; cartões `rounded-2xl`/`rounded-3xl`;
  campos `rounded-xl`.
- **Profundidade:** sombra suave com deslocamento e blur; nunca halo colorido sem offset.
- **Cor:** verde-petróleo para ações e seleção; superfícies de apoio em verde-sálvia e areia.
  Vermelho só para perigo, erro e divergência financeira.

## Regras que continuam valendo

- **The Token, Not Palette Rule.** Componentes usam tokens semânticos (`bg-card`,
  `text-destructive`, `bg-success-soft`), nunca hex solto.
- **The Soft Ground, Ink Text Rule.** Faixas e selos usam fundo suave, borda tintada e texto na
  tinta/estado correspondente; a cor nunca é a única pista.
- **The One Numeral Face Rule.** Valores monetários passam por `Money`; numeração de parcela por
  `Parcela`; ambos usam `.num` com `tabular-nums`.
- **The 12px Floor Rule.** A escala começa em `text-xs` (12px).
- **The Focus Rule.** Todo controle tem foco visível (`:focus-visible`, anel de 2px) e alvo de
  toque de 44px no celular.
- **The No-Color-Meaning Rule.** Selos têm letra e texto; estados não dependem só de cor.

## Componentes do ui-kit

- `Button`: pílula, 44px no celular / 40px em desktop; variantes primary, secondary, outline,
  destructive, ghost.
- `Input`, `Select`, `Checkbox`, `DateField`, `MonthPicker`: campos arredondados com foco em anel
  suave.
- `Badge`, `Selo`, `Carimbo`: etiquetas e vereditos em pílula com cores semânticas suaves.
- `Canhoto`: linha/cartão arredondado com talão em bloco suave à esquerda, corpo e valor à direita.
- `Placar`: rodapé flutuante arredondado, com colapso no celular.
- `Faixa`: aviso em cartão arredondado com ícone e texto na tinta.
- `Guilhoche`: textura de pontinhos de mesa de planejamento, reservada às áreas de identidade
  (capa do lote, placar, marca da navegação).
- `Picote`: separador pontilhado discreto moderno, sem o tracejado de canhoto antigo.

## Shell

- **Sidebar:** cartão flutuante verde-petróleo com raio grande, itens em pílulas, logo com ícone
  arredondado, seletor de tema segmentado e Sair no rodapé fixo com rolagem interna.
- **BottomNav:** dock flutuante em pílula com quatro destinos primários e painel "Mais" em folha
  arredondada com backdrop blur.
- **Conteúdo:** coluna central com `max-w-6xl`, respiro generoso e fundo pontilhado da mesa.
