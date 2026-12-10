import { useEffect, useRef } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import ProtectedRoute from './components/ProtectedRoute.jsx'
import Layout from './components/Layout.jsx'
import Login from './pages/Login.jsx'
import Signup from './pages/Signup.jsx'
import Dashboard from './pages/Dashboard.jsx'
import MyInterviews from './pages/MyInterviews.jsx'
import About from './pages/About.jsx'
import MyProfile from './pages/MyProfile.jsx'
import PracticeResource from './pages/PracticeResource.jsx'
import { getCurrentUser } from './services/authService.js'
import {
  authenticationLoading,
  authenticationError,
  loginSuccess,
  logout,
} from './redux/actions/authActions.js'

function App() {
  const dispatch = useDispatch()
  const token = useSelector((state) => state.auth.token)
  const user = useSelector((state) => state.auth.user)
  const restorationStarted = useRef(false)

  useEffect(() => {
    if (!token || restorationStarted.current) return

    restorationStarted.current = true

    async function restoreSession() {
      dispatch(authenticationLoading())

      try {
        const data = await getCurrentUser()

        if (!data?.user) {
          dispatch(authenticationError('Unable to restore your session because the profile response is incomplete.'))
          return
        }

        dispatch(loginSuccess(data.user, token))
      } catch (error) {
        const status = error?.response?.status

        if (status === 401) {
          localStorage.removeItem('meetconnect_token')
          dispatch(logout())
          dispatch(authenticationError('Your saved session has expired. Please log in again.'))
          return
        }

        if (!error?.response) {
          dispatch(authenticationError('Unable to restore your session because the server could not be reached. Check your connection and try again.'))
          return
        }

        if (status >= 500) {
          dispatch(authenticationError('The server is currently unavailable. Your saved session will remain active until it can be checked again.'))
          return
        }

        dispatch(authenticationError(error?.response?.data?.message || 'Unable to restore your saved session.'))
      }
    }

    restoreSession()
  }, [dispatch, token])

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />

        <Route element={<ProtectedRoute />}>
          <Route element={<Layout />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/my-interviews" element={<MyInterviews />} />
            <Route path="/about" element={<About />} />
            <Route path="/profile" element={<MyProfile />} />
            <Route path="/my-profile" element={<MyProfile />} />
            <Route path="/practice-resource" element={<PracticeResource />} />
          </Route>
        </Route>

        <Route
          path="/"
          element={token && user ? <Navigate to="/dashboard" replace /> : <Navigate to="/login" replace />}
        />
        <Route path="*" element={<Navigate to={token && user ? '/dashboard' : '/login'} replace />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
