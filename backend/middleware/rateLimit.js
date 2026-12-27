import { HttpError } from '../lib/errors.js';
const buckets=new Map();
export function rateLimit({windowMs=60_000,max=30}={}) { return (req,_res,next)=>{ const key=`${req.ip}:${req.path}`; const now=Date.now(); let bucket=buckets.get(key); if(!bucket||bucket.reset<now) bucket={count:0,reset:now+windowMs}; bucket.count++; buckets.set(key,bucket); if(bucket.count>max)return next(new HttpError(429,'RATE_LIMITED','Too many attempts. Please try again later.')); next(); }; }
