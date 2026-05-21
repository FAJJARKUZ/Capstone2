import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

try {
  const rootElement = document.getElementById('root')
  if (!rootElement) {
    console.error('Root element not found!')
    document.body.innerHTML = '<div style="color: red; padding: 20px;">Error: Root element not found!</div>'
  } else {
    console.log('Root element found, rendering app...')
    createRoot(rootElement).render(
      <StrictMode>
        <App />
      </StrictMode>,
    )
    console.log('App rendered successfully')
  }
} catch (error) {
  console.error('Error rendering app:', error)
  document.body.innerHTML = `<div style="color: red; padding: 20px;">Error: ${error.message}</div>`
}
