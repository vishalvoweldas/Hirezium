'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { LogOut, Menu, X, ArrowUpRight } from 'lucide-react'
import { useState, useEffect } from 'react'
import { BrandLogo } from '@/components/BrandLogo'

interface NavbarProps {
    userRole?: 'CANDIDATE' | 'RECRUITER' | 'ADMIN' | null
    userName?: string
}

export function Navbar({ userRole, userName }: NavbarProps) {
    const router = useRouter()
    const pathname = usePathname()
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

    // Close mobile/tablet menu on Escape key and route change
    useEffect(() => {
        setMobileMenuOpen(false)
    }, [pathname])

    useEffect(() => {
        if (!mobileMenuOpen) return
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setMobileMenuOpen(false)
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
    }, [mobileMenuOpen])

    const handleLogout = async () => {
        try {
            await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' })
        } catch {
            // Proceed to client cleanup even on network failure
        }
        localStorage.removeItem('user')
        router.push('/')
    }

    // Navigation items based on role
    const getNavItems = () => {
        if (!userRole) {
            return [
                { label: 'Find Jobs', href: '/jobs' },
                { label: 'Services', href: '/services' },
                { label: 'About Us', href: '/about-us' },
                { label: 'Contact', href: '/contact-us' },
            ]
        }

        if (userRole === 'CANDIDATE') {
            return [
                { label: 'Browse Jobs', href: '/jobs' },
                { label: 'My Applications', href: '/dashboard/candidate/applied' },
                { label: 'Profile', href: '/dashboard/candidate/profile' },
            ]
        }

        if (userRole === 'RECRUITER') {
            return [
                { label: 'Dashboard', href: '/dashboard/recruiter' },
                { label: 'My Jobs', href: '/dashboard/recruiter/jobs' },
                { label: 'Applicants', href: '/dashboard/recruiter/applicants' },
            ]
        }

        if (userRole === 'ADMIN') {
            return [
                { label: 'Dashboard', href: '/dashboard/admin' },
                { label: 'Campaigns Hub', href: '/dashboard/admin/campaigns' },
                { label: 'Jobs', href: '/dashboard/admin/jobs' },
                { label: 'Applicants', href: '/dashboard/admin/applicants' },
            ]
        }

        return []
    }

    const navItems = getNavItems()

    return (
        <header className="sticky top-0 z-50 w-full px-3 sm:px-6 pt-3 sm:pt-4 pb-2 transition-all">
            <nav className="max-w-7xl mx-auto bg-[#082733]/85 backdrop-blur-xl border border-white/15 rounded-full px-4 sm:px-6 py-2 shadow-2xl shadow-black/40 text-white">
                <div className="flex items-center justify-between gap-4">
                    {/* Standardized Brand Logo & Tagline */}
                    <BrandLogo />

                    {/* Desktop Navigation Capsule Group */}
                    <div className="hidden lg:flex items-center bg-white/5 border border-white/10 rounded-full p-1 backdrop-blur-lg">
                        {navItems.map((item) => {
                            const isActive = pathname === item.href
                            return (
                                <Link
                                    key={item.href}
                                    href={item.href}
                                    className={`text-xs px-4 py-1.5 rounded-full transition-all font-medium ${isActive
                                        ? 'bg-[#0B3048] text-[#B9F12F] font-bold border border-[#B9F12F]/30 shadow-xs'
                                        : 'text-[#F2F0E9]/80 hover:text-white hover:bg-white/10'
                                        }`}
                                >
                                    {item.label}
                                </Link>
                            )
                        })}
                    </div>

                    {/* Desktop Actions */}
                    <div className="hidden lg:flex items-center gap-2.5 shrink-0">
                        {/* Prominent Hire Talent Button */}
                        <Link href="/hire-talent">
                            <Button size="sm" className="bg-[#B9F12F] text-[#0B3048] hover:bg-[#CCFF33] font-bold shadow-md hover:shadow-lime/30 px-4 h-9 text-xs rounded-full transition-all hover:-translate-y-0.5 flex items-center gap-1">
                                <span>Hire Talent</span>
                                <ArrowUpRight className="w-3.5 h-3.5" />
                            </Button>
                        </Link>

                        {/* User or Auth Buttons */}
                        {userRole ? (
                            <div className="flex items-center gap-2">
                                <Link href={userRole === 'ADMIN' ? '/dashboard/admin' : userRole === 'RECRUITER' ? '/dashboard/recruiter' : '/candidate/home'}>
                                    <Button size="sm" variant="outline" className="h-9 px-4 text-xs font-semibold rounded-full border-white/20 bg-white/10 hover:bg-white/15 text-white">
                                        {userName ? userName.split(' ')[0] : 'Dashboard'}
                                    </Button>
                                </Link>
                                <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={handleLogout}
                                    className="h-9 w-9 p-0 rounded-full hover:bg-rose-500/20 text-rose-300 hover:text-rose-200"
                                    title="Logout"
                                >
                                    <LogOut className="w-4 h-4" />
                                </Button>
                            </div>
                        ) : (
                            <div className="flex items-center gap-2">
                                <Link href="/auth/login">
                                    <Button size="sm" variant="outline" className="h-9 px-4 text-xs font-semibold rounded-full border-white/20 bg-white/5 hover:bg-white/15 text-white">
                                        Login
                                    </Button>
                                </Link>
                                <Link href="/auth/signup">
                                    <Button size="sm" className="h-9 px-4 text-xs font-bold rounded-full bg-white hover:bg-slate-100 text-[#0B3048] shadow-xs">
                                        Sign Up
                                    </Button>
                                </Link>
                            </div>
                        )}
                    </div>

                    {/* Mobile & Tablet Menu Button (Visible below lg / 1024px, including 768px tablet) */}
                    <div className="flex lg:hidden items-center gap-2">
                        <Link href="/hire-talent">
                            <Button size="sm" className="bg-[#B9F12F] text-[#0B3048] hover:bg-[#CCFF33] font-bold text-xs h-8 px-3 rounded-full">
                                Hire Talent
                            </Button>
                        </Link>
                        <button
                            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                            className="p-2 rounded-full text-white hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9F12F] min-w-[40px] min-h-[40px] flex items-center justify-center"
                            aria-label="Toggle navigation"
                            aria-expanded={mobileMenuOpen}
                        >
                            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
                        </button>
                    </div>
                </div>

                {/* Mobile & Tablet Navigation Dropdown (must match lg:hidden button breakpoint!) */}
                {mobileMenuOpen && (
                    <div className="lg:hidden pt-4 pb-2 border-t border-white/10 mt-3 space-y-2">
                        {navItems.map((item) => (
                            <Link
                                key={item.href}
                                href={item.href}
                                onClick={() => setMobileMenuOpen(false)}
                                className={`flex items-center justify-between px-3.5 py-2 rounded-xl text-xs font-medium ${pathname === item.href
                                    ? 'bg-[#B9F12F]/20 text-[#B9F12F] font-bold'
                                    : 'text-[#F2F0E9] hover:bg-white/10'
                                    }`}
                            >
                                <span>{item.label}</span>
                            </Link>
                        ))}

                        <div className="pt-3 border-t border-white/10 flex flex-col gap-2">
                            {userRole ? (
                                <>
                                    <Link
                                        href={userRole === 'ADMIN' ? '/dashboard/admin' : userRole === 'RECRUITER' ? '/dashboard/recruiter' : '/candidate/home'}
                                        onClick={() => setMobileMenuOpen(false)}
                                        className="w-full"
                                    >
                                        <Button variant="outline" className="w-full text-xs font-semibold rounded-xl border-white/20 bg-white/10 text-white">
                                            My Dashboard
                                        </Button>
                                    </Link>
                                    <Button
                                        variant="ghost"
                                        onClick={() => {
                                            setMobileMenuOpen(false)
                                            handleLogout()
                                        }}
                                        className="w-full text-xs text-rose-300 hover:bg-rose-500/20"
                                    >
                                        Sign Out
                                    </Button>
                                </>
                            ) : (
                                <div className="grid grid-cols-2 gap-2 pt-1">
                                    <Link href="/auth/login" onClick={() => setMobileMenuOpen(false)}>
                                        <Button variant="outline" className="w-full text-xs font-semibold rounded-xl border-white/20 bg-white/10 text-white">
                                            Login
                                        </Button>
                                    </Link>
                                    <Link href="/auth/signup" onClick={() => setMobileMenuOpen(false)}>
                                        <Button className="w-full text-xs font-bold rounded-xl bg-white text-[#0B3048]">
                                            Sign Up
                                        </Button>
                                    </Link>
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </nav>
        </header>
    )
}
