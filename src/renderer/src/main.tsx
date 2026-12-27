import '@fontsource-variable/stix-two-text/wght.css'
import '@fontsource-variable/stix-two-text/wght-italic.css'
import '@fontsource-variable/grenze-gotisch/wght.css'
import '@fontsource/italianno/latin-400.css'
import '@fontsource/italianno/latin-ext-400.css'
import '@fontsource/monsieur-la-doulaise/latin-400.css'
import '@fontsource/monsieur-la-doulaise/latin-ext-400.css'
import './styles/tokens.css'
import './styles/app.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Root } from './Root'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root />
  </StrictMode>
)
