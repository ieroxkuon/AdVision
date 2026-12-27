/**
 * Explicit Vercel Serverless entry for POST /api/analyze/chat
 * Prevents nested sub-route 404s on Vercel when forwarding to Express Gateway.
 */
module.exports = require('../../server/gateway.js');
