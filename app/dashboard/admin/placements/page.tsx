'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import PlacementDataUpload from '@/components/PlacementDataUpload'
import { ArrowLeft, BarChart3, TrendingUp, Sparkles, Loader2 } from 'lucide-react'

export default function AdminPlacementManagementPage() {
    const router = useRouter()
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        checkAuth()
    }, [])

    const checkAuth = async () => {
        const token = localStorage.getItem('token')
        if (!token) {
            router.push('/auth/login')
            return
        }

        try {
            const res = await fetch('/api/auth/me', {
                headers: { Authorization: `Bearer ${token}` }
            })

            if (res.ok) {
                const data = await res.json()
                if (data.user.role !== 'ADMIN') {
                    router.push('/dashboard')
                }
            } else {
                router.push('/auth/login')
            }
        } catch (error) {
            router.push('/auth/login')
        } finally {
            setLoading(false)
        }
    }

    if (loading) {
        return (
            <div className="min-h-screen bg-[#FAF9F6] flex items-center justify-center">
                <Loader2 className="w-8 h-8 animate-spin text-[#0B3048]" />
            </div>
        )
    }

    return (
        <div className="min-h-screen bg-[#FAF9F6]">
            {/* Top Bar */}
            <nav className="bg-[#0B3048] border-b border-white/10 sticky top-0 z-30 shadow-xs">
                <div className="container mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <Link
                            href="/dashboard/admin"
                            className="flex items-center gap-1.5 text-xs font-semibold text-[#F2F0E9] hover:text-[#B9F12F] transition-colors"
                        >
                            <ArrowLeft className="w-4 h-4" />
                            <span>Dashboard</span>
                        </Link>
                        <span className="text-white/30">|</span>
                        <span className="text-base sm:text-lg font-heading font-bold text-white flex items-center gap-2">
                            <TrendingUp className="w-4 h-4 text-[#B9F12F]" />
                            Placement Data Management
                        </span>
                    </div>

                    <Link href="/dashboard/admin/analytics">
                        <Button size="sm" variant="outline" className="bg-white/10 hover:bg-white/15 text-[#F2F0E9] border-white/20 text-xs font-semibold">
                            <BarChart3 className="w-3.5 h-3.5 mr-1.5 text-[#B9F12F]" />
                            View Analytics
                        </Button>
                    </Link>
                </div>
            </nav>

            <div className="container mx-auto px-4 py-8 max-w-4xl animate-fade-up">
                {/* Header */}
                <div className="mb-6 space-y-1">
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#B9F12F]/20 text-[#0B3048] text-xs font-bold font-mono uppercase tracking-wider mb-2">
                        <Sparkles className="w-3.5 h-3.5" /> Home Page Data Source
                    </div>
                    <h1 className="text-2xl sm:text-3xl font-heading font-extrabold text-[#0B3048]">
                        Upload Placement Data
                    </h1>
                    <p className="text-xs sm:text-sm text-[#4A463B]">
                        Provide verified yearly placement metrics. This data dynamically powers the interactive placement charts and conversion metrics on the public home page.
                    </p>
                </div>

                {/* Upload Component */}
                <PlacementDataUpload />
            </div>
        </div>
    )
}
