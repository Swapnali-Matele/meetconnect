import { useEffect, useRef, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { FaBars, FaChevronDown, FaTimes, FaUserCircle } from 'react-icons/fa'
import { logout } from '../redux/actions/authActions.js'
import Footer from './Footer.jsx'
import MeetConnectLogo from './MeetConnectLogo.jsx'

const navigation = [
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/my-interviews', label: 'My Interviews' },
  { to: '/about', label: 'About' },
  { to: '/practice-resource', label: 'Practice Resource' },
]

export default function Layout() {
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const user = useSelector((state) => state.auth.user)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [profileMenuOpen, setProfileMenuOpen] = useState(false)
  const hamburgerButtonRef = useRef(null)
  const firstMobileNavLinkRef = useRef(null)
  const profileButtonRef = useRef(null)
  const profileMenuRef = useRef(null)
  const wasMobileMenuOpenRef = useRef(false)

  function handleLogout() {
    setMobileMenuOpen(false)
    setProfileMenuOpen(false)
    localStorage.removeItem('meetconnect_token')
    dispatch(logout())
    navigate('/login', { replace: true })
  }

  function closeMobileMenu() {
    setMobileMenuOpen(false)
  }

  function handleProfileNavigation() {
    setProfileMenuOpen(false)
    setMobileMenuOpen(false)
  }

  useEffect(() => {
    if (mobileMenuOpen) {
      wasMobileMenuOpenRef.current = true
      firstMobileNavLinkRef.current?.focus()
    } else if (wasMobileMenuOpenRef.current) {
      wasMobileMenuOpenRef.current = false
      hamburgerButtonRef.current?.focus()
    }
  }, [mobileMenuOpen])

  useEffect(() => {
    function handleEscapeKey(event) {
      if (event.key === 'Escape' && profileMenuOpen) {
        setProfileMenuOpen(false)
        profileButtonRef.current?.focus()
      }

      if (mobileMenuOpen && event.key === 'Escape') {
        setMobileMenuOpen(false)
      }
    }

    document.addEventListener('keydown', handleEscapeKey)

    return () => {
      document.removeEventListener('keydown', handleEscapeKey)
    }
  }, [mobileMenuOpen, profileMenuOpen])

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <header className="border-b border-slate-200 bg-white">
        <nav className="mx-auto max-w-6xl px-4 py-4 sm:px-6">
          <div className="flex items-center justify-between gap-3">
            <NavLink
              to="/dashboard"
              onClick={closeMobileMenu}
              className="shrink-0 text-lg font-bold text-blue-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-300 focus-visible:ring-offset-2"
            >
              <span className="flex items-center gap-2">
                <MeetConnectLogo />
                <span>MeetConnect</span>
              </span>
            </NavLink>

            <button
              ref={hamburgerButtonRef}
              type="button"
              onClick={() => setMobileMenuOpen((current) => !current)}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-300 text-slate-700 transition hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-300 focus-visible:ring-offset-2 md:hidden"
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-navigation"
            >
              {mobileMenuOpen ? (
                <FaTimes aria-hidden="true" />
              ) : (
                <FaBars aria-hidden="true" />
              )}
            </button>

            <div className="hidden min-w-0 items-center justify-end gap-2 md:flex">
              {navigation.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-300 focus-visible:ring-offset-2 ${
                      isActive
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}

              <div className="relative" ref={profileMenuRef}>
                <button
                  ref={profileButtonRef}
                  type="button"
                  onClick={() => setProfileMenuOpen((current) => !current)}
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-300 text-slate-600 transition hover:bg-slate-100 hover:text-blue-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-300 focus-visible:ring-offset-2"
                  aria-label={profileMenuOpen ? 'Close user menu' : 'Open user menu'}
                  aria-haspopup="menu"
                  aria-expanded={profileMenuOpen}
                  aria-controls="desktop-profile-menu"
                >
                  <FaUserCircle className="text-xl" aria-hidden="true" />
                  <FaChevronDown className="ml-1 hidden text-[0.65rem] lg:block" aria-hidden="true" />
                </button>

                {profileMenuOpen && (
                  <div
                    id="desktop-profile-menu"
                    role="menu"
                    className="absolute right-0 z-20 mt-2 w-44 rounded-xl border border-slate-200 bg-white p-2 shadow-lg"
                  >
                    <NavLink
                      to="/profile"
                      role="menuitem"
                      onClick={handleProfileNavigation}
                      className="block rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-300"
                    >
                      My Profile
                    </NavLink>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleLogout}
                      className="w-full rounded-lg px-3 py-2 text-left text-sm font-semibold text-slate-700 transition hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-300"
                    >
                      Logout
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div
            id="mobile-navigation"
            className={`${mobileMenuOpen ? 'block' : 'hidden'} mt-3 border-t border-slate-200 pt-3 md:hidden`}
          >
            <div className="flex flex-col gap-2">
              {navigation.map((item, index) => (
                <NavLink
                  ref={index === 0 ? firstMobileNavLinkRef : undefined}
                  key={item.to}
                  to={item.to}
                  onClick={closeMobileMenu}
                  className={({ isActive }) =>
                    `w-full rounded-lg px-3 py-2.5 text-sm font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-300 focus-visible:ring-offset-2 ${
                      isActive
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}

              <button
                type="button"
                onClick={() => setProfileMenuOpen((current) => !current)}
                className="flex w-full items-center justify-between rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-300 focus-visible:ring-offset-2"
                aria-label={profileMenuOpen ? 'Close user menu' : 'Open user menu'}
                aria-haspopup="menu"
                aria-expanded={profileMenuOpen}
                aria-controls="mobile-profile-menu"
              >
                <span className="flex items-center gap-2">
                  <FaUserCircle aria-hidden="true" />
                  {user?.name || 'User menu'}
                </span>
                <FaChevronDown className="text-xs" aria-hidden="true" />
              </button>

              {mobileMenuOpen && profileMenuOpen && (
                <div
                  id="mobile-profile-menu"
                  role="menu"
                  className="ml-2 rounded-lg border border-slate-200 bg-slate-50 p-2"
                >
                  <NavLink
                    to="/profile"
                    role="menuitem"
                    onClick={handleProfileNavigation}
                    className="block rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-300"
                  >
                    My Profile
                  </NavLink>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleLogout}
                    className="w-full rounded-lg px-3 py-2 text-left text-sm font-semibold text-slate-700 transition hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-300"
                  >
                    Logout
                  </button>
                </div>
              )}
            </div>
          </div>
        </nav>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        <Outlet />
      </main>

      <Footer />
    </div>
  )
}
