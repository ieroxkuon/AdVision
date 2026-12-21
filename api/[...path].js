/**
 * =============================================================================
 * VERCEL SERVERLESS ENTRY — api/[[...path]].js
 * =============================================================================
 * Vercel filesystem functions: mọi request /api/* đều được forward vào
 * Express App của API Gateway (server/gateway.js) đã export sẵn.
 * File này chỉ là điểm vào (entry point) — toàn bộ routing, middleware
 * và business logic nằm trong server/gateway.js + server/routes/.
 * =============================================================================
 */

module.exports = require('../server/gateway.js');
