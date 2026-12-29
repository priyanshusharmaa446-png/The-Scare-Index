import { Router } from 'express';
import { signIn, signUp } from '../services/authService.js';
import { parseJsonBody, requireJsonObject } from '../lib/requestBody.js';
import {
  clearSessionCookie,
  getSessionUser,
  setSessionCookie,
} from '../services/sessionService.js';

const router = Router();

router.post('/signup', parseJsonBody, async (request, response) => {
  const result = await signUp(requireJsonObject(request));
  setSessionCookie(response, result.user.email);
  response.status(201).json(result);
});

router.post('/signin', parseJsonBody, async (request, response) => {
  const result = await signIn(requireJsonObject(request));
  setSessionCookie(response, result.user.email);
  response.json(result);
});

router.get('/session', (request, response) => {
  const user = getSessionUser(request);
  if (!user) clearSessionCookie(response);
  response.json({ user });
});

router.post('/signout', (request, response) => {
  clearSessionCookie(response);
  response.json({ user: null });
});

export default router;
