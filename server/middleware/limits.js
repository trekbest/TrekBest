// Shared limiter instances, so counters are common across all routes using them.
const { rateLimit } = require('./rateLimit');

// Public website forms: booking, contact, review.
const publicFormLimit = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 10,
  message: 'Too many submissions. Please wait a few minutes and try again.'
});

// Admin login attempts.
const loginLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: 'Too many login attempts. Please wait 15 minutes and try again.'
});

module.exports = { publicFormLimit, loginLimit };
