---
name: Nocturnal Scholar
colors:
  surface: '#fff8f7'
  surface-dim: '#e6d6d8'
  surface-bright: '#fff8f7'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#fff0f2'
  surface-container: '#faeaec'
  surface-container-high: '#f4e4e6'
  surface-container-highest: '#eedfe1'
  on-surface: '#211a1b'
  on-surface-variant: '#534246'
  inverse-surface: '#372e30'
  inverse-on-surface: '#fdedef'
  outline: '#867276'
  outline-variant: '#d8c1c4'
  surface-tint: '#95435b'
  primary: '#400019'
  on-primary: '#ffffff'
  primary-container: '#5c162e'
  on-primary-container: '#db7c95'
  inverse-primary: '#ffb1c3'
  secondary: '#4e6450'
  on-secondary: '#ffffff'
  secondary-container: '#d1e9cf'
  on-secondary-container: '#546a55'
  tertiary: '#00210c'
  on-tertiary: '#ffffff'
  tertiary-container: '#003919'
  on-tertiary-container: '#70a47a'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#ffd9e0'
  primary-fixed-dim: '#ffb1c3'
  on-primary-fixed: '#3f0019'
  on-primary-fixed-variant: '#782c44'
  secondary-fixed: '#d1e9cf'
  secondary-fixed-dim: '#b5cdb4'
  on-secondary-fixed: '#0c2010'
  on-secondary-fixed-variant: '#374c39'
  tertiary-fixed: '#b8f0c1'
  tertiary-fixed-dim: '#9dd3a6'
  on-tertiary-fixed: '#00210c'
  on-tertiary-fixed-variant: '#1d502e'
  background: '#fff8f7'
  on-background: '#211a1b'
  surface-variant: '#eedfe1'
typography:
  display-title:
    fontFamily: Playfair Display
    fontSize: 48px
    fontWeight: '700'
    lineHeight: '1.2'
    letterSpacing: -0.02em
  h1:
    fontFamily: Playfair Display
    fontSize: 32px
    fontWeight: '700'
    lineHeight: '1.3'
  h1-mobile:
    fontFamily: Playfair Display
    fontSize: 28px
    fontWeight: '700'
    lineHeight: '1.3'
  h2:
    fontFamily: Playfair Display
    fontSize: 24px
    fontWeight: '600'
    lineHeight: '1.4'
  body-main:
    fontFamily: Merriweather
    fontSize: 18px
    fontWeight: '400'
    lineHeight: '1.8'
  body-marginalia:
    fontFamily: Merriweather
    fontSize: 14px
    fontWeight: '400'
    lineHeight: '1.6'
  ui-label:
    fontFamily: Inter
    fontSize: 13px
    fontWeight: '500'
    lineHeight: 16px
    letterSpacing: 0.01em
  ui-small:
    fontFamily: Inter
    fontSize: 11px
    fontWeight: '600'
    lineHeight: 14px
    letterSpacing: 0.05em
rounded:
  sm: 0.125rem
  DEFAULT: 0.25rem
  md: 0.375rem
  lg: 0.5rem
  xl: 0.75rem
  full: 9999px
spacing:
  sidebar-width: 260px
  editor-max-width: 720px
  gutter: 2rem
  section-gap: 4rem
  unit: 4px
---

## Brand & Style
The design system is centered on the "Dark Academia" aesthetic, blending the intellectual rigor of a library at midnight with the romanticism of gothic literature. It evokes an emotional response of focus, timelessness, and creative gravity.

The style is **Minimalist-Gothic**. It rejects modern SaaS trends like vibrant gradients, glassmorphism, and excessive animation in favor of high-contrast structural elegance. The UI serves as a quiet frame for the writer’s work, utilizing heavy whitespace (or "parchment-space") and precise typography to create a distraction-free sanctuary. The interface should feel more like a physical desk with ink and paper than a digital tool.

## Colors
The palette utilizes a "split-surface" model. The application frame (sidebars, navigation, menus) is anchored in **Deep Charcoal**, providing a dark, immersive border. The primary workspace—the editor—is a high-contrast **Warm Parchment**, mimicking the eye-comfort of aged paper.

- **Primary (Dark Burgundy):** Used for intellectual highlights, active navigation states, and character-related metadata.
- **Secondary (Deep Forest):** Reserved for world-building elements, locations, and environmental metadata.
- **Surface Dark:** Used for all structural UI components to minimize visual weight outside the editor.
- **Surface Paper:** The canvas for creativity; all long-form reading and writing happens here.

## Typography
This design system employs a dual-personality typographic scale. 

1.  **The Creative Layer (Serif):** Uses *Playfair Display* for titles to provide a sense of editorial authority. *Merriweather* is used for body text due to its exceptional readability and "bookish" feel. Line heights in the editor are generous (1.8) to allow the text to breathe.
2.  **The Functional Layer (Sans-Serif):** *Inter* is used at small scales for all functional UI elements. It is strictly utilitarian, keeping the focus on the content.

Margin-based annotations (marginalia) use a smaller, italicized version of the body serif to distinguish authorial meta-commentary from the manuscript.

## Layout & Spacing
The layout follows a **Fixed-Fluid hybrid** model. 

- **Sidebar:** A fixed-width (260px) vertical bar on the left. It uses a high-density layout with 4px grid increments for tree-view navigation.
- **The Manuscript Canvas:** A centered, fixed-width column (max 720px) for the editor. This ensures optimal line length for reading and writing. 
- **Margins:** Extremely generous lateral margins are used to create the "minimalist" effect. On desktop, the parchment area should be flanked by the dark sidebar on the left and a neutral "void" on the right.
- **Breakpoints:** On mobile, the sidebar becomes a hidden drawer, and the parchment stretches to fill the screen with a minimum of 24px horizontal padding.

## Elevation & Depth
Depth is conveyed through **Tonal Layers** and crisp edges rather than shadows. 

- **Level 0 (Base):** The dark sidebar. Elements here are flat.
- **Level 1 (The Desk):** The parchment editor. It does not use a shadow but is defined by its stark color contrast against the dark frame.
- **Level 2 (Floating UI):** Minimalist toolbars and context menus. These use a very thin, 1px solid border (#333333 on dark, #D1C9B7 on parchment) rather than a blur or shadow. 

The goal is a "flat-physical" feel—like sheets of paper laid on a dark wood table.

## Shapes
The shape language is predominantly **Sharp and Formal**. 

- **Structural Elements:** Sidebars, editor containers, and input fields use 0px radius (Sharp) to maintain a classic, architectural feel.
- **Interactive Elements:** Pill-shaped tags (32px radius) are the only exception, used for metadata (characters, locations) to make them feel like distinct, tactile "objects" or physical bookmarks.
- **Buttons:** Subtle 0.25rem (Soft) roundedness is permitted for primary actions to provide a hint of modern tactility without breaking the antique aesthetic.

## Components

### Sidebar & Tree-View
The navigation uses a "low-opacity" approach. Text is light grey; active items are white with a 2px vertical burgundy indicator on the left. No background highlights on hover—only a subtle shift in text brightness.

### Rich-Text Editor
The editor is the centerpiece. No visible borders. The cursor should be a thin, burgundy line. Formatting options (bold, italic, etc.) appear only on text selection in a small, dark-themed floating bar.

### Metadata Tags (Pills)
Pill-shaped tags used for organization. 
- **Burgundy Tags:** Personas, Characters, Stakes.
- **Forest Green Tags:** Settings, Maps, Chronology.
Text inside tags should be uppercase `ui-small` for a formal look.

### Marginalia Boxes
Small, vertical boxes that sit in the right-hand margin of the editor. They use a very faint tan border and `body-marginalia` text. They are connected to the main text via a subtle, dotted burgundy line upon focus.

### Input Fields
In the sidebar, inputs are bottom-border only. In the editor settings, they are parchment-colored with a 1px border. No "glow" or "shimmer" on focus; the border simply darkens to the Primary Accent color.