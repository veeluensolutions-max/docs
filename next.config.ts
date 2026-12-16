import type { NextConfig } from "next";
import { networkInterfaces } from "os";

const getSubnetIPs = () => {
  const origins: string[] = [
    "localhost", "127.0.0.1", "0.0.0.0",
    "localhost:3000", "127.0.0.1:3000", "0.0.0.0:3000",
    "http://localhost:3000", "http://127.0.0.1:3000", "http://0.0.0.0:3000"
  ];
  const nets = networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === "IPv4" && !net.internal) {
        const ip = net.address;
        origins.push(ip);
        origins.push(`${ip}:3000`);
        origins.push(`http://${ip}:3000`);
      }
    }
  }
  return origins;
};

const nextConfig: NextConfig = {
  turbopack: {
    root: process.cwd(),
  },
  allowedDevOrigins: getSubnetIPs(),
  async rewrites() {
    const backendHost = process.env.NEXT_PUBLIC_BACKEND_HOST || "127.0.0.1";
    const backendPort = process.env.NEXT_PUBLIC_BACKEND_PORT || "3001";
    return [
      {
        source: "/api/:path*",
        destination: `http://${backendHost}:${backendPort}/api/:path*`,
      },
      {
        source: "/v1/:path*",
        destination: `http://${backendHost}:${backendPort}/v1/:path*`,
      },
    ];
  },
};

export default nextConfig;
