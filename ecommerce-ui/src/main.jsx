import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import AuthProvider from './auth/AuthProvider'
import { CartProvider } from './context/CartContext'
import './styles/tokens.css'
import './styles/global.css'
import './styles/layout.css'
import './styles/home.css'
import './styles/catalog.css'
import './styles/cart.css'
import './styles/orders.css'
import './styles/review.css'
import './styles/auth.css'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <CartProvider>
          <App />
        </CartProvider>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)
