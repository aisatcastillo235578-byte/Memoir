// Static-site policy: local scripts/fonts/models; HTTPS project images only.
// CSS3DRenderer and GSAP require runtime inline styles. Inline scripts/eval stay blocked.
export const contentSecurityPolicy=[
 "default-src 'none'", "script-src 'self'", "style-src 'self' 'unsafe-inline'",
 "img-src 'self' https: data: blob:", "font-src 'self' data:", "connect-src 'self' blob:",
 "media-src 'self'", "object-src 'none'", "base-uri 'none'", "form-action 'none'",
 "frame-src 'none'", "frame-ancestors 'none'", 'upgrade-insecure-requests',
].join('; ');

export const securityHeaders={
 'Content-Security-Policy':contentSecurityPolicy,
 'X-Content-Type-Options':'nosniff',
 'X-Frame-Options':'DENY',
 'Referrer-Policy':'strict-origin-when-cross-origin',
 'Permissions-Policy':'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
 'Cross-Origin-Opener-Policy':'same-origin',
};
export const productionHeaders={...securityHeaders,'Strict-Transport-Security':'max-age=31536000'};
// frame-ancestors is ignored in meta policies; clickjacking protection requires HTTP headers.
export const metaPolicy=contentSecurityPolicy.split('; ').filter(value=>!value.startsWith('frame-ancestors')).join('; ');
