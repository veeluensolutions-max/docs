// src/middlewares/rateLimiter.js
const rateLimit = require('express-rate-limit');

// 100 requests per 15 minutes per IP (adjust as needed)
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests, please try again later.' }
});

module.exports = limiter;
