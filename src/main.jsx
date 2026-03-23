import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import './index.css'
import { warmupModels } from './lib/ai.js'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// Fire-and-forget: warm up models in the background after render
// so first AI call doesn't hit a cold-start 503
setTimeout(() => warmupModels(), 2000)
