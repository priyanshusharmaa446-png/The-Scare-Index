import { createHmac, timingSafeEqual } from 'node:crypto';
import HttpError from '../lib/httpError.js';
import { sessionSecret } from '../config.js';
import { getUsers } from './dataStore.js';

const SESSION_COOKIE_NAME = 'tsi_session';
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

function getSessionSecret() {
  if (typeof sessionSecret !== 'string' || Buffer.byteLength(sessionSecret) < 32) {
    throw new Error('Set SESSION_SECRET to at least 32 characters in Backend/.env.');
  }

  return sessionSecret;
}

function signPayload(payload) {
  return createHmac('sha256', getSessionSecret())
    .update(payload)
    .digest('base64url');
}

function cookieOptions() {
  const secure = process.env.NODE_ENV === 'production';

  return {
    httpOnly: true,
    maxAge: SESSION_MAX_AGE_SECONDS * 1000,
    path: '/',
    sameSite: secure ? 'none' : 'lax',
    secure,
  };
}

function clearCookieOptions() {
  const secure = process.env.NODE_ENV === 'production';

  return {
    httpOnly: true,
    path: '/',
    sameSite: secure ? 'none' : 'lax',
    secure,
  };
}

function readSessionToken(request) {
  const cookieHeader = request.headers.cookie;
  if (typeof cookieHeader !== 'string') return null;

  const cookie = cookieHeader.split(';').map((part) => part.trim()).find((part) => (
    part.startsWith(`${SESSION_COOKIE_NAME}=`)
  ));
  if (!cookie) return null;

  const value = cookie.slice(SESSION_COOKIE_NAME.length + 1);
  try {
    return decodeURIComponent(value);
  } catch {
    return null;
  }
}

export function assertSessionSecretConfigured() {
  getSessionSecret();
}

export function setSessionCookie(response, email) {
  const payload = Buffer.from(JSON.stringify({
    email,
    expiresAt: Date.now() + SESSION_MAX_AGE_SECONDS * 1000,
  })).toString('base64url');
  response.cookie(SESSION_COOKIE_NAME, `${payload}.${signPayload(payload)}`, cookieOptions());
}

export function clearSessionCookie(response) {
  response.clearCookie(SESSION_COOKIE_NAME, clearCookieOptions());
}

export function getSessionUser(request) {
  const token = readSessionToken(request);
  if (!token) return null;

  const [payload, signature, ...extraParts] = token.split('.');
  if (!payload || !signature || extraParts.length > 0) return null;

  const expectedSignature = Buffer.from(signPayload(payload), 'base64url');
  const providedSignature = Buffer.from(signature, 'base64url');
  if (
    providedSignature.length !== expectedSignature.length ||
    !timingSafeEqual(providedSignature, expectedSignature)
  ) {
    return null;
  }

  let session;
  try {
    session = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
  } catch {
    return null;
  }

  if (
    !session ||
    typeof session.email !== 'string' ||
    !Number.isSafeInteger(session.expiresAt) ||
    session.expiresAt <= Date.now()
  ) {
    return null;
  }

  const user = getUsers().find((record) => record.email === session.email);
  return user ? { name: user.name, email: user.email } : null;
}

export function requireSessionUser(request) {
  const user = getSessionUser(request);
  if (!user) {
    throw new HttpError(401, 'Sign in before accessing this account.');
  }

  return user;
}
