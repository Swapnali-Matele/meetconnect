import { applyMiddleware, combineReducers, legacy_createStore as createStore } from 'redux'
import { thunk } from 'redux-thunk'
import authReducer from './reducers/authReducer.js'

const rootReducer = combineReducers({
  auth: authReducer,
})

const store = createStore(rootReducer, applyMiddleware(thunk))

export default store
