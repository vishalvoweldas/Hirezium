import type { Metadata } from 'next'

export const metadata: Metadata = {
    title: 'Browse Latest Jobs',
    description: 'Search and apply for verified job openings across India and remote roles on Hirezium.',
    alternates: { canonical: '/jobs' },
}

export default function JobsLayout({ children }: { children: React.ReactNode }) {
    return children
}
