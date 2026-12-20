import { HttpError } from '../utils/httpError.js';

export function requireString(value, fieldName, { min = 1, max = 255 } = {}) {
  const text = String(value ?? '').trim();
  if (text.length < min || text.length > max) {
    throw new HttpError(400, `${fieldName} must be between ${min} and ${max} characters.`);
  }
  return text;
}

export function optionalString(value, max = 500) {
  if (value === null || value === undefined) return null;
  const text = String(value).trim();
  if (!text) return null;
  return text.slice(0, max);
}

export function requireEmail(value) {
  const email = String(value ?? '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 191) {
    throw new HttpError(400, 'Please enter a valid email address.');
  }
  return email;
}

export function parsePositiveInt(value, fieldName = 'ID') {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new HttpError(400, `Invalid ${fieldName}.`);
  }
  return parsed;
}

export function optionalNumber(value, fieldName, { min = -1e9, max = 1e9 } = {}) {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < min || parsed > max) {
    throw new HttpError(400, `${fieldName} must be a valid number.`);
  }
  return parsed;
}
