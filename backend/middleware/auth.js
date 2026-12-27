import { CreatorProfile, Session, User } from '../models/index.js';
import { HttpError } from '../lib/errors.js';
import { parseCookies, sha256 } from '../lib/security.js';

export async function loadSession(req, _res, next) {
  try {
    const token = parseCookies(req.headers.cookie).levoura_session;
    if (token) {
      const session = await Session.findOne({tokenHash:sha256(token)}).lean();
      if (session?.expiresAt > new Date()) { const user=await User.findById(session.userId).lean(); if(user){user.id=String(user._id);user.creator=await CreatorProfile.findOne({userId:user._id}).lean();if(user.creator)user.creator.id=String(user.creator._id);req.session={...session,id:String(session._id)};req.user=user;} }
    }
    next();
  } catch (error) { next(error); }
}
export const requireAuth = (req,_res,next) => req.user ? next() : next(new HttpError(401,'AUTH_REQUIRED','Sign in to continue.'));
export const requireRole = (...roles) => (req,_res,next) => req.user && roles.includes(req.user.role) ? next() : next(new HttpError(req.user?403:401,'FORBIDDEN','You do not have permission for this action.'));
export function requireCsrf(req,_res,next) {
  if (['GET','HEAD','OPTIONS'].includes(req.method)) return next();
  if (req.path.startsWith('/webhooks/')) return next();
  if (['/auth/register','/auth/login','/auth/password-reset/request','/auth/password-reset/confirm'].includes(req.path)) return next();
  const value=req.get('x-csrf-token');
  return req.session && value && sha256(value)===req.session.csrfHash ? next() : next(new HttpError(403,'CSRF_INVALID','Refresh the page and try again.'));
}
