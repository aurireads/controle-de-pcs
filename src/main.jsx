import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import App from './App.jsx'
import CegPage from './CegPage.jsx' // Importando sua página nova
import './index.css'
import AlbumsPage from './AlbumsPage.jsx';
import AlbumDetailPage from './AlbumDetailPage.jsx';
import ReservaPage from './ReservaPage.jsx';
import VendaPage from './VendaPage.jsx';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<App />} />
        <Route path="/cegs" element={<CegPage />} />
        <Route path="/album-wishlist" element={<AlbumsPage key="wishlist" status="wishlist" />} />
        <Route path="/album-wishlist/:albumId" element={<AlbumDetailPage />} />
        <Route path="/albuns" element={<AlbumsPage key="owned" status="owned" />} />
        <Route path="/albuns/:albumId" element={<AlbumDetailPage />} />
        <Route path="/reserva" element={<ReservaPage />} />
        <Route path="/venda" element={<VendaPage />} />
      </Routes>
    </BrowserRouter>
  </React.StrictMode>,
)