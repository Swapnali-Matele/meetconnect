export const AUTH_LOADING = 'AUTH_LOADING'
export const LOGIN_SUCCESS = 'LOGIN_SUCCESS'
export const SIGNUP_SUCCESS = 'SIGNUP_SUCCESS'
export const AUTH_ERROR = 'AUTH_ERROR'
export const LOGOUT = 'LOGOUT'

export const authenticationLoading = () => ({
  type: AUTH_LOADING,
})

export const loginSuccess = (user, token) => ({
  type: LOGIN_SUCCESS,
  payload: { user, token },
})

export const signupSuccess = (user) => ({
  type: SIGNUP_SUCCESS,
  payload: { user },
})

export const authenticationError = (error) => ({
  type: AUTH_ERROR,
  payload: error,
})

export const logout = () => ({
  type: LOGOUT,
})

function getProfileError(error) {
  const data = error?.response?.data

  if (data?.errors?.length) {
    return data.errors.map((item) => item.message).join(' ')
  }

  return data?.message || 'Unable to load profile information.'
}

export function loadProfile(token) {
  return async (dispatch) => {
    let data
    try {
      const { getCurrentUser } = await import('../../services/authService.js')
      data = await getCurrentUser()
    } catch (error) {
      const message = getProfileError(error)
      dispatch(authenticationError(message))
      throw new Error(message, { cause: error })
    }

    const user = data?.user

    if (!user) {
      const message = 'Unable to load profile information.'
      dispatch(authenticationError(message))
      throw new Error(message)
    }

    dispatch(loginSuccess(user, token))
    return user
  }
}
