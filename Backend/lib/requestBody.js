import express from 'express';
import { maxRequestBytes } from '../config.js';
import HttpError from './httpError.js';

export const parseJsonBody = express.json({ limit: maxRequestBytes });

export function requireJsonObject(request) {
  const body = request.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(400, 'Please provide valid JSON.');
  }

  return body;
}
