// Los dibujos de la casa que el servidor lee del disco: como referencia para la IA y para el PDF
const ART = ['./public/art/*.webp'];

const longCache = [
  { key: 'Cache-Control', value: 'public, max-age=604800, stale-while-revalidate=2592000' },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    outputFileTracingIncludes: {
      '/api/generate': ART,
      '/api/stories/*/regenerate-image': ART,
      '/api/stories/*/pdf': ART,
    },
  },
  async headers() {
    return ['/art/:path*', '/fonts/:path*', '/voz/:path*'].map((source) => ({ source, headers: longCache }));
  },
};

export default nextConfig;
