import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // ============================================================================


  // ============================================================================
  // PERFORMANCE & OPTIMIZATION
  // ============================================================================
  
  // Image optimization
  images: {
    formats: ['image/avif', 'image/webp'],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'res.cloudinary.com',
      },
      {
        protocol: 'https',
        hostname: 'images.pexels.com',
      },
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
    ],
    // Cache optimized images for 1 year (immutable)
    minimumCacheTTL: 60 * 60 * 24 * 365,
  },

  // ============================================================================
  // SECURITY HEADERS
  // ============================================================================
  
  async headers() {
    // Build the Content-Security-Policy directives
    const ContentSecurityPolicy = [
      `default-src 'self'`,
      // Next.js requires unsafe-inline + unsafe-eval; Tawk.to loads from embed.tawk.to; YouTube player scripts; Google Maps; Google Tag Manager & Ads
      `script-src 'self' 'unsafe-inline' 'unsafe-eval' https://embed.tawk.to https://*.tawk.to https://cdn.jsdelivr.net https://www.googletagmanager.com https://www.google-analytics.com https://www.googleadservices.com https://googleads.g.doubleclick.net https://www.youtube.com https://s.ytimg.com https://maps.googleapis.com https://*.google.com`,
      `style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://*.tawk.to`,
      // Cloudinary images + YouTube thumbnails (i.ytimg.com) + Tawk.to agent avatars + Google Maps tiles + Google Ads conversion pixels
      `img-src 'self' data: blob: https://res.cloudinary.com https://images.pexels.com https://images.unsplash.com https://*.tawk.to https://www.googletagmanager.com https://www.google-analytics.com https://www.googleadservices.com https://googleads.g.doubleclick.net https://*.doubleclick.net https://i.ytimg.com https://*.youtube.com https://*.google.com https://*.googleapis.com https://*.gstatic.com https://maps.gstatic.com`,
      `font-src 'self' https://fonts.gstatic.com https://*.tawk.to`,
      // Tawk.to uses wss:// WebSocket for real-time chat; YouTube player APIs; Google APIs & Ads tracking
      `connect-src 'self' https://*.tawk.to wss://*.tawk.to https://www.googletagmanager.com https://www.google-analytics.com https://*.analytics.google.com https://www.googleadservices.com https://stats.g.doubleclick.net https://*.doubleclick.net https://www.youtube.com https://*.google.com https://maps.googleapis.com`,
      `media-src 'self' https://res.cloudinary.com https://*.tawk.to`,
      // Tawk.to widget renders inside an iframe — must allow it, plus YouTube for product videos, Google Maps embeds, and GTM/Ads iframes
      `frame-src 'self' https://tawk.to https://*.tawk.to https://www.youtube.com https://youtube.com https://*.youtube.com https://www.youtube-nocookie.com https://youtube-nocookie.com https://*.youtube-nocookie.com https://www.googletagmanager.com https://bid.g.doubleclick.net https://www.google.com https://google.com https://*.google.com https://maps.google.com https://*.googleusercontent.com`,
      // Prevent THIS site from being embedded inside other sites (anti-clickjacking)
      // Note: 'none' here means no external site can embed us — Tawk.to embeds itself, not us
      `frame-ancestors 'self'`,
      `form-action 'self'`,
      `object-src 'none'`,
      `upgrade-insecure-requests`,
    ].join('; ');

    return [
      {
        source: '/:path*',
        headers: [
          // ── Core Security Headers ──────────────────────────────────
          {
            key: 'Content-Security-Policy',
            value: ContentSecurityPolicy,
          },
          {
            // Force HTTPS for 1 year (preload-ready)
            key: 'Strict-Transport-Security',
            value: 'max-age=31536000; includeSubDomains; preload',
          },
          {
            // Prevents MIME type sniffing
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            // Blocks site from being embedded in iframes on other origins
            key: 'X-Frame-Options',
            value: 'DENY',
          },
          {
            // Legacy XSS filter (still needed for old browsers)
            key: 'X-XSS-Protection',
            value: '1; mode=block',
          },
          {
            // Controls referrer info sent with requests
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            // Restricts browser features / sensor access
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), magnetometer=(), gyroscope=(), speaker=()',
          },
          // ── Cross-Origin Policies ──────────────────────────────────
          {
            // Prevents cross-origin info leakage via SharedArrayBuffer, etc.
            key: 'Cross-Origin-Embedder-Policy',
            value: 'unsafe-none',
          },
          {
            // Prevents cross-origin window references
            key: 'Cross-Origin-Opener-Policy',
            value: 'same-origin-allow-popups',
          },
          {
            // Controls how resources can be shared cross-origin
            key: 'Cross-Origin-Resource-Policy',
            value: 'cross-origin',
          },
          // ── Cache / Info Leakage Prevention ───────────────────────
          {
            // Hides server technology info
            key: 'X-Powered-By',
            value: '',
          },
          {
            // Prevents caching of sensitive pages on shared caches
            key: 'Cache-Control',
            value: 'no-store, no-cache, must-revalidate, proxy-revalidate',
          },
        ],
      },
      // Custom public static assets can be cached aggressively
      {
        source: '/static/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
    ];
  },

  // ============================================================================
  // CONTENT SECURITY POLICY (API routes can override if needed)
  // ============================================================================
  
  async redirects() {
    return [
      // ── www → non-www (301 permanent) ─────────────────────────────
      // Redirects https://www.labzenix.com/* → https://labzenix.com/*
      {
        source: '/:path*',
        destination: 'https://labzenix.com/:path*',
        permanent: true,
        has: [
          {
            type: 'host',
            value: 'www.labzenix.com',
          },
        ],
      },
      // Redirect http to https in production - Disabled for IP testing
      /*
      {
        source: '/:path*',
        destination: 'https://app.labzenix.com/:path*',
        permanent: true,
        has: [
          {
            type: 'header',
            key: 'x-forwarded-proto',
            value: 'http',
          },
        ],
      },
      */
    ];
  },

  // ============================================================================
  // COMPRESSION & BUILD OPTIMIZATION
  // ============================================================================
  
  compress: true,
  
  // Generate static manifests for PWA capability
  generateEtags: true,

  // ============================================================================
  // DEVELOPMENT & BUILD OPTIONS
  // ============================================================================
  
  // Properly handle experimental features
  experimental: {
    // Enable optimizations
    optimizeServerReact: true,
    serverActions: {
      allowedOrigins: ['82.25.105.115', 'localhost:3000'],
    },
  },

  // Production source maps for better error tracking (disable for smaller bundle)
  productionBrowserSourceMaps: false,

  // Strict React mode in development
  reactStrictMode: true,

  // ============================================================================
  // ENVIRONMENT VALIDATION
  // ============================================================================
  
  env: {
    // These are only available on the server if not prefixed with NEXT_PUBLIC_
    // This helps prevent accidental exposure of sensitive variables
  },

  // ============================================================================
  // TYPESCRIPT
  // ============================================================================
  
  typescript: {
    // Fail build on TypeScript errors
    tsconfigPath: './tsconfig.json',
  },
};

export default nextConfig;

// Ensure this is treated as a module
export {};