'use client'

import { useState, useEffect, Suspense } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ShieldAlert, CheckCircle2, Loader2, ArrowLeft, Building2 } from 'lucide-react'

function RecruiterRegisterForm() {
    const router = useRouter()
    const searchParams = useSearchParams()
    const token = searchParams.get('token')

    const [verifying, setVerifying] = useState(true)
    const [tokenError, setTokenError] = useState('')
    const [invitedEmail, setInvitedEmail] = useState('')

    const [formData, setFormData] = useState({
        token: '',
        email: '',
        password: '',
        companyName: '',
        companyWebsite: '',
        phone: '',
        location: '',
        designation: '',
    })
    const [error, setError] = useState('')
    const [loading, setLoading] = useState(false)
    const [success, setSuccess] = useState(false)

    useEffect(() => {
        if (!token) {
            setVerifying(false)
            setTokenError('Recruiter registration is by invitation only. A valid invitation link is required.')
            return
        }

        const verifyToken = async () => {
            try {
                const res = await fetch(`/api/auth/recruiter-register/verify?token=${encodeURIComponent(token)}`)
                const data = await res.json()

                if (!res.ok || !data.valid) {
                    setTokenError(data.error || 'This invitation link is invalid or has expired.')
                } else {
                    setInvitedEmail(data.email)
                    setFormData((prev) => ({
                        ...prev,
                        token,
                        email: data.email,
                        companyName: data.companyName || prev.companyName,
                    }))
                }
            } catch (err) {
                setTokenError('Failed to verify invitation. Please check your network or try again.')
            } finally {
                setVerifying(false)
            }
        }

        verifyToken()
    }, [token])

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setError('')
        setLoading(true)

        try {
            const res = await fetch('/api/auth/recruiter-register', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formData),
            })

            const data = await res.json()

            if (!res.ok) {
                throw new Error(data.error || 'Registration failed')
            }

            setSuccess(true)
        } catch (err: any) {
            setError(err.message)
        } finally {
            setLoading(false)
        }
    }

    // Loading / Verifying State
    if (verifying) {
        return (
            <div className="min-h-screen gradient-primary flex items-center justify-center p-4">
                <Card className="w-full max-w-md text-center py-12">
                    <CardContent className="space-y-4">
                        <Loader2 className="w-10 h-10 animate-spin mx-auto text-primary-dark" />
                        <h2 className="text-xl font-semibold text-gray-800">Verifying Invitation...</h2>
                        <p className="text-sm text-gray-500">Checking the validity of your invitation link.</p>
                    </CardContent>
                </Card>
            </div>
        )
    }

    // No Token or Invalid/Expired Token
    if (tokenError) {
        return (
            <div className="min-h-screen gradient-primary flex items-center justify-center p-4">
                <Card className="w-full max-w-md shadow-2xl">
                    <CardHeader className="text-center space-y-2">
                        <div className="w-14 h-14 bg-amber-100 rounded-full flex items-center justify-center mx-auto text-amber-700">
                            <ShieldAlert className="w-8 h-8" />
                        </div>
                        <CardTitle className="text-2xl font-bold text-gray-900">
                            Invitation Required
                        </CardTitle>
                        <CardDescription className="text-gray-600 text-sm">
                            {tokenError}
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="p-4 bg-gray-50 rounded-lg border text-xs text-gray-600 leading-relaxed">
                            <p className="font-semibold text-gray-800 mb-1">Notice for Recruiters:</p>
                            Recruiter accounts on Hirezium can only be created via an email invitation from the system administrator. If you represent a company and need access, please contact the administrator.
                        </div>
                        <div className="flex flex-col gap-2">
                            <Link href="/">
                                <Button variant="outline" className="w-full">
                                    <ArrowLeft className="w-4 h-4 mr-2" />
                                    Return to Home
                                </Button>
                            </Link>
                            <Link href="/auth/login">
                                <Button className="w-full btn-primary">
                                    Go to Login
                                </Button>
                            </Link>
                        </div>
                    </CardContent>
                </Card>
            </div>
        )
    }

    // Registration Success
    if (success) {
        return (
            <div className="min-h-screen gradient-primary flex items-center justify-center p-4">
                <Card className="w-full max-w-md text-center shadow-2xl">
                    <CardHeader className="space-y-2">
                        <div className="w-14 h-14 bg-green-100 rounded-full flex items-center justify-center mx-auto text-green-600">
                            <CheckCircle2 className="w-8 h-8" />
                        </div>
                        <CardTitle className="text-2xl font-bold text-green-700">Account Created!</CardTitle>
                        <CardDescription className="text-gray-600">
                            Your recruiter account has been successfully created and approved.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <p className="text-sm text-gray-600">
                            You can now log in with your credentials to access the recruiter dashboard, post jobs, and review applicants.
                        </p>
                        <Link href="/auth/login">
                            <Button className="w-full btn-primary font-semibold">
                                Proceed to Login
                            </Button>
                        </Link>
                    </CardContent>
                </Card>
            </div>
        )
    }

    // Registration Form (Valid Token)
    return (
        <div className="min-h-screen gradient-primary flex items-center justify-center p-4 py-12">
            <Card className="w-full max-w-lg shadow-2xl">
                <CardHeader className="space-y-1">
                    <div className="flex justify-center mb-2">
                        <Link href="/" className="flex items-center gap-0">
                            <img src="/icon-transparent.png" alt="Hirezium Logo" className="w-12 h-12 md:w-16 md:h-16 object-contain" />
                            <span className="text-3xl font-heading font-bold bg-gradient-to-r from-[#124A59] to-[#08262C] bg-clip-text text-transparent">
                                Hirezium
                            </span>
                        </Link>
                    </div>
                    <CardTitle className="text-2xl text-center">Complete Recruiter Setup</CardTitle>
                    <CardDescription className="text-center">
                        You have been invited by the administrator to join as a recruiter
                    </CardDescription>
                </CardHeader>

                <CardContent>
                    <form onSubmit={handleSubmit} className="space-y-4">
                        {error && (
                            <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-lg text-sm">
                                {error}
                            </div>
                        )}

                        <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg text-xs text-blue-800 flex items-center gap-2">
                            <Building2 className="w-4 h-4 shrink-0 text-blue-600" />
                            <span>
                                Invited email: <strong>{invitedEmail}</strong>
                            </span>
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="email">Work Email</Label>
                            <Input
                                id="email"
                                type="email"
                                value={formData.email}
                                readOnly
                                disabled
                                className="bg-gray-100 cursor-not-allowed font-medium text-gray-700"
                            />
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="companyName">
                                Company Name <span className="text-red-500">*</span>
                            </Label>
                            <Input
                                id="companyName"
                                type="text"
                                placeholder="TechCorp Inc."
                                value={formData.companyName}
                                onChange={(e) => setFormData({ ...formData, companyName: e.target.value })}
                                required
                            />
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="password">
                                Set Password <span className="text-red-500">*</span>
                            </Label>
                            <Input
                                id="password"
                                type="password"
                                placeholder="At least 6 characters"
                                value={formData.password}
                                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                                required
                                minLength={6}
                            />
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="designation">
                                Your Designation <span className="text-red-500">*</span>
                            </Label>
                            <Input
                                id="designation"
                                type="text"
                                placeholder="e.g. Lead Technical Recruiter, HR Manager"
                                value={formData.designation}
                                onChange={(e) => setFormData({ ...formData, designation: e.target.value })}
                                required
                            />
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="phone">
                                Phone <span className="text-red-500">*</span>
                            </Label>
                            <Input
                                id="phone"
                                type="tel"
                                placeholder="+1 (555) 000-0000"
                                value={formData.phone}
                                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                                required
                            />
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="companyWebsite">Company Website (Optional)</Label>
                            <Input
                                id="companyWebsite"
                                type="url"
                                placeholder="https://company.com"
                                value={formData.companyWebsite}
                                onChange={(e) => setFormData({ ...formData, companyWebsite: e.target.value })}
                            />
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="location">Location (Optional)</Label>
                            <Input
                                id="location"
                                type="text"
                                placeholder="e.g. New York, NY / Remote"
                                value={formData.location}
                                onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                            />
                        </div>

                        <Button type="submit" className="w-full btn-primary text-base py-5" disabled={loading}>
                            {loading ? 'Creating Recruiter Account...' : 'Complete Registration'}
                        </Button>

                        <div className="text-center text-sm text-gray-600 pt-2">
                            Already have an account?{' '}
                            <Link href="/auth/login" className="text-primary-dark font-semibold hover:underline">
                                Login here
                            </Link>
                        </div>
                    </form>
                </CardContent>
            </Card>
        </div>
    )
}

export default function RecruiterRegisterPage() {
    return (
        <Suspense fallback={<div className="min-h-screen gradient-primary flex items-center justify-center p-4 text-white">Loading...</div>}>
            <RecruiterRegisterForm />
        </Suspense>
    )
}
