import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  experimental: {
    optimisticRouting: true,
  },
}

export default nextConfig
