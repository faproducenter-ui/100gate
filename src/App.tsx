import { Routes, Route } from 'react-router'
import ZonePage from './zone/ZonePage'

export default function App() {
  return (
    <Routes>
      <Route path="*" element={<ZonePage />} />
    </Routes>
  )
}
