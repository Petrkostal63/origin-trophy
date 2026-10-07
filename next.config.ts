import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Protect bearer-query documents before any streamed metadata or assets.
  async headers() {
    return ["/verify-email","/reset-password","/join/business/verify"].map(source=>({
      source,headers:[{key:"Referrer-Policy",value:"no-referrer"}],
    }));
  },
};

export default nextConfig;
