---
name: Nocturnal Scholar
colors:
  surface: '#131313'
  surface-dim: '#131313'
  surface-bright: '#393939'
  surface-container-lowest: '#0e0e0e'
  surface-container-low: '#1c1b1b'
  surface-container: '#201f1f'
  surface-container-high: '#2a2a2a'
  surface-container-highest: '#353534'
  on-surface: '#e5e2e1'
  on-surface-variant: '#d3c2c5'
  inverse-surface: '#e5e2e1'
  inverse-on-surface: '#313030'
  outline: '#9c8d90'
  outline-variant: '#504446'
  surface-tint: '#ecb9c6'
  primary: '#ecb9c6'
  on-primary: '#482630'
  primary-container: '#4d2b35'
  on-primary-container: '#c0919d'
  inverse-primary: '#7b535e'
  secondary: '#c0c9bf'
  on-secondary: '#2a322c'
  secondary-container: '#434b44'
  on-secondary-container: '#b2bbb1'
  tertiary: '#d3c4b2'
  on-tertiary: '#382f22'
  tertiary-container: '#3d3427'
  on-tertiary-container: '#aa9c8b'
  error: '#ffb4ab'
  on-error: '#690005'
  error-container: '#93000a'
  on-error-container: '#ffdad6'
  primary-fixed: '#ffd9e1'
  primary-fixed-dim: '#ecb9c6'
  on-primary-fixed: '#2f121c'
  on-primary-fixed-variant: '#613c47'
  secondary-fixed: '#dce5db'
  secondary-fixed-dim: '#c0c9bf'
  on-secondary-fixed: '#161d17'
  on-secondary-fixed-variant: '#414942'
  tertiary-fixed: '#f0e0cd'
  tertiary-fixed-dim: '#d3c4b2'
  on-tertiary-fixed: '#221a0f'
  on-tertiary-fixed-variant: '#4f4538'
  background: '#131313'
  on-background: '#e5e2e1'
  surface-variant: '#353534'
typography:
  display-lg:
    fontFamily: EB Garamond
    fontSize: 48px
    fontWeight: '500'
    lineHeight: 56px
    letterSpacing: -0.02em
  display-lg-mobile:
    fontFamily: EB Garamond
    fontSize: 32px
    fontWeight: '500'
    lineHeight: 40px
    letterSpacing: -0.01em
  headline-md:
    fontFamily: EB Garamond
    fontSize: 24px
    fontWeight: '500'
    lineHeight: 32px
  body-lg:
    fontFamily: Literata
    fontSize: 18px
    fontWeight: '400'
    lineHeight: 28px
  body-md:
    fontFamily: Literata
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  label-sm:
    fontFamily: JetBrains Mono
    fontSize: 12px
    fontWeight: '400'
    lineHeight: 16px
    letterSpacing: 0.05em
rounded:
  sm: 0.125rem
  DEFAULT: 0.25rem
  md: 0.375rem
  lg: 0.5rem
  xl: 0.75rem
  full: 9999px
spacing:
  unit: 4px
  gutter: 24px
  margin-mobile: 16px
  margin-desktop: 64px
  sidebar-width: 280px
---

## Brand & Style
The design system embodies the "Nocturnal Scholar" aesthetic—a sophisticated blend of dark academic traditions and gothic elegance. The target audience includes researchers, writers, and curators who appreciate a focused, quiet environment for deep work. The UI evokes a sense of timelessness, intellectual rigor, and quiet mystery.

The style is a hybrid of **Minimalism** and **Tonal Layering**, utilizing high-quality serif typography and expansive dark spaces. It avoids modern trends like glassmorphism in favor of a "physical paper and ink" digital metaphor, where depth is suggested through subtle tonal shifts rather than aggressive shadows.

## Colors
The palette is centered on desaturated, historical tones to provide a muted and scholarly atmosphere. The primary accent is a withered black-rose burgundy, while the secondary accent is a dim, forest-lichen green. 

- **Primary (#4d2b35):** Used for highlights, active states, and key call-to-actions.
- **Secondary (#384039):** Used for subtle categorization and success indicators.
- **Neutral (#121212):** The deep "Midnight Ink" base for the background.
- **Text & Contrast:** Sidebar inactive text is elevated to a mid-range parchment gray (#8c867e) to ensure legibility against the dark background, while active states use the warm "Old Paper" white (#e8e2d8).

## Typography
Typography is the cornerstone of this design system. We use **EB Garamond** for large display and headline roles to evoke a literary, historical authority. For long-form reading and interface body text, **Literata** provides exceptional legibility with a warm, bookish feel. **JetBrains Mono** is used sparingly for labels, metadata, and technical notation to provide a modern, precise counterpoint to the organic serifs.

## Layout & Spacing
The layout follows a **Fixed Grid** philosophy for content areas to mimic the margins of a printed book, centered within a fluid viewport. 

- **Desktop:** A 12-column grid with generous 64px outer margins.
- **Sidebar:** A fixed-width navigation panel (280px) remains constant to provide a grounded structural anchor.
- **Rhythm:** A 4px baseline grid ensures vertical harmony. Component padding should favor generous whitespace to maintain the "Academic" breathing room.

## Elevation & Depth
In this design system, depth is achieved through **Tonal Layers** rather than light and shadow. 
- **Level 0 (Background):** The deepest "Midnight Ink" (#121212).
- **Level 1 (Sidebar/Cards):** A slightly lifted "Obsidian" (#1a1a1a).
- **Level 2 (Modals/Popovers):** "Coal" (#242424) with a very thin, low-contrast 1px border in #333333.
- **Accents:** Active items use a subtle inner glow of the primary color rather than a drop shadow, simulating the way light hits a debossed leather book cover.

## Shapes
The shape language is primarily **Soft (0.25rem)**. This slight rounding prevents the UI from feeling overly aggressive or brutalist while maintaining the structural integrity of a traditional manuscript. Larger elements like cards and main containers use **rounded-lg (0.5rem)**, while buttons and small inputs use the base 4px radius.

## Components
- **Buttons:** Primary buttons are filled with the muted burgundy (#4d2b35) with "Old Paper" text. Secondary buttons use a ghost style with a 1px border in #333333.
- **Sidebar Items:** Inactive states use #8c867e. On hover, the text shifts to #e8e2d8. Active states feature a subtle left-aligned vertical rule in the primary color.
- **Input Fields:** Styled as "underlined" or minimally boxed with a dark background (#1a1a1a) to mimic a ledger. Focus states should use a soft primary-color bottom border.
- **Cards:** Use a Level 1 tonal background (#1a1a1a). No shadows; define boundaries using subtle value shifts.
- **Chips/Tags:** Use the secondary green (#384039) for metadata tags, utilizing JetBrains Mono for the text to emphasize the "archival" nature of the data.