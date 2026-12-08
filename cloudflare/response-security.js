/**
 * Express Helmet does not cover Workers Static Assets. Keep this policy
 * aligned with the CSP in server.js, including public promo media.
 */
const csp=[
 "default-src 'self'",
 "base-uri 'self'",
 "script-src 'self' https://www.youtube.com https://s.ytimg.com https://challenges.cloudflare.com",
 "style-src 'self' https://fonts.googleapis.com",
 "style-src-attr 'unsafe-inline'",
 "font-src 'self' https://fonts.gstatic.com",
 "img-src 'self' data: https:",
 "media-src 'self' https: blob:",
 "frame-src 'self' https://www.youtube-nocookie.com https://challenges.cloudflare.com",
 "form-action 'self' https://secure.wayforpay.com",
 "connect-src 'self' https://challenges.cloudflare.com",
 "object-src 'none'",
 "frame-ancestors 'none'",
 "upgrade-insecure-requests"
].join('; ');

export function secureCloudflareResponse(response,extra={}){
 const headers=new Headers(response.headers);
 // Downloads are untrusted content, not application pages. Never replace their sandbox with the permissive page policy.
 const attachment=/^\s*attachment(?:\s*;|\s*$)/i.test(headers.get('Content-Disposition')||'');
 const existingPolicy=headers.get('Content-Security-Policy');
 headers.set('Content-Security-Policy',attachment?"default-src 'none'; sandbox; frame-ancestors 'none'; base-uri 'none'; form-action 'none'":existingPolicy?csp+', '+existingPolicy:csp);
 headers.set('X-Content-Type-Options','nosniff');
 headers.set('Referrer-Policy','strict-origin-when-cross-origin');
 headers.set('X-Frame-Options','DENY');
 headers.set('Strict-Transport-Security','max-age=31536000');
 headers.set('Permissions-Policy','camera=(), microphone=(), geolocation=(), display-capture=()');
 if((headers.get('Content-Type')||'').toLowerCase().includes('text/html'))headers.set('X-Robots-Tag','noindex, nofollow');
 for(const [name,value] of Object.entries(extra))headers.set(name,value);
 if(attachment||headers.has('Set-Cookie'))headers.set('Cache-Control','private, no-store');
 if(attachment){headers.set('X-Robots-Tag','noindex, nofollow');headers.set('Referrer-Policy','no-referrer');}
 return new Response(response.body,{status:response.status,statusText:response.statusText,headers});
}
