import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  authenticationError,
  loadProfile,
  loginSuccess,
} from './authActions.js'
import { getCurrentUser } from '../../services/authService.js'

vi.mock('../../services/authService.js', () => ({
  getCurrentUser: vi.fn(),
}))

const token = 'test-token'
const user = {
  id: 'user-1',
  name: 'Test Student',
  email: 'student@example.com',
  role: 'student',
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('loadProfile thunk', () => {
  it('does not change global authentication loading while refreshing the profile', async () => {
    const dispatch = vi.fn()
    getCurrentUser.mockResolvedValue({ user })

    await loadProfile(token)(dispatch)

    expect(dispatch).not.toHaveBeenCalledWith({ type: 'AUTH_LOADING' })
  })

  it('dispatches login success for a successful profile response', async () => {
    const dispatch = vi.fn()
    getCurrentUser.mockResolvedValue({ user })

    await loadProfile(token)(dispatch)

    expect(dispatch).toHaveBeenCalledWith(loginSuccess(user, token))
  })

  it('dispatches an authentication error and throws for an incomplete response', async () => {
    const dispatch = vi.fn()
    getCurrentUser.mockResolvedValue({ user: null })

    await expect(loadProfile(token)(dispatch)).rejects.toThrow(
      'Unable to load profile information.',
    )

    expect(dispatch).toHaveBeenCalledWith(
      authenticationError('Unable to load profile information.'),
    )
  })

  it('dispatches an authentication error and throws for an API rejection', async () => {
    const dispatch = vi.fn()
    getCurrentUser.mockRejectedValue({
      response: { data: { message: 'Session profile unavailable.' } },
    })

    await expect(loadProfile(token)(dispatch)).rejects.toThrow(
      'Session profile unavailable.',
    )

    expect(dispatch).toHaveBeenCalledWith(
      authenticationError('Session profile unavailable.'),
    )
  })

  it('returns the loaded user on success', async () => {
    const dispatch = vi.fn()
    getCurrentUser.mockResolvedValue({ user })

    const loadedUser = await loadProfile(token)(dispatch)

    expect(loadedUser).toBe(user)
  })
})
