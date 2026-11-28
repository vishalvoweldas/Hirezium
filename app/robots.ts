import { MetadataRoute } from 'next'

export default function robots(): MetadataRoute.Robots {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://hirezium.com'

  return {
    rules: [
      {
        userAgent: '*',
        allow: [
          '/',
          '/jobs',
          '/jobs/*',
          '/services',
          '/about-us',
          '/contact-us',
          '/hire-talent',
        ],
        disallow: [
          '/api/',
          '/dashboard/',
          '/candidate/',
          '/auth/',
        ],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  }
}
