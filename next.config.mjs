/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  serverExternalPackages: ['mysql2'],
  experimental: {
    serverActions: { bodySizeLimit: '50mb' },
  },
  webpack: (config, { isServer, webpack }) => {
    if (!isServer) {
      // pptxgenjs อ้างถึงโมดูล node:* ที่ไม่ได้ใช้ในเบราว์เซอร์ — ตัดออกจาก client bundle
      config.plugins.push(
        new webpack.NormalModuleReplacementPlugin(/^node:/, (resource) => {
          resource.request = resource.request.replace(/^node:/, '');
        }),
      );
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false, https: false, http: false, path: false, os: false, stream: false, zlib: false, url: false, crypto: false, 'fs/promises': false,
      };
    }
    return config;
  },
};
export default nextConfig;
