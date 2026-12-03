import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // GitHub Pages hanya melayani file statis, bukan server Next.js.
  output: "export",
  // URL project Pages: https://net-x0z.github.io/NEXORA/
  // Base path hanya aktif saat build di GitHub Actions.
  basePath: process.env.GITHUB_ACTIONS ? "/NEXORA" : "",
  trailingSlash: true,
  images: { unoptimized: true },
  reactStrictMode: true,
  poweredByHeader: false
};

export default nextConfig;
