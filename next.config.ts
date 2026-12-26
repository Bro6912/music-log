import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The site has no login. Old links to it go to the songs.
  async redirects() {
    return [{ source: "/login", destination: "/", permanent: false }];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;