'use strict';

const attempts = new Map();

function createRateLimiter({ max = 10, windowMs = 60000 } = {}) {
  return (req, res, next) => {
    const ip = req.ip || req.connection.remoteAddress;
    const now = Date.now();
    const key = ip;
    if (!attempts.has(key)) attempts.set(key, []);
    const timestamps = attempts.get(key).filter(t => now - t < windowMs);
    timestamps.push(now);
    attempts.set(key, timestamps);
    if (timestamps.length > max) {
      return res.status(429).json({ error: 'Too many requests, please try again later.' });
    }
    next();
  };
}

module.exports = { createRateLimiter };
