import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import BanMoi from './BanMoi.tsx'
import CaiDat from './CaiDat.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BanMoi />
    {/* /cai-dat: trang hướng dẫn cài app, xem được khi chưa đăng nhập. */}
    {/^\/cai-dat\/?$/.test(location.pathname) ? <CaiDat /> : <App />}
  </StrictMode>,
)
