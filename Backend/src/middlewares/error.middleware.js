export function notFoundHandler(req, res, _next) {
  return res.status(404).json({
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  })
}

export function errorHandler(error, _req, res, _next) {
  const statusCode = error.statusCode || 500

  return res.status(statusCode).json({
    message: error.message || "Internal server error",
  })
}

export default errorHandler
