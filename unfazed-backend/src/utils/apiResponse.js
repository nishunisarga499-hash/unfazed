/**
 * apiResponse.js – Consistent JSON envelope helpers.
 * Envelope: { success, message, data?, errors?, meta? }
 */

const sendSuccess = (res, {
  statusCode = 200,
  message = 'Success',
  data = null,
  meta = null,
} = {}) => {
  const payload = { success: true, message };
  if (data !== null) payload.data = data;
  if (meta !== null) payload.meta = meta;
  return res.status(statusCode).json(payload);
};

const sendError = (res, {
  statusCode = 500,
  message = 'Internal server error',
  errors = null,
  data = null,
  upgradeRequired = null,
  entitlement = null,
} = {}) => {
  const payload = { success: false, message };
  if (errors !== null) payload.errors = errors;
  if (data !== null) payload.data = data;
  if (upgradeRequired !== null) payload.upgradeRequired = upgradeRequired;
  if (entitlement !== null) payload.entitlement = entitlement;
  return res.status(statusCode).json(payload);
};

module.exports = { sendSuccess, sendError };
