import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import HttpError from '../lib/httpError.js';
import {
  getUsers,
  persistUsers,
  replaceUsers,
} from './dataStore.js';

const scrypt = promisify(scryptCallback);

function normalizeEmail(value) {
  if (typeof value !== 'string') {
    throw new HttpError(400, 'Enter a valid email address.');
  }

  const email = value.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new HttpError(400, 'Enter a valid email address.');
  }

  return email;
}

function validatePassword(value) {
  if (typeof value !== 'string' || value.length === 0 || value.length > 256) {
    throw new HttpError(400, 'Enter a password of 1 to 256 characters.');
  }

  return value;
}

function publicUser(user) {
  return { name: user.name, email: user.email };
}

export function requireSignedInUser(emailValue) {
  if (typeof emailValue !== 'string' || !emailValue.trim()) {
    throw new HttpError(401, 'Sign in before submitting or checking a TSI rating.');
  }

  const email = normalizeEmail(emailValue);
  if (!getUsers().some((user) => user.email === email)) {
    throw new HttpError(401, 'The signed-in account could not be verified. Please sign in again.');
  }

  return email;
}

export async function signUp(body) {
  const email = normalizeEmail(body.email);
  const password = validatePassword(body.password);
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  if (!name || name.length > 100) {
    throw new HttpError(400, 'Enter your name (up to 100 characters).');
  }

  const users = getUsers();
  if (users.some((user) => user.email === email)) {
    throw new HttpError(409, 'An account with this email already exists.');
  }

  const salt = randomBytes(16).toString('hex');
  const passwordHash = (await scrypt(password, salt, 64)).toString('hex');
  const user = { name, email, salt, passwordHash, createdAt: new Date().toISOString() };
  users.push(user);

  try {
    await persistUsers();
  } catch (error) {
    replaceUsers(users.filter((record) => record !== user));
    throw error;
  }

  return { user: publicUser(user) };
}

export async function signIn(body) {
  const email = normalizeEmail(body.email);
  const password = validatePassword(body.password);
  const user = getUsers().find((record) => record.email === email);
  if (!user) {
    throw new HttpError(401, 'Email or password is incorrect.');
  }

  const candidateHash = await scrypt(password, user.salt, 64);
  const storedHash = Buffer.from(user.passwordHash, 'hex');
  if (
    storedHash.length !== candidateHash.length ||
    !timingSafeEqual(candidateHash, storedHash)
  ) {
    throw new HttpError(401, 'Email or password is incorrect.');
  }

  return { user: publicUser(user) };
}
