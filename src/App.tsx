import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { LayoutPrincipal } from './components/layout/LayoutPrincipal'
import { Inicio } from './pages/Inicio'
import { DetalleEstacion } from './pages/DetalleEstacion'
import { Comparar } from './pages/Comparar'
import { VistaMeteorologica } from './pages/VistaMeteorologica'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Ya no hay login: los enlaces viejos a /login van al panel */}
        <Route path="/login" element={<Navigate to="/" replace />} />
        <Route path="/" element={<LayoutPrincipal />}>
          <Route index element={<Inicio />} />
          <Route path="estacion/:id" element={<DetalleEstacion />} />
          <Route path="comparar" element={<Comparar />} />
          <Route path="variables-meteorologicas" element={<VistaMeteorologica />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}

export default App
