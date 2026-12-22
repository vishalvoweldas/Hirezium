'use client'

import React from 'react'
import {
    CheckCircle2,
    Clock,
    XCircle,
    Calendar,
    Award,
    Eye,
    Send,
    UserCheck,
    MessageSquare,
    AlertCircle,
    ChevronRight,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'

export interface StatusHistoryItem {
    id?: string
    status: string
    stageName?: string | null
    notes?: string | null
    changedBy?: string | null
    createdAt: string | Date
}

interface ApplicationTimelineProps {
    status: string
    appliedAt: string | Date
    updatedAt?: string | Date
    selectedAt?: string | Date | null
    notes?: string | null
    statusHistory?: StatusHistoryItem[]
    variant?: 'stepper' | 'detailed'
    className?: string
}

const STAGES = [
    { key: 'APPLIED', label: 'Applied', icon: Send },
    { key: 'UNDER_REVIEW', label: 'Under Review', icon: Eye },
    { key: 'SHORTLISTED', label: 'Shortlisted', icon: UserCheck },
    { key: 'INTERVIEW', label: 'Interview', icon: MessageSquare },
    { key: 'OUTCOME', label: 'Selected / Rejected', icon: Award },
]

export default function ApplicationTimeline({
    status,
    appliedAt,
    updatedAt,
    selectedAt,
    notes,
    statusHistory = [],
    variant = 'stepper',
    className = '',
}: ApplicationTimelineProps) {
    const isRejected = status === 'REJECTED'
    const isSelected = status === 'SELECTED'

    // Determine current stage index (0 to 4)
    const getStageIndex = (currentStatus: string): number => {
        switch (currentStatus) {
            case 'NEW':
                return 0
            case 'REVIEWED':
                return 1
            case 'SHORTLISTED':
                return 2
            case 'INTERVIEW':
            case 'STAGE_1':
            case 'STAGE_2':
            case 'STAGE_3':
            case 'STAGE_4':
            case 'STAGE_5':
                return 3
            case 'SELECTED':
            case 'REJECTED':
                return 4
            default:
                return 0
        }
    }

    const currentStageIndex = getStageIndex(status)

    // Synthesize timeline events if statusHistory is empty
    const getResolvedHistory = (): StatusHistoryItem[] => {
        if (statusHistory && statusHistory.length > 0) {
            return statusHistory
        }

        const events: StatusHistoryItem[] = [
            {
                status: 'NEW',
                stageName: 'Applied',
                notes: 'Application submitted successfully',
                changedBy: 'Candidate',
                createdAt: appliedAt,
            },
        ]

        if (currentStageIndex >= 1) {
            events.push({
                status: 'REVIEWED',
                stageName: 'Under Review',
                notes: 'Application reviewed by recruitment team',
                changedBy: 'Recruiter',
                createdAt: currentStageIndex === 1 ? updatedAt || appliedAt : appliedAt,
            })
        }

        if (currentStageIndex >= 2) {
            events.push({
                status: 'SHORTLISTED',
                stageName: 'Shortlisted',
                notes: 'Candidate profile shortlisted for further consideration',
                changedBy: 'Recruiter',
                createdAt: currentStageIndex === 2 ? updatedAt || appliedAt : appliedAt,
            })
        }

        if (currentStageIndex >= 3) {
            events.push({
                status: 'INTERVIEW',
                stageName: 'Interview',
                notes: 'Candidate moved to interview evaluation rounds',
                changedBy: 'Recruiter',
                createdAt: currentStageIndex === 3 ? updatedAt || appliedAt : appliedAt,
            })
        }

        if (isSelected) {
            events.push({
                status: 'SELECTED',
                stageName: 'Selected',
                notes: notes || 'Congratulations! Candidate selected for the position.',
                changedBy: 'Hiring Team',
                createdAt: selectedAt || updatedAt || appliedAt,
            })
        } else if (isRejected) {
            events.push({
                status: 'REJECTED',
                stageName: 'Rejected',
                notes: notes || 'Application not selected for this position.',
                changedBy: 'Hiring Team',
                createdAt: updatedAt || appliedAt,
            })
        }

        return events
    }

    const resolvedHistory = getResolvedHistory()

    // Stepper variant: vertical compact timeline on smartphones, horizontal progress pipeline on sm+
    if (variant === 'stepper') {
        return (
            <div className={`w-full py-2 min-w-0 ${className}`}>
                {/* Mobile vertical stepper (< sm) */}
                <div className="sm:hidden space-y-2.5 pl-1">
                    {STAGES.map((stage, idx) => {
                        const isPast = idx < currentStageIndex
                        const isCurrent = idx === currentStageIndex
                        let displayLabel = stage.label
                        if (idx === 4) {
                            if (isSelected) displayLabel = 'Selected'
                            else if (isRejected) displayLabel = 'Rejected'
                        }
                        return (
                            <div key={stage.key} className="flex items-center gap-3 min-w-0">
                                <div
                                    className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 text-xs font-bold border ${
                                        idx === 4 && isSelected
                                            ? 'bg-emerald-600 text-white border-emerald-600'
                                            : idx === 4 && isRejected
                                                ? 'bg-rose-600 text-white border-rose-600'
                                                : isPast || isCurrent
                                                    ? 'bg-[#0B3048] text-[#B9F12F] border-[#0B3048]'
                                                    : 'bg-[#FAF9F6] text-slate-400 border-slate-200'
                                    }`}
                                >
                                    {isPast && idx < 4 ? '✓' : idx + 1}
                                </div>
                                <span
                                    className={`text-xs truncate ${
                                        isCurrent
                                            ? 'font-bold text-[#061D29]'
                                            : isPast
                                                ? 'font-medium text-[#0B3048]'
                                                : 'text-slate-400'
                                    }`}
                                >
                                    {displayLabel}
                                    {isCurrent ? ' (Current)' : ''}
                                </span>
                            </div>
                        )
                    })}
                </div>

                {/* Desktop/Tablet horizontal stepper (sm+) */}
                <div className="hidden sm:flex items-center justify-between relative">
                    {STAGES.map((stage, idx) => {
                        const Icon = stage.icon
                        const isPast = idx < currentStageIndex
                        const isCurrent = idx === currentStageIndex
                        const isFuture = idx > currentStageIndex

                        // Step circle styles
                        let circleBg = 'bg-[#F2F0E9] text-gray-400 border-[#E6E2D6]'
                        let titleColor = 'text-gray-400'
                        let displayLabel = stage.label

                        if (idx === 4) {
                            if (isSelected) {
                                circleBg = 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                                titleColor = 'text-emerald-700 font-bold'
                                displayLabel = 'Selected'
                            } else if (isRejected) {
                                circleBg = 'bg-rose-600 text-white border-rose-600 shadow-sm'
                                titleColor = 'text-rose-700 font-bold'
                                displayLabel = 'Rejected'
                            } else if (isPast) {
                                circleBg = 'bg-[#0B3048] text-[#B9F12F] border-[#0B3048]'
                                titleColor = 'text-[#0B3048] font-medium'
                            }
                        } else if (isPast) {
                            circleBg = 'bg-[#0B3048] text-[#B9F12F] border-[#0B3048]'
                            titleColor = 'text-[#0B3048] font-semibold'
                        } else if (isCurrent) {
                            circleBg = 'bg-[#0B3048] text-[#B9F12F] border-[#B9F12F] ring-4 ring-[#B9F12F]/25 shadow-sm'
                            titleColor = 'text-[#0B3048] font-bold'
                        }

                        return (
                            <div key={stage.key} className="flex-1 flex flex-col items-center relative group">
                                {/* Connecting line */}
                                {idx > 0 && (
                                    <div
                                        className={`absolute top-4 -left-1/2 w-full h-[2px] -z-0 transition-all ${
                                            idx <= currentStageIndex
                                                ? isRejected && idx === 4
                                                    ? 'bg-rose-400'
                                                    : 'bg-[#0B3048]'
                                                : 'bg-[#E6E2D6]'
                                        }`}
                                    />
                                )}

                                {/* Step node icon */}
                                <div
                                    className={`w-8 h-8 rounded-full border-2 flex items-center justify-center relative z-10 transition-all ${circleBg}`}
                                    title={`${displayLabel} (${isPast ? 'Completed' : isCurrent ? 'Current Stage' : 'Pending'})`}
                                >
                                    {isPast && idx < 4 ? (
                                        <CheckCircle2 className="w-4 h-4" />
                                    ) : idx === 4 && isSelected ? (
                                        <Award className="w-4 h-4" />
                                    ) : idx === 4 && isRejected ? (
                                        <XCircle className="w-4 h-4" />
                                    ) : (
                                        <Icon className="w-3.5 h-3.5" />
                                    )}
                                </div>

                                {/* Step label */}
                                <span className={`text-[11px] sm:text-xs text-center mt-1.5 transition-colors leading-tight ${titleColor}`}>
                                    {displayLabel}
                                </span>
                            </div>
                        )
                    })}
                </div>
            </div>
        )
    }

    // Detailed variant (Vertical timeline with timestamps & event logs)
    return (
        <div className={`space-y-4 ${className}`}>
            {/* Horizontal summary stepper */}
            <div className="p-4 bg-[#F2F0E9]/60 rounded-xl border border-[#E6E2D6]">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#0B3048] block mb-2">
                    Application Progression Pipeline
                </span>
                <ApplicationTimeline
                    status={status}
                    appliedAt={appliedAt}
                    updatedAt={updatedAt}
                    selectedAt={selectedAt}
                    variant="stepper"
                />
            </div>

            {/* Vertical Event History Log */}
            <div className="mt-4">
                <h4 className="text-sm font-heading font-bold text-[#0B3048] mb-3 flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-[#0B3048]" />
                    Application History & Activity Log
                </h4>

                <div className="relative pl-6 space-y-6 before:content-[''] before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-[2px] before:bg-[#E6E2D6]">
                    {resolvedHistory.map((item, idx) => {
                        const itemDate = new Date(item.createdAt)
                        const isLatest = idx === resolvedHistory.length - 1

                        let dotColor = 'bg-[#0B3048]'
                        if (item.status === 'SELECTED') dotColor = 'bg-emerald-600'
                        if (item.status === 'REJECTED') dotColor = 'bg-rose-600'

                        return (
                            <div key={item.id || idx} className="relative group">
                                {/* Dot indicator */}
                                <div
                                    className={`absolute -left-6 top-1 w-3.5 h-3.5 rounded-full border-2 border-white ring-2 ring-[#B9F12F]/40 ${dotColor}`}
                                />

                                <div className="p-3 bg-white rounded-lg border border-[#E6E2D6] shadow-xs hover:border-[#0B3048]/30 transition-colors">
                                    <div className="flex flex-wrap items-center justify-between gap-1 mb-1">
                                        <div className="flex items-center gap-2">
                                            <span className="font-heading font-bold text-sm text-[#0B3048]">
                                                {item.stageName || item.status}
                                            </span>
                                            {isLatest && (
                                                <Badge variant="outline" className="text-[10px] bg-[#B9F12F]/20 text-[#0B3048] border-[#B9F12F] font-semibold">
                                                    Current Status
                                                </Badge>
                                            )}
                                        </div>
                                        <span className="text-xs text-gray-500 flex items-center gap-1">
                                            <Calendar className="w-3 h-3 text-gray-400" />
                                            {itemDate.toLocaleDateString()} at{' '}
                                            {itemDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                        </span>
                                    </div>

                                    {item.notes && (
                                        <p className="text-xs text-gray-600 leading-relaxed mt-1">
                                            {item.notes}
                                        </p>
                                    )}

                                    {item.changedBy && (
                                        <div className="text-[10px] text-gray-400 mt-2 flex items-center gap-1">
                                            Updated by: <span className="font-medium text-gray-600">{item.changedBy}</span>
                                        </div>
                                    )}
                                </div>
                            </div>
                        )
                    })}
                </div>
            </div>
        </div>
    )
}
