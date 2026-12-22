'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Home, Briefcase, Bookmark, FileText, User } from 'lucide-react'

export default function CandidateMobileNav() {
    const pathname = usePathname()

    const navItems = [
        { href: '/candidate/home', label: 'Home', icon: Home },
        { href: '/candidate/jobs', label: 'Jobs', icon: Briefcase },
        { href: '/candidate/saved', label: 'Saved', icon: Bookmark },
        { href: '/candidate/applied', label: 'Applied', icon: FileText },
        { href: '/candidate/profile', label: 'Profile', icon: User },
    ]

    const isActive = (href: string) => pathname === href || pathname?.startsWith(href + '/')

    return (
        <nav
            aria-label="Candidate mobile navigation"
            className="lg:hidden fixed bottom-0 left-0 right-0 bg-[#FAF9F6] border-t border-slate-200 shadow-lg z-50 pb-[env(safe-area-inset-bottom)]"
        >
            <div className="flex items-center justify-around h-16 max-w-2xl mx-auto">
                {navItems.map((item) => {
                    const Icon = item.icon
                    const active = isActive(item.href)
                    return (
                        <Link
                            key={item.href}
                            href={item.href}
                            className={`flex flex-col items-center justify-center flex-1 min-h-[44px] h-full transition-colors ${
                                active
                                    ? 'text-[#0B3048] font-semibold'
                                    : 'text-slate-500 hover:text-[#061D29]'
                            }`}
                        >
                            <div
                                className={`flex items-center justify-center px-3 py-1 rounded-full transition-colors ${
                                    active ? 'bg-[#B9F12F]/35 text-[#061D29]' : ''
                                }`}
                            >
                                <Icon className="w-5 h-5" />
                            </div>
                            <span className="text-[11px] leading-tight mt-0.5">
                                {item.label}
                            </span>
                        </Link>
                    )
                })}
            </div>
        </nav>
    )
}
