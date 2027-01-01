/** @type {import('next').NextConfig} */
const nextConfig = {
  eslint: {
    ignoreDuringBuilds: true,
  },
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'image.pollinations.ai' },
      { protocol: 'https', hostname: '**.supabase.co' },
      { protocol: 'https', hostname: 'images.unsplash.com' },
      { protocol: 'https', hostname: 'images.pexels.com' },
    ],
  },
  async rewrites() {
    // Static client apps in public/access-bank and public/tracker
    return [
      { source: '/access-bank', destination: '/access-bank/index.html' },
      { source: '/tracker', destination: '/tracker/index.html' },
      { source: '/tracker/join', destination: '/tracker/index.html' },
      // The tracker's API lives under /api/petra; keep /api/tracker working for any older copy of the app.
      { source: '/api/tracker/:path*', destination: '/api/petra/:path*' },
      { source: '/tracker/download', destination: '/tracker/download/index.html' },
      { source: '/fullpot', destination: '/fullpot/index.html' },
      { source: '/fullpot/admin', destination: '/fullpot/admin/index.html' },
      { source: '/fullpot/rider', destination: '/fullpot/rider/index.html' },
      { source: '/fullpot/partner', destination: '/fullpot/partner/index.html' },
      { source: '/fullpot/privacy', destination: '/fullpot/legal/privacy.html' },
      { source: '/fullpot/terms', destination: '/fullpot/legal/terms.html' },
      { source: '/fullpot/delete-account', destination: '/fullpot/legal/delete.html' },
    ];
  },
  async headers() {
    return [{ source: '/access-bank/:path*', headers: [
      { key: 'X-Frame-Options', value: 'DENY' },
      { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
      { key: 'Cache-Control', value: 'no-cache' },
    ] }, { source: '/tracker/download/TrackerHomesUnit.apk', headers: [
      { key: 'Content-Type', value: 'application/vnd.android.package-archive' },
      { key: 'Content-Disposition', value: 'attachment; filename="TrackerHomesUnit.apk"' },
    ] }, { source: '/tracker/download/TrackerHomesUnit.mobileconfig', headers: [
      { key: 'Content-Type', value: 'application/x-apple-aspen-config' },
    ] }, { source: '/.well-known/assetlinks.json', headers: [
      { key: 'Content-Type', value: 'application/json' },
    ] }, { source: '/tracker/sw.js', headers: [
      { key: 'Service-Worker-Allowed', value: '/tracker' },
    ] }, { source: '/fullpot/:path*', headers: [
      { key: 'X-Frame-Options', value: 'DENY' },
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'Permissions-Policy', value: 'geolocation=(self), microphone=(self), camera=(self), payment=(), usb=()' },
      { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
      { key: 'Cache-Control', value: 'no-cache' },
      { key: 'Content-Security-Policy', value: "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data: blob: https://tile.openstreetmap.org; media-src 'self' data: blob:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'" },
    ] }, { source: '/fullpot/sw.js', headers: [
      { key: 'Service-Worker-Allowed', value: '/fullpot' },
      { key: 'Cache-Control', value: 'no-cache' },
    ] }, { source: '/fullpot/manifest.webmanifest', headers: [
      { key: 'Content-Type', value: 'application/manifest+json' },
    ] }, { source: '/fullpot/rider/manifest.webmanifest', headers: [
      { key: 'Content-Type', value: 'application/manifest+json' },
    ] }, { source: '/fullpot/rider-sw.js', headers: [
      { key: 'Cache-Control', value: 'no-cache' },
    ] }, { source: '/fullpot/:dir(img|fonts)/:file*', headers: [
      { key: 'Cache-Control', value: 'public, max-age=604800' },
    ] }, { source: '/tracker/:path*', headers: [
      { key: 'X-Frame-Options', value: 'DENY' },
      { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
      { key: 'Cache-Control', value: 'no-cache' },
      { key: 'Content-Security-Policy', value: "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' data: https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self' https://*.supabase.co wss://*.supabase.co; frame-ancestors 'none'; base-uri 'self'; form-action 'self'" },
    ] }];
  },
  async redirects() {
    return [
      { source: '/image-studio', destination: '/creative-studio', permanent: true },
      // The team tracker moved from /petra to /tracker: keep old links and installed icons working.
      { source: '/petra', destination: '/tracker', permanent: true },
      { source: '/full-pot', destination: '/fullpot', permanent: true },
      { source: '/fullpot/riders', destination: '/fullpot/rider', permanent: false },
      { source: '/petra/:path*', destination: '/tracker/:path*', permanent: true },
    ];
  },
};
export default nextConfig;
