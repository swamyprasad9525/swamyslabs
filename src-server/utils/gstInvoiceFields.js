import { INDIAN_GST_STATES } from '../../src/data/gstStates.js';

// Explicit place of supply is selected by staff. Do not infer it from delivery or buyer details.
export function gstStateByCode(code) {
  return typeof code === 'string' ? INDIAN_GST_STATES.find(state => state.code === code) : undefined;
}
export function gstStateByName(name) {
  return typeof name === 'string' ? INDIAN_GST_STATES.find(state => state.name === name) : undefined;
}
export function isOptionalGstinValid(value, stateCode) {
  if (value == null || value === '') return true;
  if (typeof value !== 'string' || !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][A-Z0-9]Z[A-Z0-9]$/.test(value)) return false;
  return Boolean(gstStateByCode(value.slice(0, 2))) && (!stateCode || value.startsWith(stateCode));
}
export function isOptionalHsnValid(value) {
  return value == null || value === '' || (typeof value === 'string' && /^(?:[0-9]{4}|[0-9]{6}|[0-9]{8})$/.test(value));
}
export function isExplicitTaxRateValid(value) {
  return (typeof value === 'number' || (typeof value === 'string' && /^\d+(?:\.\d+)?$/.test(value.trim())))
    && Number.isFinite(Number(value)) && Number(value) >= 0 && Number(value) <= 100;
}
