export function notFoundHandler(request, response, next) {
  const error = new Error(`Not Found - ${request.originalUrl}`)
  error.statusCode = 404
  next(error)
}

export function errorHandler(error, request, response, next) {
  const rawStatusCode = error?.statusCode ?? error?.status
  const statusCode = Number.isInteger(rawStatusCode) && rawStatusCode >= 400 && rawStatusCode <= 599
    ? rawStatusCode
    : 500

  const isClientError = statusCode >= 400 && statusCode < 500
  const isDevelopment = process.env.NODE_ENV === 'development'

  if (!isClientError && statusCode >= 500) {
    console.error('Unexpected error:', {
      name: error?.name,
      message: error?.message,
      stack: error?.stack,
      method: request?.method,
      url: request?.originalUrl,
    })
  }

  const message = isClientError
    ? (error?.message || 'Request failed')
    : isDevelopment
      ? (error?.message || 'Internal Server Error')
      : 'Internal Server Error'

  response.status(statusCode).json({
    message,
    ...(isDevelopment && { stack: error?.stack }),
  })
}
