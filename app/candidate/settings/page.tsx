'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { User, Bell, Lock, Trash2, AlertTriangle, X, Eye, EyeOff, Loader2 } from 'lucide-react'
import { useToast } from '@/components/shared/ToastProvider'

function AccessibleSwitch({
    id,
    checked,
    disabled,
    onChange,
    label,
    description,
}: {
    id: string
    checked: boolean
    disabled?: boolean
    onChange: (next: boolean) => void
    label: string
    description: string
}) {
    return (
        <div className="flex items-center justify-between gap-4 py-2">
            <div className="min-w-0">
                <label htmlFor={id} className="text-base font-medium text-[#061D29] cursor-pointer block">
                    {label}
                </label>
                <p className="text-sm text-slate-600">{description}</p>
            </div>
            <button
                id={id}
                type="button"
                role="switch"
                aria-checked={checked}
                disabled={disabled}
                onClick={() => onChange(!checked)}
                className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus:outline-none focus:ring-2 focus:ring-[#0B3048] focus:ring-offset-2 disabled:opacity-50 ${
                    checked ? 'bg-[#0B3048]' : 'bg-slate-300'
                }`}
            >
                <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                        checked ? 'translate-x-5' : 'translate-x-0.5'
                    }`}
                />
            </button>
        </div>
    )
}

export default function CandidateSettingsPage() {
    const router = useRouter()
    const { showToast } = useToast()
    const [loadingSettings, setLoadingSettings] = useState(true)
    const [savingPref, setSavingPref] = useState(false)
    const [emailNotifications, setEmailNotifications] = useState(true)
    const [jobAlerts, setJobAlerts] = useState(true)

    const [currentPassword, setCurrentPassword] = useState('')
    const [newPassword, setNewPassword] = useState('')
    const [confirmPassword, setConfirmPassword] = useState('')
    const [showPasswords, setShowPasswords] = useState(false)
    const [changingPassword, setChangingPassword] = useState(false)

    const [showDeleteDialog, setShowDeleteDialog] = useState(false)
    const [deleteConfirmText, setDeleteConfirmText] = useState('')
    const [deletePassword, setDeletePassword] = useState('')
    const [isDeleting, setIsDeleting] = useState(false)

    useEffect(() => {
        loadSettings()
    }, [])

    const loadSettings = async () => {
        setLoadingSettings(true)
        try {
            const res = await fetch('/api/candidate/settings', {

            })
            if (res.ok) {
                const data = await res.json()
                setEmailNotifications(Boolean(data.settings.emailNotifications))
                setJobAlerts(Boolean(data.settings.jobAlerts))
            }
        } catch (err) {
            console.error('Failed to load settings:', err)
        } finally {
            setLoadingSettings(false)
        }
    }

    const updatePreference = async (
        field: 'emailNotifications' | 'jobAlerts',
        nextValue: boolean
    ) => {
        const prevEmail = emailNotifications
        const prevAlerts = jobAlerts

        if (field === 'emailNotifications') setEmailNotifications(nextValue)
        else setJobAlerts(nextValue)

        setSavingPref(true)
        try {
            const res = await fetch('/api/candidate/settings', {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ [field]: nextValue }),
            })

            if (!res.ok) {
                const data = await res.json().catch(() => ({}))
                throw new Error(data.error || 'Failed to save preference')
            }

            showToast('Notification preferences updated', 'success')
        } catch (err: any) {
            // Restore previous UI state on failure
            setEmailNotifications(prevEmail)
            setJobAlerts(prevAlerts)
            showToast(err.message || 'Could not save preference', 'error')
        } finally {
            setSavingPref(false)
        }
    }

    const handlePasswordChange = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!currentPassword || !newPassword) {
            showToast('Please enter your current and new password', 'error')
            return
        }
        if (newPassword.length < 15) {
            showToast('New password must be at least 15 characters', 'error')
            return
        }
        if (newPassword !== confirmPassword) {
            showToast('New passwords do not match', 'error')
            return
        }

        setChangingPassword(true)
        try {
            const res = await fetch('/api/auth/change-password', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ currentPassword, newPassword }),
            })
            const data = await res.json()
            if (!res.ok) {
                throw new Error(data.error || 'Failed to change password')
            }

            setCurrentPassword('')
            setNewPassword('')
            setConfirmPassword('')
            showToast('Password updated successfully', 'success')
        } catch (err: any) {
            showToast(err.message || 'Failed to update password', 'error')
        } finally {
            setChangingPassword(false)
        }
    }

    const handleDeleteAccount = async () => {
        if (deleteConfirmText !== 'DELETE' || !deletePassword) return
        setIsDeleting(true)
        try {
            const res = await fetch('/api/auth/delete-account', {
                method: 'DELETE',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ password: deletePassword }),
            })
            if (res.ok) {
                localStorage.removeItem('user')
                setDeletePassword('')
                showToast('Account deleted', 'info')
                router.push('/')
            } else {
                const data = await res.json().catch(() => ({}))
                showToast(data.error || 'Failed to delete account', 'error')
            }
        } catch {
            showToast('Something went wrong. Please try again.', 'error')
        } finally {
            setIsDeleting(false)
        }
    }

    return (
        <div className="py-6 sm:py-8">
            <div className="container mx-auto px-4 max-w-3xl space-y-6">
                <div>
                    <h1 className="text-2xl sm:text-3xl font-heading font-bold text-[#061D29]">
                        Account Settings
                    </h1>
                    <p className="text-sm sm:text-base text-slate-600 mt-1">
                        Manage your notification preferences, password, and account security
                    </p>
                </div>

                {/* Profile link */}
                <Card className="border-slate-200 shadow-sm">
                    <CardHeader className="pb-3">
                        <CardTitle className="flex items-center gap-2 text-lg text-[#061D29]">
                            <User className="w-5 h-5 text-[#0B3048]" />
                            Profile Information
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <p className="text-sm text-slate-600">
                            Update your structured address, languages, education, work experience, and resume on your{' '}
                            <Link href="/candidate/profile" className="text-[#0B3048] font-semibold underline">
                                Candidate Profile
                            </Link>.
                        </p>
                    </CardContent>
                </Card>

                {/* Notification Preferences */}
                <Card className="border-slate-200 shadow-sm">
                    <CardHeader className="pb-3">
                        <CardTitle className="flex items-center justify-between text-lg text-[#061D29]">
                            <span className="flex items-center gap-2">
                                <Bell className="w-5 h-5 text-[#0B3048]" />
                                Notification Preferences
                            </span>
                            {savingPref && <Loader2 className="w-4 h-4 animate-spin text-[#0B3048]" />}
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <AccessibleSwitch
                            id="email-notifications"
                            checked={emailNotifications}
                            disabled={loadingSettings || savingPref}
                            onChange={(val) => updatePreference('emailNotifications', val)}
                            label="Application Email Notifications"
                            description="Receive updates about your job applications and interview schedules"
                        />
                        <div className="border-t border-slate-100" />
                        <AccessibleSwitch
                            id="job-alerts"
                            checked={jobAlerts}
                            disabled={loadingSettings || savingPref}
                            onChange={(val) => updatePreference('jobAlerts', val)}
                            label="Job Alerts & Recommendations"
                            description="Get notified about new job openings matching your profile"
                        />
                        <p className="text-xs text-slate-500 pt-1">
                            Essential security alerts (such as password reset emails) remain active regardless of preferences.
                        </p>
                    </CardContent>
                </Card>

                {/* Change Password */}
                <Card className="border-slate-200 shadow-sm">
                    <CardHeader className="pb-3">
                        <CardTitle className="flex items-center gap-2 text-lg text-[#061D29]">
                            <Lock className="w-5 h-5 text-[#0B3048]" />
                            Change Password
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={handlePasswordChange} className="space-y-4">
                            <div>
                                <Label htmlFor="current-password">Current Password</Label>
                                <div className="relative mt-1">
                                    <Input
                                        id="current-password"
                                        type={showPasswords ? 'text' : 'password'}
                                        value={currentPassword}
                                        onChange={(e) => setCurrentPassword(e.target.value)}
                                        placeholder="Enter current password"
                                        className="text-base min-h-[44px] pr-11"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPasswords(!showPasswords)}
                                        aria-label={showPasswords ? 'Hide passwords' : 'Show passwords'}
                                        className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-slate-500"
                                    >
                                        {showPasswords ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                    </button>
                                </div>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <Label htmlFor="new-password">New Password</Label>
                                    <Input
                                        id="new-password"
                                        type={showPasswords ? 'text' : 'password'}
                                        value={newPassword}
                                        onChange={(e) => setNewPassword(e.target.value)}
                                        placeholder="Min. 6 characters"
                                        className="text-base min-h-[44px] mt-1"
                                    />
                                </div>
                                <div>
                                    <Label htmlFor="confirm-password">Confirm New Password</Label>
                                    <Input
                                        id="confirm-password"
                                        type={showPasswords ? 'text' : 'password'}
                                        value={confirmPassword}
                                        onChange={(e) => setConfirmPassword(e.target.value)}
                                        placeholder="Re-enter new password"
                                        className="text-base min-h-[44px] mt-1"
                                    />
                                </div>
                            </div>
                            <Button
                                type="submit"
                                disabled={changingPassword}
                                className="min-h-[44px] bg-[#0B3048] hover:bg-[#061D29] text-[#FAF9F6]"
                            >
                                {changingPassword ? 'Updating Password...' : 'Update Password'}
                            </Button>
                        </form>
                    </CardContent>
                </Card>

                {/* Danger Zone */}
                <Card className="border-rose-200 bg-rose-50/40 shadow-sm">
                    <CardHeader className="pb-3">
                        <CardTitle className="flex items-center gap-2 text-lg text-rose-800">
                            <Trash2 className="w-5 h-5" />
                            Delete Account
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                        <p className="text-sm text-rose-700">
                            Permanently delete your Hirezium account, profile, saved jobs, and application records. This action cannot be undone.
                        </p>
                        <Button
                            type="button"
                            variant="destructive"
                            onClick={() => setShowDeleteDialog(true)}
                            className="min-h-[44px]"
                        >
                            Delete My Account
                        </Button>
                    </CardContent>
                </Card>

                {/* Delete Confirmation Modal */}
                {showDeleteDialog && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                        <div className="bg-white rounded-xl max-w-md w-full p-6 shadow-xl space-y-4">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2 text-rose-700 font-bold text-lg">
                                    <AlertTriangle className="w-5 h-5" />
                                    Confirm Account Deletion
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setShowDeleteDialog(false)}
                                    aria-label="Close modal"
                                    className="p-2 rounded hover:bg-slate-100"
                                >
                                    <X className="w-5 h-5" />
                                </button>
                            </div>
                            <p className="text-sm text-slate-600">
                                Enter your current password and type <span className="font-mono font-bold text-[#061D29]">DELETE</span> below to permanently delete your account.
                            </p>
                            <Input
                                type="password"
                                value={deletePassword}
                                onChange={(e) => setDeletePassword(e.target.value)}
                                placeholder="Current password"
                                autoComplete="current-password"
                                className="text-base min-h-[44px]"
                            />
                            <Input
                                value={deleteConfirmText}
                                onChange={(e) => setDeleteConfirmText(e.target.value)}
                                placeholder="Type DELETE"
                                className="text-base min-h-[44px]"
                            />
                            <div className="flex gap-3 justify-end">
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => {
                                        setShowDeleteDialog(false)
                                        setDeletePassword('')
                                        setDeleteConfirmText('')
                                    }}
                                    className="min-h-[44px]"
                                >
                                    Cancel
                                </Button>
                                <Button
                                    type="button"
                                    variant="destructive"
                                    disabled={deleteConfirmText !== 'DELETE' || !deletePassword || isDeleting}
                                    onClick={handleDeleteAccount}
                                    className="min-h-[44px]"
                                >
                                    {isDeleting ? 'Deleting...' : 'Permanently Delete'}
                                </Button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    )
}
