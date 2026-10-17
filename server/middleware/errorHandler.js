/**
 * FuelGuard AI - Safe Centralized Error Handler
 * Sanitizes errors and protects sensitive server details from public leakage.
 */
const { config } = require("../config/env");

function errorHandler(err, req, res, next) {
  console.error("❌ [API Error]:", err.message || err);

  const statusCode = err.statusCode || (err.name === "ValidationError" ? 400 : 500);

  res.status(statusCode).json({
    success: false,
    error: err.message || "An unexpected internal server error occurred.",
    ...(config.NODE_ENV === "development" ? { stack: err.stack } : {}),
  });
}

function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    error: `Endpoint not found: ${req.method} ${req.originalUrl}`,
  });
}

module.exports = {
  errorHandler,
  notFoundHandler,
};
