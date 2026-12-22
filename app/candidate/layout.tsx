'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import CandidateNavbar from '@/components/candidate/CandidateNavbar'
import CandidateMobileNav from '@/components/candidate/CandidateMobileNav'

export default function CandidateLayout({
    children,
}: {
    children: React.ReactNode
}) {
    const router = useRouter()

    useEffect(() => {
        checkAuth()
    }, [])

    const checkAuth = async () => {
        try {
            const res = await fetch('/api/auth/me', {

            })

            if (!res.ok) {
                router.push('/auth/login')
                return
            }

            const data = await res.json()

            // Check if user is a candidate
            if (data.user.role !== 'CANDIDATE') {
                // Redirect to appropriate dashboard
                if (data.user.role === 'RECRUITER') {
                    router.push('/dashboard/recruiter')
                } else if (data.user.role === 'ADMIN') {
                    router.push('/dashboard/admin')
                }
            }
        } catch (error) {
            router.push('/auth/login')
        }
    }

    return (
        <div className="min-h-screen bg-[#FAF9F6] overflow-x-clip">
            {/* Desktop & Tablet Header */}
            <CandidateNavbar />

            {/* Main Content */}
            <main className="pb-24 lg:pb-8">
                {children}
            </main>

            {/* Mobile & Tablet Bottom Navigation */}
            <CandidateMobileNav />
        </div>
    )
}
