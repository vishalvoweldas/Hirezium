import type { Metadata } from 'next'

export const metadata: Metadata = {
    title: 'Contact Hirezium — Support & Enquiries',
    description: 'Get in touch with the Hirezium team for job advertising, recruitment partnerships, or candidate support.',
    alternates: { canonical: '/contact-us' },
}

export default function ContactUsLayout({ children }: { children: React.ReactNode }) {
    return children
}
