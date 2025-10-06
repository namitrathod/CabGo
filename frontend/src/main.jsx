import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { BrowserRouter } from 'react-router-dom'
import { UserContextProvider } from './context/UserContext'
import { DriverContextProvider } from './context/DriverContext'
import { SocketProvider } from './context/SocketContext'


createRoot(document.getElementById('root')).render(
  <StrictMode>
    <SocketProvider>
      <DriverContextProvider>
        <UserContextProvider>
          <BrowserRouter>
            <App />
          </BrowserRouter>
        </UserContextProvider>
      </DriverContextProvider>
    </SocketProvider>
  </StrictMode>,
)
