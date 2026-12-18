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
    // Access Bank Brand Studio: static app in public/access-bank
    return [{ source: '/access-bank', destination: '/access-bank/index.html' }];
  },
  async headers() {
    return [{ source: '/access-bank/:path*', headers: [
      { key: 'X-Frame-Options', value: 'DENY' },
      { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
      { key: 'Cache-Control', value: 'no-cache' },
    ] }];
  },
  async redirects() {
    return [
      { source: '/image-studio', destination: '/creative-studio', permanent: true },
    ];
  },
};
export default nextConfig;
