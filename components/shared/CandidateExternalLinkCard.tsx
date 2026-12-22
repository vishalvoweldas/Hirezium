'use client'

import { useState, useEffect } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { ShieldCheck, MailCheck, Link2, X } from 'lucide-react'
import { useToast } from '@/components/shared/ToastProvider'

export default function CandidateExternalLinkCard() {
    const { showToast } = useToast()
    const [dismissed, setDismissed] = useState(false)
    const [loading, setLoading] = useState(true)
    const [emailVerified, setEmailVerified] = useState(true)
    const [hasMatch, setHasMatch] = useState(false)
    const [alreadyLinked, setAlreadyLinked] = useState(false)
    const [busy, setBusy] = useState(false)

    useEffect(() => {
        checkStatus()
    }, [])

    const checkStatus = async () => {
        try {
            const res = await fetch('/api/candidate/link-external', {

            })
            if (res.ok) {
                const data = await res.json()
                setEmailVerified(Boolean(data.emailVerified))
                setHasMatch(Boolean(data.hasMatch))
                setAlreadyLinked(Boolean(data.alreadyLinked))
            }
        } catch {
            // Non-blocking card
        } finally {
            setLoading(false)
        }
    }

    const handleSendVerification = async () => {
        setBusy(true)
        try {
            const res = await fetch('/api/auth/verify-email', {
                method: 'POST',

            })
            const data = await res.json()
            if (res.ok) {
                showToast(data.message || 'Verification email queued', 'success')
            } else {
                showToast(data.error || 'Could not send verification email', 'error')
            }
        } catch {
            showToast('Failed to request verification email', 'error')
        } finally {
            setBusy(false)
        }
    }

    const handleLinkProfile = async () => {
        setBusy(true)
        try {
            const res = await fetch('/api/candidate/link-external', {
                method: 'POST',

            })
            const data = await res.json()
            if (res.ok) {
                setAlreadyLinked(true)
                showToast(data.message || 'Profile linked successfully!', 'success')
            } else {
                showToast(data.error || 'Failed to link profile', 'error')
            }
        } catch {
            showToast('Failed to link profile', 'error')
        } finally {
            setBusy(false)
        }
    }

    if (loading || dismissed || alreadyLinked) return null

    // If unverified, show neutral verification banner (does NOT reveal whether an external record exists)
    if (!emailVerified) {
        return (
            <Card className="border-amber-200 bg-amber-50/70">
                <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-2.5 text-sm text-amber-950">
                        <MailCheck className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                        <div>
                            <p className="font-semibold">Verify your email address</p>
                            <p className="text-xs text-amber-800">
                                Verify your email to keep your account secure and enable connecting any prior recruitment profiles.
                            </p>
                        </div>
                    </div>
                    <Button
                        size="sm"
                        disabled={busy}
                        onClick={handleSendVerification}
                        className="bg-[#0B3048] text-white text-xs min-h-[40px] shrink-0"
                    >
                        {busy ? 'Sending...' : 'Send Verification Link'}
                    </Button>
                </CardContent>
            </Card>
        )
    }

    // Verified AND matching external recruitment profile found
    if (!hasMatch) return null

    return (
        <Card className="border-[#B9F12F] bg-[#0B3048] text-[#FAF9F6]">
            <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-2.5 text-sm">
                    <ShieldCheck className="w-5 h-5 text-[#B9F12F] shrink-0 mt-0.5" />
                    <div>
                        <p className="font-semibold">Existing recruitment profile found</p>
                        <p className="text-xs text-[#FAF9F6]/80">
                            We found an existing recruitment profile associated with your verified email address. Linking it keeps your recruitment history connected without overwriting your Hirezium profile.
                        </p>
                    </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                    <Button
                        size="sm"
                        disabled={busy}
                        onClick={handleLinkProfile}
                        className="bg-[#B9F12F] hover:bg-[#CCFF33] text-[#061D29] font-bold text-xs min-h-[40px]"
                    >
                        <Link2 className="w-3.5 h-3.5 mr-1.5" />
                        {busy ? 'Linking...' : 'Link Profile'}
                    </Button>
                    <button
                        type="button"
                        onClick={() => setDismissed(true)}
                        aria-label="Dismiss"
                        className="p-2 rounded hover:bg-white/10"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>
            </CardContent>
        </Card>
    )
}
