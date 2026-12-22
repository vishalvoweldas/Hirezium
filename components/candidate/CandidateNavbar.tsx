'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Home, Briefcase, Bookmark, FileText, User, Settings, LogOut, Menu, X } from 'lucide-react'
import { useState, useEffect } from 'react'

export default function CandidateNavbar() {
    const pathname = usePathname()
    const router = useRouter()
    const [userName, setUserName] = useState<string>('Candidate')
    const [menuOpen, setMenuOpen] = useState(false)

    useEffect(() => {
        fetchUserName()
    }, [])

    const fetchUserName = async () => {
        try {
            const res = await fetch('/api/auth/me', {

            })
            if (res.ok) {
                const data = await res.json()
                const profile = data.user.profile
                if (profile?.firstName && profile?.lastName) {
                    setUserName(`${profile.firstName} ${profile.lastName}`)
                } else if (data.user.email) {
                    setUserName(data.user.email.split('@')[0])
                }
            }
        } catch (error) {
            console.error('Failed to fetch user name:', error)
        }
    }

    const handleLogout = async () => {
        try {
            await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' })
        } catch {
            // Proceed to client cleanup even on network failure
        }
        localStorage.removeItem('user')
        router.push('/')
    }

    const navItems = [
        { href: '/candidate/home', label: 'Home', icon: Home },
        { href: '/candidate/jobs', label: 'Jobs', icon: Briefcase },
        { href: '/candidate/saved', label: 'Saved', icon: Bookmark },
        { href: '/candidate/applied', label: 'Applied', icon: FileText },
        { href: '/candidate/profile', label: 'Profile', icon: User },
        { href: '/candidate/settings', label: 'Settings', icon: Settings },
    ]

    const isActive = (href: string) => pathname === href || pathname?.startsWith(href + '/')

    return (
        <nav className="bg-[#061D29] text-[#FAF9F6] border-b border-white/10 sticky top-0 z-40 shadow-sm">
            <div className="container mx-auto px-4 max-w-7xl">
                <div className="flex items-center justify-between h-16 gap-2">
                    {/* Logo */}
                    <Link
                        href="/candidate/home"
                        className="flex items-center gap-1 text-xl lg:text-2xl font-heading font-bold hover:opacity-90 transition-opacity shrink-0"
                    >
                        <img
                            src="/icon-transparent.png"
                            alt="Hirezium Logo"
                            className="w-10 h-10 lg:w-12 lg:h-12 object-contain shrink-0"
                        />
                        <span>Hirezium</span>
                    </Link>

                    {/* Desktop-only Nav Items (lg+ so 768px tablet never overflows) */}
                    <div className="hidden lg:flex items-center gap-1 min-w-0">
                        {navItems.map((item) => {
                            const Icon = item.icon
                            const active = isActive(item.href)
                            return (
                                <Link
                                    key={item.href}
                                    href={item.href}
                                    className={`px-3 py-2 rounded-lg flex items-center gap-2 text-sm transition-colors whitespace-nowrap ${
                                        active
                                            ? 'bg-[#0B3048] text-[#B9F12F] font-semibold border border-[#B9F12F]/30'
                                            : 'text-[#FAF9F6]/80 hover:bg-white/10 hover:text-white'
                                    }`}
                                >
                                    <Icon className="w-4 h-4 shrink-0" />
                                    <span>{item.label}</span>
                                </Link>
                            )
                        })}
                    </div>

                    {/* Desktop User Info & Logout */}
                    <div className="hidden lg:flex items-center gap-3 shrink-0">
                        <span className="text-sm text-[#FAF9F6]/75 max-w-[160px] truncate">
                            Hi, <span className="font-semibold text-white">{userName}</span>
                        </span>
                        <Button
                            variant="ghost"
                            className="text-[#FAF9F6] hover:bg-white/10 h-10 px-3"
                            onClick={handleLogout}
                        >
                            <LogOut className="w-4 h-4 mr-1.5" />
                            Logout
                        </Button>
                    </div>

                    {/* Mobile & Tablet Quick Actions (< lg) */}
                    <div className="flex lg:hidden items-center gap-1 shrink-0">
                        <Link
                            href="/candidate/settings"
                            aria-label="Settings"
                            className="inline-flex items-center justify-center w-11 h-11 rounded-lg text-[#FAF9F6] hover:bg-white/10"
                        >
                            <Settings className="w-5 h-5" />
                        </Link>
                        <button
                            type="button"
                            onClick={() => setMenuOpen(!menuOpen)}
                            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
                            className="inline-flex items-center justify-center w-11 h-11 rounded-lg text-[#FAF9F6] hover:bg-white/10"
                        >
                            {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
                        </button>
                    </div>
                </div>

                {/* Collapsible Tablet/Mobile Drawer */}
                {menuOpen && (
                    <div className="lg:hidden pb-4 pt-2 border-t border-white/10 space-y-1">
                        {navItems.map((item) => {
                            const Icon = item.icon
                            const active = isActive(item.href)
                            return (
                                <Link
                                    key={item.href}
                                    href={item.href}
                                    onClick={() => setMenuOpen(false)}
                                    className={`flex items-center gap-3 px-3 py-3 rounded-lg text-sm min-h-[44px] ${
                                        active
                                            ? 'bg-[#0B3048] text-[#B9F12F] font-semibold'
                                            : 'text-[#FAF9F6]/85 hover:bg-white/10'
                                    }`}
                                >
                                    <Icon className="w-4 h-4 shrink-0" />
                                    <span>{item.label}</span>
                                </Link>
                            )
                        })}
                        <button
                            type="button"
                            onClick={handleLogout}
                            className="w-full flex items-center gap-3 px-3 py-3 rounded-lg text-sm text-rose-300 hover:bg-white/10 min-h-[44px]"
                        >
                            <LogOut className="w-4 h-4 shrink-0" />
                            <span>Logout ({userName})</span>
                        </button>
                    </div>
                )}
            </div>
        </nav>
    )
}
