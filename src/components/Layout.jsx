import { Outlet, NavLink, useNavigate } from 'react-router-dom'
import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'

export default function Layout() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)

  async function handleLogout() {
    await supabase.auth.signOut()
    navigate('/login')
  }

  const navClass = ({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')

  return (
    <div className="layout">
      <header className="topbar">
        <div className="topbar-inner">
          <button
            className="menu-toggle"
            onClick={() => setOpen((v) => !v)}
            aria-label="Меню"
          >
            ☰
          </button>
          <span className="brand">♪ Планы уроков</span>
          <nav className={`nav ${open ? 'open' : ''}`}>
            <NavLink to="/" end className={navClass} onClick={() => setOpen(false)}>
              Планы
            </NavLink>
            <NavLink to="/categories" className={navClass} onClick={() => setOpen(false)}>
              Категории
            </NavLink>
            <NavLink to="/stats" className={navClass} onClick={() => setOpen(false)}>
              Статистика
            </NavLink>
            <span className="nav-user">
              {user?.email}
              <button className="btn btn-ghost btn-sm" onClick={handleLogout}>
                Выйти
              </button>
            </span>
          </nav>
        </div>
      </header>
      <main className="content">
        <Outlet />
      </main>
    </div>
  )
}
