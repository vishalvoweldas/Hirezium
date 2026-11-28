'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
    Mail,
    Send,
    Check,
    X,
    Copy,
    RefreshCw,
    Trash2,
    Users,
    Building2,
    Clock,
    CheckCircle2,
    AlertCircle,
    ArrowLeft,
    ExternalLink
} from 'lucide-react'

export default function ManageRecruitersPage() {
    const [invitations, setInvitations] = useState<any[]>([])
    const [pendingRecruiters, setPendingRecruiters] = useState<any[]>([])
    const [approvedRecruiters, setApprovedRecruiters] = useState<any[]>([])
    const [loading, setLoading] = useState(true)

    // Invite Form State
    const [inviteEmail, setInviteEmail] = useState('')
    const [inviteCompany, setInviteCompany] = useState('')
    const [inviting, setInviting] = useState(false)
    const [inviteResult, setInviteResult] = useState<{ type: 'success' | 'error'; message: string; link?: string } | null>(null)
    const [copiedToken, setCopiedToken] = useState<string | null>(null)

    useEffect(() => {
        fetchAllData()
    }, [])

    const fetchAllData = async () => {
        setLoading(true)
        await Promise.all([fetchInvitations(), fetchRecruiters()])
        setLoading(false)
    }

    const fetchInvitations = async () => {
        const token = localStorage.getItem('token')
        try {
            const res = await fetch('/api/admin/recruiters/invite', {
                headers: { Authorization: `Bearer ${token}` },
            })
            const data = await res.json()
            setInvitations(data.invitations || [])
        } catch (error) {
            console.error('Failed to fetch invitations:', error)
        }
    }

    const fetchRecruiters = async () => {
        const token = localStorage.getItem('token')
        try {
            const [pendingRes, approvedRes] = await Promise.all([
                fetch('/api/admin/recruiters?status=PENDING', {
                    headers: { Authorization: `Bearer ${token}` },
                }),
                fetch('/api/admin/recruiters?status=APPROVED', {
                    headers: { Authorization: `Bearer ${token}` },
                }),
            ])

            const pendingData = await pendingRes.json()
            const approvedData = await approvedRes.json()

            setPendingRecruiters(pendingData.recruiters || [])
            setApprovedRecruiters(approvedData.recruiters || [])
        } catch (error) {
            console.error('Failed to fetch recruiters:', error)
        }
    }

    const handleSendInvite = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!inviteEmail) return

        setInviting(true)
        setInviteResult(null)
        const token = localStorage.getItem('token')

        try {
            const res = await fetch('/api/admin/recruiters/invite', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({
                    email: inviteEmail.trim(),
                    companyName: inviteCompany.trim() || undefined,
                }),
            })

            const data = await res.json()

            if (!res.ok) {
                throw new Error(data.error || 'Failed to send invitation')
            }

            setInviteResult({
                type: 'success',
                message: data.message,
                link: data.invitationLink,
            })
            setInviteEmail('')
            setInviteCompany('')
            fetchInvitations()
        } catch (err: any) {
            setInviteResult({
                type: 'error',
                message: err.message,
            })
        } finally {
            setInviting(false)
        }
    }

    const handleResendInvite = async (email: string, companyName?: string) => {
        const token = localStorage.getItem('token')
        try {
            const res = await fetch('/api/admin/recruiters/invite', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({ email, companyName }),
            })
            const data = await res.json()
            if (res.ok) {
                alert(`Invitation resent to ${email}`)
                fetchInvitations()
            } else {
                alert(data.error || 'Failed to resend invitation')
            }
        } catch (error) {
            alert('Failed to resend invitation')
        }
    }

    const handleDeleteInvite = async (id: string) => {
        if (!confirm('Are you sure you want to revoke this invitation?')) return
        const token = localStorage.getItem('token')
        try {
            const res = await fetch(`/api/admin/recruiters/invite?id=${id}`, {
                method: 'DELETE',
                headers: { Authorization: `Bearer ${token}` },
            })
            if (res.ok) {
                fetchInvitations()
            } else {
                alert('Failed to delete invitation')
            }
        } catch (error) {
            alert('Failed to delete invitation')
        }
    }

    const handleCopyLink = (inviteToken: string) => {
        const url = `${window.location.origin}/auth/recruiter-register?token=${inviteToken}`
        navigator.clipboard.writeText(url)
        setCopiedToken(inviteToken)
        setTimeout(() => setCopiedToken(null), 2500)
    }

    const handleApproval = async (userId: string, status: 'APPROVED' | 'REJECTED') => {
        const token = localStorage.getItem('token')
        try {
            await fetch('/api/admin/recruiters', {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({ userId, approvalStatus: status }),
            })
            fetchRecruiters()
        } catch (error) {
            alert('Failed to update recruiter status')
        }
    }

    return (
        <div className="min-h-screen bg-gray-50">
            {/* Navbar */}
            <nav className="gradient-primary text-white">
                <div className="container mx-auto px-4 py-4 flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <Link href="/dashboard/admin" className="flex items-center gap-1 hover:opacity-80 transition-opacity">
                            <ArrowLeft className="w-5 h-5" />
                            <span className="text-sm font-medium">Dashboard</span>
                        </Link>
                        <span className="text-white/40">|</span>
                        <span className="text-lg md:text-xl font-heading font-bold">Manage Recruiters & Invitations</span>
                    </div>
                </div>
            </nav>

            <div className="container mx-auto px-4 py-8 max-w-6xl">
                {/* Send Invitation Card */}
                <Card className="mb-8 border-primary/20 shadow-sm">
                    <CardHeader>
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-lg gradient-primary flex items-center justify-center text-white">
                                <Mail className="w-5 h-5" />
                            </div>
                            <div>
                                <CardTitle className="text-xl">Invite Recruiter via Email</CardTitle>
                                <CardDescription>
                                    Public registration is disabled. Recruiters can only register after receiving an email invitation.
                                </CardDescription>
                            </div>
                        </div>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={handleSendInvite} className="grid md:grid-cols-12 gap-4 items-end">
                            <div className="md:col-span-5 space-y-2">
                                <Label htmlFor="inviteEmail">Recruiter Email <span className="text-red-500">*</span></Label>
                                <Input
                                    id="inviteEmail"
                                    type="email"
                                    placeholder="recruiter@company.com"
                                    value={inviteEmail}
                                    onChange={(e) => setInviteEmail(e.target.value)}
                                    required
                                />
                            </div>

                            <div className="md:col-span-4 space-y-2">
                                <Label htmlFor="inviteCompany">Company Name (Optional)</Label>
                                <Input
                                    id="inviteCompany"
                                    type="text"
                                    placeholder="e.g. Acme Corp"
                                    value={inviteCompany}
                                    onChange={(e) => setInviteCompany(e.target.value)}
                                />
                            </div>

                            <div className="md:col-span-3">
                                <Button type="submit" className="w-full btn-primary" disabled={inviting}>
                                    {inviting ? (
                                        <>
                                            <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                                            Sending...
                                        </>
                                    ) : (
                                        <>
                                            <Send className="w-4 h-4 mr-2" />
                                            Send Invitation
                                        </>
                                    )}
                                </Button>
                            </div>
                        </form>

                        {/* Result notification */}
                        {inviteResult && (
                            <div className={`mt-4 p-4 rounded-lg border text-sm ${
                                inviteResult.type === 'success'
                                    ? 'bg-green-50 border-green-200 text-green-800'
                                    : 'bg-red-50 border-red-200 text-red-800'
                            }`}>
                                <div className="flex items-start justify-between gap-2">
                                    <div className="flex items-center gap-2">
                                        {inviteResult.type === 'success' ? (
                                            <CheckCircle2 className="w-5 h-5 text-green-600 shrink-0" />
                                        ) : (
                                            <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />
                                        )}
                                        <span>{inviteResult.message}</span>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setInviteResult(null)}
                                        className="text-gray-400 hover:text-gray-600 text-xs"
                                    >
                                        ✕
                                    </button>
                                </div>
                                {inviteResult.link && (
                                    <div className="mt-3 pt-3 border-t border-green-200 flex items-center justify-between gap-2 flex-wrap">
                                        <span className="text-xs text-green-700 font-mono break-all">
                                            {inviteResult.link}
                                        </span>
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="outline"
                                            className="text-xs h-8 bg-white"
                                            onClick={() => {
                                                navigator.clipboard.writeText(inviteResult.link!)
                                                alert('Invitation link copied to clipboard!')
                                            }}
                                        >
                                            <Copy className="w-3.5 h-3.5 mr-1" />
                                            Copy Link
                                        </Button>
                                    </div>
                                )}
                            </div>
                        )}
                    </CardContent>
                </Card>

                {/* Main Tabs */}
                <Tabs defaultValue="invitations" className="space-y-6">
                    <TabsList className="bg-white border p-1 shadow-sm">
                        <TabsTrigger value="invitations" className="data-[state=active]:bg-primary-dark data-[state=active]:text-white">
                            <Mail className="w-4 h-4 mr-2" />
                            Invitations ({invitations.length})
                        </TabsTrigger>
                        <TabsTrigger value="approved" className="data-[state=active]:bg-primary-dark data-[state=active]:text-white">
                            <Building2 className="w-4 h-4 mr-2" />
                            Active Recruiters ({approvedRecruiters.length})
                        </TabsTrigger>
                        <TabsTrigger value="pending" className="data-[state=active]:bg-primary-dark data-[state=active]:text-white">
                            <Clock className="w-4 h-4 mr-2" />
                            Pending Approvals ({pendingRecruiters.length})
                        </TabsTrigger>
                    </TabsList>

                    {/* Tab 1: Invitations */}
                    <TabsContent value="invitations">
                        <Card>
                            <CardHeader>
                                <CardTitle className="text-lg">Recruiter Invitations</CardTitle>
                                <CardDescription>
                                    List of all email invitations sent to recruiters and their status.
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                {loading ? (
                                    <div className="py-12 text-center text-gray-500">Loading invitations...</div>
                                ) : invitations.length === 0 ? (
                                    <div className="py-12 text-center text-gray-500">
                                        <Mail className="w-12 h-12 mx-auto text-gray-300 mb-3" />
                                        <p className="text-base font-medium">No invitations sent yet</p>
                                        <p className="text-xs text-gray-400 mt-1">Use the form above to invite your first recruiter by email.</p>
                                    </div>
                                ) : (
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-sm text-left border-collapse">
                                            <thead>
                                                <tr className="border-b bg-gray-50 text-gray-600 font-medium">
                                                    <th className="py-3 px-4">Invited Email</th>
                                                    <th className="py-3 px-4">Company</th>
                                                    <th className="py-3 px-4">Status</th>
                                                    <th className="py-3 px-4">Sent Date</th>
                                                    <th className="py-3 px-4">Expires</th>
                                                    <th className="py-3 px-4 text-right">Actions</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y">
                                                {invitations.map((inv) => (
                                                    <tr key={inv.id} className="hover:bg-gray-50/80">
                                                        <td className="py-3 px-4 font-medium text-gray-900">
                                                            {inv.email}
                                                        </td>
                                                        <td className="py-3 px-4 text-gray-600">
                                                            {inv.companyName || '-'}
                                                        </td>
                                                        <td className="py-3 px-4">
                                                            {inv.status === 'ACCEPTED' ? (
                                                                <Badge className="bg-green-100 text-green-800 border-green-200">
                                                                    Accepted
                                                                </Badge>
                                                            ) : inv.isExpired ? (
                                                                <Badge variant="outline" className="text-gray-500 border-gray-300">
                                                                    Expired
                                                                </Badge>
                                                            ) : (
                                                                <Badge className="bg-amber-100 text-amber-800 border-amber-200">
                                                                    Pending
                                                                </Badge>
                                                            )}
                                                        </td>
                                                        <td className="py-3 px-4 text-gray-500 text-xs">
                                                            {new Date(inv.createdAt).toLocaleDateString()}
                                                        </td>
                                                        <td className="py-3 px-4 text-gray-500 text-xs">
                                                            {new Date(inv.expiresAt).toLocaleDateString()}
                                                        </td>
                                                        <td className="py-3 px-4 text-right">
                                                            <div className="flex items-center justify-end gap-2">
                                                                {inv.status === 'PENDING' && !inv.isExpired && (
                                                                    <Button
                                                                        variant="outline"
                                                                        size="sm"
                                                                        className="h-8 px-2 text-xs"
                                                                        onClick={() => handleCopyLink(inv.token)}
                                                                        title="Copy invitation link"
                                                                    >
                                                                        {copiedToken === inv.token ? (
                                                                            <Check className="w-3.5 h-3.5 text-green-600" />
                                                                        ) : (
                                                                            <Copy className="w-3.5 h-3.5" />
                                                                        )}
                                                                        <span className="ml-1 hidden sm:inline">
                                                                            {copiedToken === inv.token ? 'Copied' : 'Link'}
                                                                        </span>
                                                                    </Button>
                                                                )}
                                                                {inv.status !== 'ACCEPTED' && (
                                                                    <Button
                                                                        variant="outline"
                                                                        size="sm"
                                                                        className="h-8 px-2 text-xs text-primary-dark"
                                                                        onClick={() => handleResendInvite(inv.email, inv.companyName)}
                                                                        title="Resend email"
                                                                    >
                                                                        <RefreshCw className="w-3.5 h-3.5" />
                                                                        <span className="ml-1 hidden sm:inline">Resend</span>
                                                                    </Button>
                                                                )}
                                                                <Button
                                                                    variant="ghost"
                                                                    size="sm"
                                                                    className="h-8 px-2 text-xs text-red-500 hover:text-red-700 hover:bg-red-50"
                                                                    onClick={() => handleDeleteInvite(inv.id)}
                                                                    title="Revoke / Delete invitation"
                                                                >
                                                                    <Trash2 className="w-3.5 h-3.5" />
                                                                </Button>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </TabsContent>

                    {/* Tab 2: Active Recruiters */}
                    <TabsContent value="approved">
                        <Card>
                            <CardHeader>
                                <CardTitle className="text-lg">Active Recruiters</CardTitle>
                                <CardDescription>
                                    All approved recruiter accounts currently on Hirezium.
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                {loading ? (
                                    <div className="py-12 text-center text-gray-500">Loading recruiters...</div>
                                ) : approvedRecruiters.length === 0 ? (
                                    <div className="py-12 text-center text-gray-500">
                                        <Building2 className="w-12 h-12 mx-auto text-gray-300 mb-3" />
                                        <p className="text-base font-medium">No active recruiters yet</p>
                                    </div>
                                ) : (
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-sm text-left border-collapse">
                                            <thead>
                                                <tr className="border-b bg-gray-50 text-gray-600 font-medium">
                                                    <th className="py-3 px-4">Company</th>
                                                    <th className="py-3 px-4">Recruiter / Email</th>
                                                    <th className="py-3 px-4">Designation</th>
                                                    <th className="py-3 px-4">Contact</th>
                                                    <th className="py-3 px-4">Jobs Posted</th>
                                                    <th className="py-3 px-4">Joined</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y">
                                                {approvedRecruiters.map((recruiter) => (
                                                    <tr key={recruiter.id} className="hover:bg-gray-50/80">
                                                        <td className="py-3 px-4 font-medium text-gray-900">
                                                            <div>{recruiter.recruiterProfile?.companyName || 'Company'}</div>
                                                            {recruiter.recruiterProfile?.companyWebsite && (
                                                                <a
                                                                    href={recruiter.recruiterProfile.companyWebsite}
                                                                    target="_blank"
                                                                    rel="noopener noreferrer"
                                                                    className="text-xs text-primary-dark hover:underline inline-flex items-center gap-1 mt-0.5"
                                                                >
                                                                    Website <ExternalLink className="w-3 h-3" />
                                                                </a>
                                                            )}
                                                        </td>
                                                        <td className="py-3 px-4">
                                                            <div className="text-gray-900">{recruiter.email}</div>
                                                        </td>
                                                        <td className="py-3 px-4 text-gray-600">
                                                            {recruiter.recruiterProfile?.designation || '-'}
                                                        </td>
                                                        <td className="py-3 px-4 text-gray-600">
                                                            <div>{recruiter.recruiterProfile?.phone || '-'}</div>
                                                            <div className="text-xs text-gray-400">{recruiter.recruiterProfile?.location || ''}</div>
                                                        </td>
                                                        <td className="py-3 px-4 text-gray-700 font-medium">
                                                            {recruiter._count?.jobs ?? 0}
                                                        </td>
                                                        <td className="py-3 px-4 text-gray-500 text-xs">
                                                            {new Date(recruiter.createdAt).toLocaleDateString()}
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </TabsContent>

                    {/* Tab 3: Pending Approvals */}
                    <TabsContent value="pending">
                        <Card>
                            <CardHeader>
                                <CardTitle className="text-lg">Pending Recruiter Approvals</CardTitle>
                                <CardDescription>
                                    Recruiters awaiting administrative review and approval.
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                {loading ? (
                                    <div className="py-12 text-center text-gray-500">Loading pending requests...</div>
                                ) : pendingRecruiters.length === 0 ? (
                                    <div className="py-12 text-center text-gray-500">
                                        <CheckCircle2 className="w-12 h-12 mx-auto text-green-500/50 mb-3" />
                                        <p className="text-base font-medium">No pending recruiter approvals</p>
                                    </div>
                                ) : (
                                    <div className="space-y-4">
                                        {pendingRecruiters.map((recruiter) => (
                                            <div key={recruiter.id} className="p-4 border rounded-lg bg-white shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
                                                <div>
                                                    <div className="flex items-center gap-2">
                                                        <h4 className="font-semibold text-gray-900 text-base">
                                                            {recruiter.recruiterProfile?.companyName || 'Company'}
                                                        </h4>
                                                        <Badge variant="secondary">PENDING</Badge>
                                                    </div>
                                                    <p className="text-sm text-gray-600 mt-1">{recruiter.email}</p>
                                                    <div className="flex flex-wrap gap-4 text-xs text-gray-500 mt-2">
                                                        {recruiter.recruiterProfile?.designation && (
                                                            <span>Designation: {recruiter.recruiterProfile.designation}</span>
                                                        )}
                                                        {recruiter.recruiterProfile?.phone && (
                                                            <span>Phone: {recruiter.recruiterProfile.phone}</span>
                                                        )}
                                                        {recruiter.recruiterProfile?.location && (
                                                            <span>Location: {recruiter.recruiterProfile.location}</span>
                                                        )}
                                                    </div>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <Button
                                                        variant="default"
                                                        size="sm"
                                                        onClick={() => handleApproval(recruiter.id, 'APPROVED')}
                                                    >
                                                        <Check className="w-4 h-4 mr-1" />
                                                        Approve
                                                    </Button>
                                                    <Button
                                                        variant="destructive"
                                                        size="sm"
                                                        onClick={() => handleApproval(recruiter.id, 'REJECTED')}
                                                    >
                                                        <X className="w-4 h-4 mr-1" />
                                                        Reject
                                                    </Button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </TabsContent>
                </Tabs>
            </div>
        </div>
    )
}
