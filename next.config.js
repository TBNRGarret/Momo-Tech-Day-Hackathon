/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  swcMinify: true,
  // Self-contained server bundle for the Docker image (smaller image, lower memory).
  output: "standalone",
  poweredByHeader: false,
  experimental: {
    // Load the AWS SDK from node_modules at runtime (traced into the standalone bundle)
    // instead of webpack-bundling it, so the credential chain and the smoke script share one copy.
    serverComponentsExternalPackages: ["@aws-sdk/client-bedrock-runtime"],
  },
};

module.exports = nextConfig;
