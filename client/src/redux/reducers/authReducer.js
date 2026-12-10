import {
  AUTH_LOADING,
  LOGIN_SUCCESS,
  SIGNUP_SUCCESS,
  AUTH_ERROR,
  LOGOUT,
} from '../actions/authActions.js'

const savedToken = localStorage.getItem('meetconnect_token')

const initialState = {
  user: null,
  token: savedToken,
  loading: Boolean(savedToken),
  error: null,
  signupComplete: false,
}

export default function authReducer(state = initialState, action) {
  switch (action.type) {
    case AUTH_LOADING:
      return {
        ...state,
        loading: true,
        error: null,
      }

    case LOGIN_SUCCESS:
      return {
        ...state,
        user: action.payload.user,
        token: action.payload.token,
        loading: false,
        error: null,
      }

    case SIGNUP_SUCCESS:
      return {
        ...state,
        user: action.payload.user,
        loading: false,
        error: null,
        signupComplete: true,
      }

    case AUTH_ERROR:
      return {
        ...state,
        loading: false,
        error: action.payload,
      }

    case LOGOUT:
      return {
        ...initialState,
        token: null,
        loading: false,
      }

    default:
      return state
  }
}
