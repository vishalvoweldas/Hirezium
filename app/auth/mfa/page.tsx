'use client'

import { useState, useEffect, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { ShieldCheck, KeyRound, Loader2, AlertTriangle, Copy, Check } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

function MfaPageContent() {
    const router = useRouter()
    const searchParams = useSearchParams()
    const mode = searchParams.get('mode') === 'enroll' ? 'enroll' : 'verify'
    const redirectTo = searchParams.get('redirect')

    const [code, setCode] = useState('')
    const [useRecovery, setUseRecovery] = useState(false)
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)

    // Enrollment state (kept strictly in React memory — NEVER persisted to storage)
    const [enrollData, setEnrollData] = useState<{ otpauthUri: string; secret: string; accountEmail: string } | null>(null)
    const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null)
    const [copied, setCopied] = useState(false)
    const [savedConfirmed, setSavedConfirmed] = useState(false)
    const [pendingUser, setPendingUser] = useState<any>(null)

    useEffect(() => {
        if (mode === 'enroll' && !enrollData && !recoveryCodes) {
            void startEnrollment()
        }
    }, [mode])

    async function startEnrollment() {
        setLoading(true)
        setError(null)
        try {
            const res = await fetch('/api/auth/mfa/enroll', { method: 'POST' })
            const data = await res.json()
            if (!res.ok) {
                throw new Error(data.error || 'Unable to start MFA enrollment. Please sign in again.')
            }
            setEnrollData({
                otpauthUri: data.otpauthUri,
                secret: data.secret,
                accountEmail: data.accountEmail,
            })
        } catch (err: any) {
            setError(err.message || 'Enrollment initialization failed.')
        } finally {
            setLoading(false)
        }
    }

    function redirectAfterAuth(user: any) {
        if (user) {
            localStorage.setItem('user', JSON.stringify(user))
        }
        if (redirectTo && redirectTo.startsWith('/')) {
            router.push(redirectTo)
            return
        }
        if (user?.role === 'ADMIN') router.push('/dashboard/admin')
        else if (user?.role === 'RECRUITER') router.push('/dashboard/recruiter')
        else router.push('/candidate/home')
    }

    async function handleConfirmEnroll(e: React.FormEvent) {
        e.preventDefault()
        setLoading(true)
        setError(null)
        try {
            const res = await fetch('/api/auth/mfa/enroll/confirm', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ code }),
            })
            const data = await res.json()
            if (!res.ok) {
                throw new Error(data.error || 'Invalid authenticator code.')
            }
            setEnrollData(null)
            setRecoveryCodes(data.recoveryCodes || [])
            setPendingUser(data.user)
        } catch (err: any) {
            setError(err.message || 'Verification failed.')
        } finally {
            setLoading(false)
        }
    }

    async function handleVerify(e: React.FormEvent) {
        e.preventDefault()
        setLoading(true)
        setError(null)
        try {
            const res = await fetch('/api/auth/mfa/verify', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ code, isRecoveryCode: useRecovery }),
            })
            const data = await res.json()
            if (!res.ok) {
                throw new Error(data.error || 'Verification failed.')
            }
            redirectAfterAuth(data.user)
        } catch (err: any) {
            setError(err.message || 'Verification failed.')
        } finally {
            setLoading(false)
        }
    }

    async function copyRecoveryCodes() {
        if (!recoveryCodes) return
        await navigator.clipboard.writeText(recoveryCodes.join('\n')).catch(() => {})
        setCopied(true)
        setTimeout(() => setCopied(false), 2000)
    }

    return (
        <div className="min-h-screen bg-[#FAF9F6] flex items-center justify-center p-4">
            <Card className="w-full max-w-md border-[#E6E2D6] shadow-lg">
                <CardHeader className="text-center space-y-2">
                    <div className="mx-auto w-12 h-12 rounded-xl bg-[#0B3048] text-[#B9F12F] flex items-center justify-center">
                        <ShieldCheck className="w-6 h-6" />
                    </div>
                    <CardTitle className="text-xl font-bold text-[#061D29]">
                        {recoveryCodes
                            ? 'Save Your Recovery Codes'
                            : mode === 'enroll'
                                ? 'Set Up Multi-Factor Auth'
                                : 'Two-Step Verification'}
                    </CardTitle>
                    <CardDescription>
                        {recoveryCodes
                            ? 'Store these single-use codes safely. They will not be shown again.'
                            : mode === 'enroll'
                                ? 'Add Hirezium to your authenticator app to protect your account.'
                                : useRecovery
                                    ? 'Enter one of your single-use recovery codes.'
                                    : 'Enter the 6-digit code from your authenticator app.'}
                    </CardDescription>
                </CardHeader>

                <CardContent className="space-y-4">
                    {error && (
                        <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
                            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                            <span>{error}</span>
                        </div>
                    )}

                    {recoveryCodes ? (
                        <div className="space-y-4">
                            <div className="grid grid-cols-2 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-[#061D29]">
                                {recoveryCodes.map((rc) => (
                                    <div key={rc} className="text-center py-1 rounded bg-white border border-slate-200">
                                        {rc}
                                    </div>
                                ))}
                            </div>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={copyRecoveryCodes}
                                className="w-full gap-2"
                            >
                                {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                                {copied ? 'Copied!' : 'Copy Recovery Codes'}
                            </Button>
                            <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={savedConfirmed}
                                    onChange={(e) => setSavedConfirmed(e.target.checked)}
                                />
                                I have saved these recovery codes in a secure location.
                            </label>
                            <Button
                                type="button"
                                disabled={!savedConfirmed}
                                onClick={() => redirectAfterAuth(pendingUser)}
                                className="w-full bg-[#0B3048] text-white hover:bg-[#061A27]"
                            >
                                Continue to Dashboard
                            </Button>
                        </div>
                    ) : mode === 'enroll' ? (
                        <form onSubmit={handleConfirmEnroll} className="space-y-4">
                            {enrollData && (
                                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2 text-xs">
                                    <p className="font-semibold text-[#061D29]">Setup Key (Manual Entry):</p>
                                    <p className="font-mono break-all select-all rounded bg-white p-2 border border-slate-200 text-[#0B3048]">
                                        {enrollData.secret}
                                    </p>
                                    <p className="text-slate-500">
                                        Account: <span className="font-medium">{enrollData.accountEmail}</span> • Issuer: <strong>Hirezium</strong>
                                    </p>
                                </div>
                            )}
                            <div className="space-y-1.5">
                                <Label htmlFor="totp-enroll">6-digit Authenticator Code</Label>
                                <Input
                                    id="totp-enroll"
                                    inputMode="numeric"
                                    autoComplete="one-time-code"
                                    placeholder="000000"
                                    value={code}
                                    onChange={(e) => setCode(e.target.value)}
                                    maxLength={8}
                                    required
                                    className="text-center font-mono text-lg tracking-widest min-h-[44px]"
                                />
                            </div>
                            <Button
                                type="submit"
                                disabled={loading || !enrollData}
                                className="w-full bg-[#0B3048] text-white hover:bg-[#061A27] min-h-[44px]"
                            >
                                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Confirm & Enable MFA'}
                            </Button>
                        </form>
                    ) : (
                        <form onSubmit={handleVerify} className="space-y-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="mfa-code">
                                    {useRecovery ? 'Recovery Code' : '6-digit Authenticator Code'}
                                </Label>
                                <Input
                                    id="mfa-code"
                                    inputMode={useRecovery ? 'text' : 'numeric'}
                                    autoComplete="one-time-code"
                                    placeholder={useRecovery ? 'XXXXX-XXXXX' : '000000'}
                                    value={code}
                                    onChange={(e) => setCode(e.target.value)}
                                    required
                                    className="text-center font-mono text-lg tracking-widest min-h-[44px]"
                                />
                            </div>
                            <Button
                                type="submit"
                                disabled={loading}
                                className="w-full bg-[#0B3048] text-white hover:bg-[#061A27] min-h-[44px]"
                            >
                                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Verify & Sign In'}
                            </Button>
                            <button
                                type="button"
                                onClick={() => {
                                    setUseRecovery(!useRecovery)
                                    setCode('')
                                    setError(null)
                                }}
                                className="w-full flex items-center justify-center gap-1.5 text-xs text-[#0B3048] hover:underline pt-1"
                            >
                                <KeyRound className="w-3.5 h-3.5" />
                                {useRecovery ? 'Use authenticator app code instead' : 'Use a recovery code instead'}
                            </button>
                        </form>
                    )}
                </CardContent>
            </Card>
        </div>
    )
}

export default function MfaPage() {
    return (
        <Suspense fallback={<div className="min-h-screen bg-[#FAF9F6] flex items-center justify-center"><Loader2 className="w-6 h-6 animate-spin text-[#0B3048]" /></div>}>
            <MfaPageContent />
        </Suspense>
    )
}
