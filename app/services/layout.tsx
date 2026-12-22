import type { Metadata } from 'next'

export const metadata: Metadata = {
    title: 'Recruitment Marketing & Job Advertising Services',
    description: 'Reach active candidates through job posting, social media recruitment marketing, video job reels, and applicant delivery on Hirezium.',
    alternates: { canonical: '/services' },
}

export default function ServicesLayout({ children }: { children: React.ReactNode }) {
    return children
}
