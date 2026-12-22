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
import { Input } from '@/components/ui/input'
import ApplicationTimeline, { StatusHistoryItem } from '@/components/ApplicationTimeline'
import { Clock, Building2, Briefcase, User, Calendar } from 'lucide-react'
import { useToast } from '@/components/shared/ToastProvider'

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
        interviews?: any[]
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
    const { showToast } = useToast()
    const [selectedStatus, setSelectedStatus] = useState<string>('')
    const [statusNotes, setStatusNotes] = useState<string>('')
    const [sendUpdateEmail, setSendUpdateEmail] = useState<boolean>(false)
    const [updating, setUpdating] = useState(false)

    // Interview scheduling state
    const [showInterviewForm, setShowInterviewForm] = useState(false)
    const [roundName, setRoundName] = useState('Technical Round 1')
    const [interviewDate, setInterviewDate] = useState('')
    const [startTime, setStartTime] = useState('10:00')
    const [endTime, setEndTime] = useState('10:45')
    const [timeZone, setTimeZone] = useState('Asia/Kolkata')
    const [mode, setMode] = useState<'ONLINE' | 'TELEPHONE' | 'IN_PERSON'>('ONLINE')
    const [meetingLinkOrLocation, setMeetingLinkOrLocation] = useState('')
    const [instructions, setInstructions] = useState('')
    const [schedulingInterview, setSchedulingInterview] = useState(false)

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
        if (!selectedStatus && !statusNotes.trim()) return

        setUpdating(true)

        try {
            const res = await fetch(`/api/applications/${application.id}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    ...(selectedStatus && { status: selectedStatus }),
                    notes: statusNotes.trim() || undefined,
                    sendUpdateEmail: !selectedStatus ? sendUpdateEmail : undefined,
                }),
            })

            if (res.ok) {
                setSelectedStatus('')
                setStatusNotes('')
                setSendUpdateEmail(false)
                showToast('Application updated successfully', 'success')
                if (onStatusUpdated) onStatusUpdated()
                onClose()
            } else {
                const data = await res.json()
                showToast(data.error || 'Failed to update application status', 'error')
            }
        } catch (error) {
            console.error('Update status error:', error)
            showToast('Failed to update status', 'error')
        } finally {
            setUpdating(false)
        }
    }

    const handleScheduleInterview = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!interviewDate || !roundName.trim()) {
            showToast('Please enter round name and interview date', 'error')
            return
        }
        setSchedulingInterview(true)
        try {
            const res = await fetch('/api/interviews', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    applicationId: application.id,
                    roundName,
                    interviewDate,
                    startTime,
                    endTime,
                    timeZone,
                    mode,
                    meetingLinkOrLocation: meetingLinkOrLocation.trim() || null,
                    instructions: instructions.trim() || null,
                }),
            })
            const data = await res.json()
            if (!res.ok) {
                throw new Error(data.error || 'Failed to schedule interview')
            }
            showToast(
                data.emailSent
                    ? 'Interview scheduled and candidate notified!'
                    : 'Interview scheduled (email queued in outbox)',
                'success'
            )
            setShowInterviewForm(false)
            if (onStatusUpdated) onStatusUpdated()
            onClose()
        } catch (err: any) {
            showToast(err.message || 'Could not schedule interview', 'error')
        } finally {
            setSchedulingInterview(false)
        }
    }

    const handleCancelInterview = async (interviewId: string) => {
        try {
            const res = await fetch(`/api/interviews/${interviewId}`, {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ action: 'CANCEL' }),
            })
            if (res.ok) {
                showToast('Interview cancelled and candidate notified', 'info')
                if (onStatusUpdated) onStatusUpdated()
                onClose()
            }
        } catch {
            showToast('Failed to cancel interview', 'error')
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
                                        Move Candidate to Stage (or leave blank to add a note)
                                    </Label>
                                    <select
                                        id="status-select"
                                        value={selectedStatus}
                                        onChange={(e) => setSelectedStatus(e.target.value)}
                                        className="w-full h-10 px-3 mt-1 rounded-md border border-[#E6E2D6] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#0B3048] text-[#0B3048]"
                                    >
                                        <option value="">Keep Current Stage (Note Only)</option>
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
                                        Stage Notes / Candidate Instructions (Optional)
                                    </Label>
                                    <Textarea
                                        id="status-notes"
                                        rows={2}
                                        placeholder="e.g. Cleared technical screening; please bring portfolio..."
                                        value={statusNotes}
                                        onChange={(e) => setStatusNotes(e.target.value)}
                                        className="text-xs mt-1 bg-white border-[#E6E2D6] text-[#0B3048]"
                                    />
                                </div>

                                {!selectedStatus && (
                                    <label className="flex items-center gap-2 text-xs text-[#0B3048]">
                                        <input
                                            type="checkbox"
                                            checked={sendUpdateEmail}
                                            onChange={(e) => setSendUpdateEmail(e.target.checked)}
                                            className="w-4 h-4"
                                        />
                                        Send update email to candidate for this note
                                    </label>
                                )}

                                <div className="flex flex-wrap justify-between gap-2 pt-1">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() => setShowInterviewForm(!showInterviewForm)}
                                        className="text-xs h-9"
                                    >
                                        <Calendar className="w-3.5 h-3.5 mr-1.5" />
                                        {showInterviewForm ? 'Hide Interview Scheduler' : 'Schedule Interview'}
                                    </Button>
                                    <Button
                                        type="submit"
                                        disabled={(!selectedStatus && !statusNotes.trim()) || updating}
                                        className="bg-[#0B3048] hover:bg-[#061A27] text-[#F2F0E9] text-xs h-9 px-4 font-semibold shadow-xs"
                                    >
                                        {updating ? 'Updating...' : 'Save & Record in History'}
                                    </Button>
                                </div>
                            </form>

                            {/* Existing Scheduled Interviews */}
                            {Array.isArray(application.interviews) && application.interviews.length > 0 && (
                                <div className="mt-4 space-y-2">
                                    <h5 className="text-xs font-bold uppercase text-[#0B3048]">Scheduled Interviews</h5>
                                    {application.interviews.map((iv: any) => (
                                        <div key={iv.id} className="p-3 rounded-lg border border-slate-200 bg-white flex flex-wrap items-center justify-between gap-2 text-xs">
                                            <div>
                                                <p className="font-semibold text-[#061D29]">{iv.roundName} ({iv.status})</p>
                                                <p className="text-slate-600">
                                                    {new Date(iv.interviewDate).toLocaleDateString()} • {iv.startTime}–{iv.endTime} ({iv.timeZone}) • {iv.mode}
                                                </p>
                                            </div>
                                            {iv.status !== 'CANCELLED' && iv.status !== 'COMPLETED' && (
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="outline"
                                                    onClick={() => handleCancelInterview(iv.id)}
                                                    className="text-rose-600 border-rose-200 h-8 text-xs"
                                                >
                                                    Cancel Interview
                                                </Button>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            )}

                            {/* Structured Interview Scheduler */}
                            {showInterviewForm && (
                                <form onSubmit={handleScheduleInterview} className="mt-4 p-4 rounded-xl border border-[#0B3048]/20 bg-white space-y-3">
                                    <h5 className="text-sm font-bold text-[#0B3048]">Schedule Structured Interview</h5>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <div>
                                            <Label className="text-xs">Round Name *</Label>
                                            <Input
                                                value={roundName}
                                                onChange={(e) => setRoundName(e.target.value)}
                                                className="h-9 text-xs mt-1"
                                            />
                                        </div>
                                        <div>
                                            <Label className="text-xs">Date *</Label>
                                            <Input
                                                type="date"
                                                required
                                                value={interviewDate}
                                                onChange={(e) => setInterviewDate(e.target.value)}
                                                className="h-9 text-xs mt-1"
                                            />
                                        </div>
                                        <div>
                                            <Label className="text-xs">Start Time *</Label>
                                            <Input
                                                type="time"
                                                value={startTime}
                                                onChange={(e) => setStartTime(e.target.value)}
                                                className="h-9 text-xs mt-1"
                                            />
                                        </div>
                                        <div>
                                            <Label className="text-xs">End Time *</Label>
                                            <Input
                                                type="time"
                                                value={endTime}
                                                onChange={(e) => setEndTime(e.target.value)}
                                                className="h-9 text-xs mt-1"
                                            />
                                        </div>
                                        <div>
                                            <Label className="text-xs">Mode</Label>
                                            <select
                                                value={mode}
                                                onChange={(e) => setMode(e.target.value as any)}
                                                className="w-full h-9 px-2 rounded-md border border-slate-200 text-xs mt-1 bg-white"
                                            >
                                                <option value="ONLINE">Online (Video)</option>
                                                <option value="TELEPHONE">Telephone</option>
                                                <option value="IN_PERSON">In-Person</option>
                                            </select>
                                        </div>
                                        <div>
                                            <Label className="text-xs">Time Zone</Label>
                                            <Input
                                                value={timeZone}
                                                onChange={(e) => setTimeZone(e.target.value)}
                                                className="h-9 text-xs mt-1"
                                            />
                                        </div>
                                    </div>
                                    <div>
                                        <Label className="text-xs">Meeting Link or Office Location</Label>
                                        <Input
                                            value={meetingLinkOrLocation}
                                            onChange={(e) => setMeetingLinkOrLocation(e.target.value)}
                                            placeholder="https://meet.google.com/... or Office Address"
                                            className="h-9 text-xs mt-1"
                                        />
                                    </div>
                                    <div>
                                        <Label className="text-xs">Instructions for Candidate</Label>
                                        <Textarea
                                            rows={2}
                                            value={instructions}
                                            onChange={(e) => setInstructions(e.target.value)}
                                            placeholder="Join 5 minutes early, keep resume handy..."
                                            className="text-xs mt-1"
                                        />
                                    </div>
                                    <Button
                                        type="submit"
                                        disabled={schedulingInterview}
                                        className="w-full bg-[#B9F12F] hover:bg-[#a6dc24] text-[#061D29] font-bold h-9 text-xs"
                                    >
                                        {schedulingInterview ? 'Scheduling...' : 'Confirm & Send Interview Invite'}
                                    </Button>
                                </form>
                            )}
                        </div>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    )
}
