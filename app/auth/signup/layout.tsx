import type { Metadata } from 'next'

export const metadata: Metadata = {
    title: 'Create Your Candidate Account',
    description: 'Register on Hirezium to discover opportunities, complete your profile, and track job applications.',
    robots: { index: false, follow: false },
}

export default function SignupLayout({ children }: { children: React.ReactNode }) {
    return children
}
