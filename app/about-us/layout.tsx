import type { Metadata } from 'next'

export const metadata: Metadata = {
    title: 'About Hirezium — Our Recruitment Platform',
    description: 'Learn how Hirezium connects job seekers with employers through digital job discovery and social media recruitment advertising.',
    alternates: { canonical: '/about-us' },
}

export default function AboutUsLayout({ children }: { children: React.ReactNode }) {
    return children
}
