'use client'

import React, { useState } from 'react'
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import ApplicationTimeline, { StatusHistoryItem } from '@/components/ApplicationTimeline'
import { Clock, Building2, Briefcase, User, Sparkles, CheckCircle2 } from 'lucide-react'

interface ApplicationHistoryModalProps {
    open: boolean
    onClose: () => void
    application: {
        id: string
        status: string
        appliedAt: string | Date
        updatedAt?: string | Date
        selectedAt?: string | Date | null
        notes?: string | null
        statusHistory?: StatusHistoryItem[]
        job?: {
            title: string
            companyName?: string
            recruiter?: {
                recruiterProfile?: {
                    companyName?: string
                }
            }
        }
        candidate?: {
            email: string
            candidateProfile?: {
                firstName?: string
                lastName?: string
            }
        }
    } | null
    canUpdateStatus?: boolean
    onStatusUpdated?: () => void
}

export default function ApplicationHistoryModal({
    open,
    onClose,
    application,
    canUpdateStatus = false,
    onStatusUpdated,
}: ApplicationHistoryModalProps) {
    const [selectedStatus, setSelectedStatus] = useState<string>('')
    const [statusNotes, setStatusNotes] = useState<string>('')
    const [updating, setUpdating] = useState(false)

    if (!application) return null

    const candidateName = [
        application.candidate?.candidateProfile?.firstName,
        application.candidate?.candidateProfile?.lastName,
    ].filter(Boolean).join(' ') || application.candidate?.email || 'Candidate'

    const companyName =
        application.job?.companyName ||
        application.job?.recruiter?.recruiterProfile?.companyName ||
        'Hirezium Employer'

    const handleUpdateStatus = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!selectedStatus) return

        setUpdating(true)
        const token = localStorage.getItem('token')

        try {
            const res = await fetch(`/api/applications/${application.id}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({
                    status: selectedStatus,
                    notes: statusNotes.trim() || undefined,
                }),
            })

            if (res.ok) {
                setSelectedStatus('')
                setStatusNotes('')
                if (onStatusUpdated) onStatusUpdated()
                onClose()
            } else {
                const data = await res.json()
                alert(data.error || 'Failed to update application status')
            }
        } catch (error) {
            console.error('Update status error:', error)
            alert('Failed to update status')
        } finally {
            setUpdating(false)
        }
    }

    return (
        <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto bg-white p-6 border border-[#E6E2D6] rounded-xl shadow-xl">
                <DialogHeader className="pb-3 border-b border-[#E6E2D6]">
                    <div className="flex items-start justify-between gap-3">
                        <div>
                            <DialogTitle className="text-xl font-heading font-bold text-[#0B3048] flex items-center gap-2">
                                <Clock className="w-5 h-5 text-[#0B3048]" />
                                Candidate Application History
                            </DialogTitle>
                            <DialogDescription className="text-xs text-[#4A463B] mt-1">
                                Complete timeline of application review stages, milestones, and status transitions.
                            </DialogDescription>
                        </div>
                    </div>

                    {/* Summary Context Pill */}
                    <div className="mt-3 p-3 bg-[#F2F0E9]/80 rounded-lg border border-[#E6E2D6] text-xs text-[#0B3048] flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1 font-semibold text-[#0B3048]">
                            <Briefcase className="w-3.5 h-3.5 text-[#0B3048]" />
                            {application.job?.title || 'Job Opening'}
                        </div>
                        <div className="flex items-center gap-1 text-[#4A463B]">
                            <Building2 className="w-3.5 h-3.5 text-[#8C877A]" />
                            {companyName}
                        </div>
                        <div className="flex items-center gap-1 text-[#4A463B]">
                            <User className="w-3.5 h-3.5 text-[#8C877A]" />
                            {candidateName}
                        </div>
                    </div>
                </DialogHeader>

                <div className="py-2 space-y-6">
                    {/* Render Timeline with detailed event log */}
                    <ApplicationTimeline
                        status={application.status}
                        appliedAt={application.appliedAt}
                        updatedAt={application.updatedAt}
                        selectedAt={application.selectedAt}
                        notes={application.notes}
                        statusHistory={application.statusHistory}
                        variant="detailed"
                    />

                    {/* Status Update Form for Admin / Recruiter */}
                    {canUpdateStatus && (
                        <div className="mt-6 pt-6 border-t border-[#E6E2D6]">
                            <h4 className="text-sm font-heading font-bold text-[#0B3048] mb-2 flex items-center gap-1.5">
                                <Clock className="w-4 h-4 text-[#0B3048]" />
                                Update Stage & Add History Note
                            </h4>
                            <form onSubmit={handleUpdateStatus} className="space-y-3 bg-[#F2F0E9]/50 p-4 rounded-xl border border-[#E6E2D6]">
                                <div>
                                    <Label htmlFor="status-select" className="text-xs font-semibold text-[#0B3048]">
                                        Move Candidate to Stage *
                                    </Label>
                                    <select
                                        id="status-select"
                                        required
                                        value={selectedStatus}
                                        onChange={(e) => setSelectedStatus(e.target.value)}
                                        className="w-full h-10 px-3 mt-1 rounded-md border border-[#E6E2D6] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#0B3048] text-[#0B3048]"
                                    >
                                        <option value="">Select Next Stage...</option>
                                        <option value="NEW">1. Applied (New)</option>
                                        <option value="REVIEWED">2. Under Review</option>
                                        <option value="SHORTLISTED">3. Shortlisted</option>
                                        <option value="INTERVIEW">4. Interview</option>
                                        <option value="SELECTED">5. Selected (Offer Extended)</option>
                                        <option value="REJECTED">6. Rejected</option>
                                    </select>
                                </div>

                                <div>
                                    <Label htmlFor="status-notes" className="text-xs font-semibold text-[#0B3048]">
                                        Stage Notes / Reason (Optional)
                                    </Label>
                                    <Textarea
                                        id="status-notes"
                                        rows={2}
                                        placeholder="e.g. Cleared technical screening; scheduled final interview round for Friday..."
                                        value={statusNotes}
                                        onChange={(e) => setStatusNotes(e.target.value)}
                                        className="text-xs mt-1 bg-white border-[#E6E2D6] text-[#0B3048]"
                                    />
                                </div>

                                <div className="flex justify-end gap-2 pt-1">
                                    <Button
                                        type="submit"
                                        disabled={!selectedStatus || updating}
                                        className="bg-[#0B3048] hover:bg-[#061A27] text-[#F2F0E9] text-xs h-9 px-4 font-semibold shadow-xs"
                                    >
                                        {updating ? 'Updating Stage...' : 'Save & Record in History'}
                                    </Button>
                                </div>
                            </form>
                        </div>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    )
}
