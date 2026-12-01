---
name: Agilidade Técnica
colors:
  surface: '#f8f9ff'
  surface-dim: '#cbdbf5'
  surface-bright: '#f8f9ff'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#eff4ff'
  surface-container: '#e5eeff'
  surface-container-high: '#dce9ff'
  surface-container-highest: '#d3e4fe'
  on-surface: '#0b1c30'
  on-surface-variant: '#41484d'
  inverse-surface: '#213145'
  inverse-on-surface: '#eaf1ff'
  outline: '#71787d'
  outline-variant: '#c0c7cd'
  surface-tint: '#2c6480'
  primary: '#00354a'
  on-primary: '#ffffff'
  primary-container: '#0b4d68'
  on-primary-container: '#88bddc'
  inverse-primary: '#98cded'
  secondary: '#006c49'
  on-secondary: '#ffffff'
  secondary-container: '#6cf8bb'
  on-secondary-container: '#00714d'
  tertiary: '#482b00'
  on-tertiary: '#ffffff'
  tertiary-container: '#663f00'
  on-tertiary-container: '#fba315'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#c3e7ff'
  primary-fixed-dim: '#98cded'
  on-primary-fixed: '#001e2c'
  on-primary-fixed-variant: '#094c67'
  secondary-fixed: '#6ffbbe'
  secondary-fixed-dim: '#4edea3'
  on-secondary-fixed: '#002113'
  on-secondary-fixed-variant: '#005236'
  tertiary-fixed: '#ffddb8'
  tertiary-fixed-dim: '#ffb95f'
  on-tertiary-fixed: '#2a1700'
  on-tertiary-fixed-variant: '#653e00'
  background: '#f8f9ff'
  on-background: '#0b1c30'
  surface-variant: '#d3e4fe'
typography:
  display-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 32px
    fontWeight: '800'
    lineHeight: 40px
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 24px
    fontWeight: '700'
    lineHeight: 32px
    letterSpacing: -0.015em
  headline-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 20px
    fontWeight: '700'
    lineHeight: 28px
    letterSpacing: -0.01em
  headline-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 18px
    fontWeight: '600'
    lineHeight: 24px
  body-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 16px
    fontWeight: '500'
    lineHeight: 24px
  body-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  body-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 12px
    fontWeight: '400'
    lineHeight: 16px
  label-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 14px
    fontWeight: '700'
    lineHeight: 20px
    letterSpacing: 0.01em
  label-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 12px
    fontWeight: '600'
    lineHeight: 16px
    letterSpacing: 0.02em
  label-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 10px
    fontWeight: '700'
    lineHeight: 14px
    letterSpacing: 0.05em
  currency-display:
    fontFamily: Plus Jakarta Sans
    fontSize: 26px
    fontWeight: '800'
    lineHeight: 32px
    letterSpacing: -0.02em
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  gutter: 1rem
  margin: 1rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 1rem
  space-lg: 1.25rem
  space-xl: 1.75rem
---

## Brand & Style

The brand serves autonomous field service providers, electricians, HVAC installers, and residential maintenance contractors across Brazil. It balances uncompromising reliability with immediate clarity, giving field professionals a dignified, high-efficiency tool that transforms informal estimates into credible, commercial-grade digital proposals.

The visual style blends **Clean Modern SaaS** with **Tactile Field Usability**:
- **Clarity under pressure:** High contrast against direct sunlight, legible figures for Brazilian Real currency (R$), and immediate status recognition across active work orders.
- **Dignified utility:** Clean white elevation surfaces over a calm, light blue-gray tinted canvas, avoiding visually loud gimmicks while maintaining polished professionalism.
- **Thumb-first ergonomics:** All primary action triggers, status toggles, and modal dismissals stay anchored within natural single-hand reach zones.

## Colors

The palette establishes authority, operational status clarity, and optimal readability for Brazilian field technicians:

- **Primary (`#0B4D68` - Petrol Blue / Azul Petróleo):** Anchors headers, primary interactive surfaces, tab bar accents, and high-priority action buttons.
- **Secondary (`#10B981` - Emerald Green / Aprovada):** Denotes positive financial flow, approved proposals, and success confirmations.
- **Tertiary (`#F59E0B` - Amber / Pendente):** Marks proposals awaiting client feedback, urgent return reminders, and active follow-ups.
- **Danger (`#EF4444` - Crimson / Recusada):** Highlights lost estimates, expired quotes, and critical alerts.
- **Neutral Canvas (`#F4F6F9` - Soft Gray/Blue):** Provides an eye-soothing backdrop that separates content cards cleanly without harsh pure whites everywhere.
- **Card Surface (`#FFFFFF`):** High-clarity white surface with delicate `#E2E8F0` hairline borders.
- **Status Draft (`#64748B` - Slate / Rascunho):** Muted gray tone indicating unissued or in-progress work.

## Typography

The design system employs **Plus Jakarta Sans** across all text tiers. Its modern geometric curves coupled with wide apertures guarantee legibility on small handheld screens, even when read outside in bright sunlight.

- **Financial figures (R$):** Rendered using `currency-display` or `headline-md` with `font-weight: 800` to make values immediately legible at a glance.
- **Section Kickers & Badges:** Upper-case micro labels (`label-sm`) use `letter-spacing: 0.05em` and `font-weight: 700` for crisp legibility inside proposal status badges.
- **Form Labels & Instructions:** Kept at `body-md` (`14px`) with balanced heights to eliminate accidental taps on mobile touch targets.

## Layout & Spacing

The layout is built upon an 8pt spatial grid optimized for 360px–430px wide mobile viewports, extending fluidly to tablet and web management dashboards:

- **Horizontal Safety Margins:** A fixed `margin` of `1rem` (16px) keeps primary touch targets away from hardware edges.
- **Component Breathing Room:** Metric cards and proposal item rows use `space-md` (16px) internal padding and `space-sm` (8px) gaps.
- **Touch Targets:** All interactive areas—including checkbox toggles, list chevrons, WhatsApp quick-actions, and bottom bar triggers—honor a strict minimum dimension of 48×48px.
- **Sticky Bottom Action Container:** Single or dual CTAs (e.g., "Gerar Proposta", "Salvar Rascunho") are pinned over safe-area insets (`env(safe-area-inset-bottom)`), floating over a blurred backdrop.

## Elevation & Depth

Visual hierarchy relies on crisp surface layering combined with low-contrast outlines rather than heavy drop shadows:

- **Level 0 (Canvas):** Tone `#F4F6F9` representing the physical desk/field background.
- **Level 1 (Card & Containers):** Pure `#FFFFFF` surfaces bounded by a 1px solid border of `#E2E8F0` and an ambient shadow: `0px 2px 6px rgba(11, 77, 104, 0.04)`.
- **Level 2 (Interactive Floating Elements):** Quick Action FAB (`+ Novo Orçamento`) and sticky summary footers utilize `0px 8px 24px rgba(11, 77, 104, 0.14)`.
- **Level 3 (Modals & Bottom Drawers):** Modal sheets feature `0px -4px 32px rgba(15, 23, 42, 0.16)` alongside a 40% opacity slate scrim backdrop.

## Shapes

The interface balances friendly approachability and technological precision using soft rounded forms:

- **Standard Cards and Sheets:** 12px to 16px corner radius (`rounded-lg` to `rounded-xl`) creates clean, pocket-sized modular cards.
- **Buttons and Inputs:** Uniform 10px to 12px radii provide tactile affordance without appearing cartoonish.
- **Status Badges and Count Chips:** Full capsule pills (`9999px`) distinguish analytical markers and categorical badges from interactive structural cards.

## Components

### Buttons
- **Primary:** Filled `#0B4D68` with pure white text, bold weight (`label-lg`), height 50px, rounded corners (12px), active scale transition (0.98).
- **Secondary / Ghost:** Outlined with 1.5px `#0B4D68` border or soft `#0B4D6810` tinted background for secondary pathways (e.g., "Salvar Rascunho").
- **Success Action:** Filled `#10B981` used specifically for instant quotation approval ("Aprovar").

### Status Badges (Pills)
- **Pendente / Aguardando:** Background `#FEF3C7`, Text `#B45309`, Dot Indicator `#F59E0B`.
- **Aprovada:** Background `#D1FAE5`, Text `#065F46`, Dot Indicator `#10B981`.
- **Recusada:** Background `#FEE2E2`, Text `#991B1B`, Dot Indicator `#EF4444`.
- **Rascunho:** Background `#F1F5F9`, Text `#475569`, Dot Indicator `#94A3B8`.

### Metric Summary Cards
- Compact 2-column or 4-row cards displaying total proposals, conversion percentage, and pending amounts.
- Includes a dedicated status icon badge top-right and clear Brazilian Real values highlighted in bold.

### Proposal List Items
- Cards presenting client name, service title, creation/expiration dates, formatted currency (`R$ 3.450,00`), and quick-action icon links (Direct WhatsApp call/message, Share PDF, Status update).

### Input Fields & Selectors
- Background `#FFFFFF`, 1.5px border `#CBD5E1`, text color `#0F172A`, focus border `#0B4D68` with subtle outer ring blur (`0 0 0 3px rgba(11, 77, 104, 0.15)`).

### Bottom Navigation Bar
- Pinned bottom bar with 4 core destinations: **Início**, **Orçamentos**, **Clientes**, **Serviços**.
- Subtle active indicator featuring `#0B4D68` colored icons and typography labels.