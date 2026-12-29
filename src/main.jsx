import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { BrowserRouter } from 'react-router-dom'
import { CartProvider } from './context/CartContext'
import { HelmetProvider } from 'react-helmet-async'
import { ToastProvider } from './components/common/Toast'

// The server snapshot is public catalog data only. Seed the existing browser cache
// before mounting, then the provider revalidates through the unchanged API.
const snapshot = document.getElementById('public-catalog-snapshot');
if (snapshot) {
  try { localStorage.setItem('swamy-slabs:public-catalog:v1', JSON.stringify(JSON.parse(snapshot.textContent))); }
  catch { /* Storage is optional. */ }
  snapshot.remove();
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ToastProvider>
      <CartProvider>
        <HelmetProvider>
          <BrowserRouter>
            <App />
          </BrowserRouter>
        </HelmetProvider>
      </CartProvider>
    </ToastProvider>
  </StrictMode>,
)
