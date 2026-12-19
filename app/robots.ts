import { MetadataRoute } from 'next'

const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://mycountrylist.com'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/directory', '/directory/*'],
        // /u/ is the internal address of /@username pages (see proxy.ts)
        disallow: ['/api/', '/lists/', '/settings/', '/login/', '/register/', '/u/'],
      },
    ],
    sitemap: `${BASE_URL}/sitemap.xml`,
  }
}
