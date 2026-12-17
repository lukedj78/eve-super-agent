import type { NextConfig } from "next"
import createNextIntlPlugin from "next-intl/plugin"

const nextConfig: NextConfig = {
  transpilePackages: ["@eve-super-agent/ui"],
}

const withNextIntl = createNextIntlPlugin()

export default withNextIntl(nextConfig)
