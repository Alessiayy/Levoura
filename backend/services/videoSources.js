import { HttpError } from '../lib/errors.js';

export const STREAMTAPE_HOSTS=new Set(['streamtape.com','www.streamtape.com']);
const STREAMTAPE_ID=/^[A-Za-z0-9_-]{8,80}$/;

export function parseStreamtapeUrl(input){
  let url;
  try{url=new URL(String(input).trim())}catch{throw new HttpError(400,'STREAMTAPE_URL_INVALID','Enter a valid Streamtape URL.');}
  if(url.protocol!=='https:'||!STREAMTAPE_HOSTS.has(url.hostname.toLowerCase()))throw new HttpError(400,'STREAMTAPE_DOMAIN_UNSUPPORTED','Only official streamtape.com links are supported.');
  if(url.username||url.password||url.port)throw new HttpError(400,'STREAMTAPE_URL_INVALID','Credentials and custom ports are not allowed.');
  const parts=url.pathname.split('/').filter(Boolean);
  if(parts.length<2||!['e','v'].includes(parts[0]))throw new HttpError(400,'STREAMTAPE_PATTERN_UNSUPPORTED','Use a Streamtape /v/{id} or /e/{id} link.');
  const videoId=parts[1];
  if(!STREAMTAPE_ID.test(videoId))throw new HttpError(400,'STREAMTAPE_ID_INVALID','The Streamtape video identifier is invalid.');
  return {originalUrl:String(input).trim(),videoId,normalizedUrl:`https://streamtape.com/v/${videoId}`,embedUrl:`https://streamtape.com/e/${videoId}`};
}

export function parseExternalVideoUrl(input,env=process.env){
  let url;
  try{url=new URL(String(input).trim())}catch{throw new HttpError(400,'EXTERNAL_URL_INVALID','Enter a valid external video URL.');}
  const allowlist=new Set(String(env.EXTERNAL_VIDEO_HOSTS||'').split(',').map(v=>v.trim().toLowerCase()).filter(Boolean));
  if(url.protocol!=='https:'||!allowlist.has(url.hostname.toLowerCase()))throw new HttpError(400,'EXTERNAL_DOMAIN_UNSUPPORTED','This external video host is not authorized. Add it to EXTERNAL_VIDEO_HOSTS.');
  if(url.username||url.password||url.port)throw new HttpError(400,'EXTERNAL_URL_INVALID','Credentials and custom ports are not allowed.');
  if(!/\.(mp4|m3u8)$/i.test(url.pathname))throw new HttpError(400,'EXTERNAL_FORMAT_UNSUPPORTED','External videos must use an HTTPS .mp4 or .m3u8 URL.');
  return {url:url.toString(),format:url.pathname.toLowerCase().endsWith('.m3u8')?'hls':'mp4'};
}
