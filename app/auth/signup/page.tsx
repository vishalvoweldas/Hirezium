'use client'

import { useState, Suspense } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Eye, EyeOff, Mail, Lock, User, Phone, MapPin, ArrowRight, Loader2 } from 'lucide-react'
import { BrandLogo } from '@/components/BrandLogo'

function SignupForm() {
    const router = useRouter()
    const searchParams = useSearchParams()
    const rawRedirect = searchParams.get('redirect')
    const redirectTo = rawRedirect && rawRedirect.startsWith('/') && !rawRedirect.startsWith('//') ? rawRedirect : null

    const [formData, setFormData] = useState({
        email: '',
        password: '',
        firstName: '',
        lastName: '',
        phone: '',
        location: '',
    })
    const [showPassword, setShowPassword] = useState(false)
    const [error, setError] = useState('')
    const [loading, setLoading] = useState(false)

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setError('')
        setLoading(true)

        try {
            const res = await fetch('/api/auth/signup', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formData),
            })

            const data = await res.json()

            if (!res.ok) {
                throw new Error(data.error || 'Signup failed')
            }

            const loginUrl = redirectTo
                ? `/auth/login?message=Account created successfully. Please login.&redirect=${encodeURIComponent(redirectTo)}`
                : '/auth/login?message=Account created successfully. Please login.'

            router.push(loginUrl)
        } catch (err: any) {
            setError(err.message || 'Signup failed. Please try again.')
        } finally {
            setLoading(false)
        }
    }

    return (
        <div
            className="min-h-screen text-white flex flex-col
    justify-between relative overflow-hidden font-sans"
            style={{
                backgroundColor: "#061D29",
                backgroundImage: "url('/assets/signup/signup-background.png')",
                backgroundSize: "cover",
                backgroundPosition: "center center",
                backgroundRepeat: "no-repeat",
            }}
        >


            {/* Simplified Top Navigation */}
            <header className="relative z-20 py-4 px-6 md:px-12 flex items-center justify-between border-b border-[#2A8C99]/40">
                <BrandLogo />

                <div className="hidden md:flex items-center gap-6 text-xs text-[#A9BEC7]">
                    <Link href="/jobs" className="hover:text-white transition-colors">Find Jobs</Link>
                    <Link href="/services" className="hover:text-white transition-colors">Services</Link>
                    <Link href="/about-us" className="hover:text-white transition-colors">About Us</Link>
                    <Link href="/contact-us" className="hover:text-white transition-colors">Contact</Link>
                </div>

                <div className="flex items-center gap-3">
                    <Link href={redirectTo ? `/auth/login?redirect=${encodeURIComponent(redirectTo)}` : '/auth/login'}>
                        <Button size="sm" className="h-8 px-4 text-xs font-bold rounded-full bg-white/10 text-white hover:bg-white/20 border border-white/20">
                            Login
                        </Button>
                    </Link>
                    <Link href="/auth/signup">
                        <Button size="sm" className="h-8 px-4 text-xs font-bold rounded-full bg-[#B9F12F] text-[#0B3048] hover:bg-[#CCFF33]">
                            Sign Up
                        </Button>
                    </Link>
                </div>
            </header>

            {/* Centered Split-Screen Auth Container */}
            <main className="flex-1 flex items-center justify-center p-4 sm:p-6 md:p-10 relative z-10">
                <div className="w-full max-w-[1100px]
    grid grid-cols-1 lg:grid-cols-12
    rounded-[32px] overflow-hidden
    border border-white/20
    shadow-[0_25px_80px_rgba(0,0,0,0.35)]
    backdrop-blur-lg
    bg-[#082733]/40">
                    {/* Left Illustration Panel (~50%) */}
                    <div
                        className="lg:col-span-6
    relative overflow-hidden
    p-8 sm:p-12
    flex flex-col justify-start
    border-b lg:border-b-0 lg:border-r
    border-white/15
    min-h-[480px] sm:min-h-[580px]
    lg:min-h-[660px]"
                        style={{
                            backgroundColor: "#061D29",
                            backgroundImage:
                                "url('/assets/signup/signup-card-background.png')",
                            backgroundSize: "cover",
                            backgroundPosition: "center bottom",
                            backgroundRepeat: "no-repeat",
                        }}
                    >

                        {/* Heading & Description */}
                        <div className="relative z-10 space-y-4">

                            {/* Brand Eyebrow */}
                            <div className="flex items-center gap-3">
                                <span className="text-[15px] font-mono
                font-bold tracking-widest
                text-[#A9BEC7] uppercase ml-2">
                                    HIREZIUM
                                </span>

                                <span className="w-16 h-[2px]
                rounded-full bg-[#B9F12F]" />
                            </div>

                            {/* Main Heading */}
                            <h2 className="text-3xl sm:text-4xl lg:text-5xl
            font-heading font-extrabold
            text-white leading-tight">

                                Start Your <br />

                                <span className="text-[#B9F12F]">
                                    Career Journey
                                </span>

                            </h2>

                            {/* Description */}
                            <p className="text-xs sm:text-sm
            text-[#A9BEC7] leading-relaxed max-w-sm">

                                Create your account, build your profile,
                                get matched with top Opportunities,
                                and take the next step toward your
                                dream career

                            </p>

                        </div>

                    </div>

                    {/* Right Form Panel (~50%) - Soft Pearl Background */}
                    <div className="lg:col-span-6 bg-[#FAF9F6] p-8 sm:p-12 text-[#0B2536] flex flex-col justify-center">
                        <div className="max-w-md w-full mx-auto space-y-5">
                            {/* Logo & Heading */}
                            <div className="space-y-1.5">
                                <div className="flex items-center gap-0 mb-2 -translate-x-3">
                                    <img src="/icon-transparent.png" alt="Hirezium" className="w-16 h-16 object-contain" />
                                    <span className="text-3xl font-heading font-bold text-[#0B3048]">Hirezium</span>
                                </div>
                                <h3 className="text-2xl sm:text-3xl font-heading font-extrabold text-[#0B2536]">
                                    Create Account
                                </h3>
                                <p className="text-xs text-[#536775]">
                                    Sign up to start your job search journey
                                </p>
                            </div>

                            {/* Error Alert */}
                            {error && (
                                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
                                    {error}
                                </div>
                            )}

                            {/* Form */}
                            <form onSubmit={handleSubmit} className="space-y-3.5">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div className="space-y-1">
                                        <Label className="text-xs font-semibold text-[#0B2536]">First Name *</Label>
                                        <div className="relative">
                                            <User className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#A9BEC7]" />
                                            <Input
                                                placeholder="Enter first name"
                                                value={formData.firstName}
                                                onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                                                className="pl-9 text-xs border-[#E6E2D6] bg-white h-10 rounded-xl text-[#0B2536]"
                                                required
                                            />
                                        </div>
                                    </div>
                                    <div className="space-y-1">
                                        <Label className="text-xs font-semibold text-[#0B2536]">Last Name *</Label>
                                        <div className="relative">
                                            <User className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#A9BEC7]" />
                                            <Input
                                                placeholder="Enter last name"
                                                value={formData.lastName}
                                                onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                                                className="pl-9 text-xs border-[#E6E2D6] bg-white h-10 rounded-xl text-[#0B2536]"
                                                required
                                            />
                                        </div>
                                    </div>
                                </div>

                                <div className="space-y-1">
                                    <Label className="text-xs font-semibold text-[#0B2536]">Email *</Label>
                                    <div className="relative">
                                        <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#A9BEC7]" />
                                        <Input
                                            type="email"
                                            placeholder="you@example.com"
                                            value={formData.email}
                                            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                            className="pl-9 text-xs border-[#E6E2D6] bg-white h-10 rounded-xl text-[#0B2536]"
                                            required
                                        />
                                    </div>
                                </div>

                                <div className="space-y-1">
                                    <Label className="text-xs font-semibold text-[#0B2536]">Password *</Label>
                                    <div className="relative">
                                        <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#A9BEC7]" />
                                        <Input
                                            type={showPassword ? 'text' : 'password'}
                                            placeholder="••••••••"
                                            value={formData.password}
                                            onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                                            className="pl-9 pr-9 text-xs border-[#E6E2D6] bg-white h-10 rounded-xl text-[#0B2536]"
                                            required
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowPassword(!showPassword)}
                                            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                                        >
                                            {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                                        </button>
                                    </div>
                                </div>

                                <div className="space-y-1">
                                    <Label className="text-xs font-semibold text-[#0B2536]">Phone *</Label>
                                    <div className="relative">
                                        <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#A9BEC7]" />
                                        <Input
                                            placeholder="Enter phone number"
                                            value={formData.phone}
                                            onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                                            className="pl-9 text-xs border-[#E6E2D6] bg-white h-10 rounded-xl text-[#0B2536]"
                                            required
                                        />
                                    </div>
                                </div>

                                <div className="space-y-1">
                                    <Label className="text-xs font-semibold text-[#0B2536]">Location (Optional)</Label>
                                    <div className="relative">
                                        <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#A9BEC7]" />
                                        <Input
                                            placeholder="Enter location"
                                            value={formData.location}
                                            onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                                            className="pl-9 text-xs border-[#E6E2D6] bg-white h-10 rounded-xl text-[#0B2536]"
                                        />
                                    </div>
                                </div>

                                <Button
                                    type="submit"
                                    disabled={loading}
                                    className="w-full bg-[#B9F12F] hover:bg-[#CCFF33] text-[#0B3048] font-bold h-11 text-xs sm:text-sm rounded-xl shadow-md transition-all hover:-translate-y-0.5 flex items-center justify-center gap-2 pt-1"
                                >
                                    {loading ? (
                                        <>
                                            <Loader2 className="w-4 h-4 animate-spin text-[#0B3048]" />
                                            <span>Creating account...</span>
                                        </>
                                    ) : (
                                        <>
                                            <span>Sign Up</span>
                                            <ArrowRight className="w-4 h-4" />
                                        </>
                                    )}
                                </Button>
                            </form>

                            {/* Login Footer */}
                            <p className="text-center text-xs text-[#536775]">
                                Already have an account?{' '}
                                <Link href={redirectTo ? `/auth/login?redirect=${encodeURIComponent(redirectTo)}` : '/auth/login'} className="font-bold text-[#0B3048] hover:underline">
                                    Login
                                </Link>
                            </p>
                        </div>
                    </div>
                </div>
            </main>

            <div className="py-4 text-center text-xs text-[#A9BEC7]/60">
                © {new Date().getFullYear()} Hirezium. All rights reserved.
            </div>
        </div>
    )
}

export default function SignupPage() {
    return (
        <Suspense fallback={<div className="min-h-screen bg-[#061D29] flex items-center justify-center text-white">Loading...</div>}>
            <SignupForm />
        </Suspense>
    )
}
