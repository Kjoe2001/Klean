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
    // Static client apps in public/access-bank and public/petra
    return [
      { source: '/access-bank', destination: '/access-bank/index.html' },
      { source: '/petra', destination: '/petra/index.html' },
      { source: '/petra/join', destination: '/petra/index.html' },
      { source: '/petra/download', destination: '/petra/download/index.html' },
    ];
  },
  async headers() {
    return [{ source: '/access-bank/:path*', headers: [
      { key: 'X-Frame-Options', value: 'DENY' },
      { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
      { key: 'Cache-Control', value: 'no-cache' },
    ] }, { source: '/petra/download/TrackerHomesUnit.apk', headers: [
      { key: 'Content-Type', value: 'application/vnd.android.package-archive' },
      { key: 'Content-Disposition', value: 'attachment; filename="TrackerHomesUnit.apk"' },
    ] }, { source: '/petra/download/TrackerHomesUnit.mobileconfig', headers: [
      { key: 'Content-Type', value: 'application/x-apple-aspen-config' },
    ] }, { source: '/.well-known/assetlinks.json', headers: [
      { key: 'Content-Type', value: 'application/json' },
    ] }, { source: '/petra/sw.js', headers: [
      { key: 'Service-Worker-Allowed', value: '/petra' },
    ] }, { source: '/petra/:path*', headers: [
      { key: 'X-Frame-Options', value: 'DENY' },
      { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
      { key: 'Cache-Control', value: 'no-cache' },
      { key: 'Content-Security-Policy', value: "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' data: https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self' https://*.supabase.co wss://*.supabase.co; frame-ancestors 'none'; base-uri 'self'; form-action 'self'" },
    ] }];
  },
  async redirects() {
    return [
      { source: '/image-studio', destination: '/creative-studio', permanent: true },
    ];
  },
};
export default nextConfig;
