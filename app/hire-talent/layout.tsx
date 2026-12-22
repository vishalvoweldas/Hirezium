import type { Metadata } from 'next'

export const metadata: Metadata = {
    title: 'Advertise Your Job — Hire Talent',
    description: 'Submit your job requirements and promote your openings across Hirezium, Instagram, YouTube, and LinkedIn.',
    alternates: { canonical: '/hire-talent' },
}

export default function HireTalentLayout({ children }: { children: React.ReactNode }) {
    return children
}
