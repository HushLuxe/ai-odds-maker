/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  env: {
    NEXT_PUBLIC_OG_CHAIN_RPC: process.env.NEXT_PUBLIC_OG_CHAIN_RPC,
    NEXT_PUBLIC_OG_CHAIN_ID: process.env.NEXT_PUBLIC_OG_CHAIN_ID,
    NEXT_PUBLIC_OG_EXPLORER: process.env.NEXT_PUBLIC_OG_EXPLORER,
  },
}

module.exports = nextConfig
