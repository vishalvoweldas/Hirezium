'use client'

import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Filter, MapPin, Briefcase, Users, X } from 'lucide-react'
import {
    APPLICATION_STATUS_OPTIONS,
    EXPERIENCE_FILTER_OPTIONS,
    CANDIDATE_TYPE_OPTIONS,
    UNSPECIFIED_LOCATION_VALUE,
} from '@/lib/applicant-filters'

export interface ApplicantFiltersValue {
    status: string
    location: string
    experience: string
    candidateType: string
}

interface ApplicantFiltersBarProps {
    filters: ApplicantFiltersValue
    onChange: (next: Partial<ApplicantFiltersValue>) => void
    onReset: () => void
    availableLocations: string[]
    hasUnspecifiedLocation?: boolean
    extraActiveChips?: Array<{ key: string; label: string; onClear: () => void }>
}

export default function ApplicantFiltersBar({
    filters,
    onChange,
    onReset,
    availableLocations,
    hasUnspecifiedLocation = false,
    extraActiveChips = [],
}: ApplicantFiltersBarProps) {
    const activeChips: Array<{ key: string; label: string; onClear: () => void }> = [...extraActiveChips]

    if (filters.status && filters.status !== 'ALL') {
        const label =
            APPLICATION_STATUS_OPTIONS.find((o) => o.value === filters.status)?.label || filters.status
        activeChips.push({
            key: 'status',
            label: `Status: ${label}`,
            onClear: () => onChange({ status: 'ALL' }),
        })
    }

    if (filters.location && filters.location !== 'ALL') {
        const label =
            filters.location === UNSPECIFIED_LOCATION_VALUE ? 'Unspecified Location' : filters.location
        activeChips.push({
            key: 'location',
            label: `Location: ${label}`,
            onClear: () => onChange({ location: 'ALL' }),
        })
    }

    if (filters.experience && filters.experience !== 'ALL') {
        const label =
            EXPERIENCE_FILTER_OPTIONS.find((o) => o.value === filters.experience)?.label ||
            filters.experience
        activeChips.push({
            key: 'experience',
            label: `Experience: ${label}`,
            onClear: () => onChange({ experience: 'ALL' }),
        })
    }

    if (filters.candidateType && filters.candidateType !== 'ALL') {
        const label =
            CANDIDATE_TYPE_OPTIONS.find((o) => o.value === filters.candidateType)?.label ||
            filters.candidateType
        activeChips.push({
            key: 'candidateType',
            label: `Type: ${label}`,
            onClear: () => onChange({ candidateType: 'ALL' }),
        })
    }

    return (
        <div className="space-y-3 pt-3 mt-3 border-t border-[#E6E2D6]">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {/* Application Status */}
                <div className="space-y-1.5">
                    <Label
                        htmlFor="filter-status"
                        className="text-xs font-semibold text-[#0B3048] flex items-center gap-1.5"
                    >
                        <Filter className="w-3.5 h-3.5 text-[#0B3048]" />
                        Application Status
                    </Label>
                    <select
                        id="filter-status"
                        value={filters.status}
                        onChange={(e) => onChange({ status: e.target.value })}
                        className="w-full h-10 px-3 rounded-lg border border-[#E6E2D6] text-xs bg-[#FAF9F6] font-medium text-[#0B3048] focus:outline-none focus:ring-2 focus:ring-[#0B3048]"
                    >
                        {APPLICATION_STATUS_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                                {opt.label}
                            </option>
                        ))}
                    </select>
                </div>

                {/* Location (dynamic) */}
                <div className="space-y-1.5">
                    <Label
                        htmlFor="filter-location"
                        className="text-xs font-semibold text-[#0B3048] flex items-center gap-1.5"
                    >
                        <MapPin className="w-3.5 h-3.5 text-[#0B3048]" />
                        Location
                    </Label>
                    <select
                        id="filter-location"
                        value={filters.location}
                        onChange={(e) => onChange({ location: e.target.value })}
                        className="w-full h-10 px-3 rounded-lg border border-[#E6E2D6] text-xs bg-[#FAF9F6] font-medium text-[#0B3048] focus:outline-none focus:ring-2 focus:ring-[#0B3048]"
                    >
                        <option value="ALL">All Locations</option>
                        {availableLocations.map((loc) => (
                            <option key={loc} value={loc}>
                                {loc}
                            </option>
                        ))}
                        {hasUnspecifiedLocation && (
                            <option value={UNSPECIFIED_LOCATION_VALUE}>Unspecified Location</option>
                        )}
                    </select>
                </div>

                {/* Experience Range */}
                <div className="space-y-1.5">
                    <Label
                        htmlFor="filter-experience"
                        className="text-xs font-semibold text-[#0B3048] flex items-center gap-1.5"
                    >
                        <Briefcase className="w-3.5 h-3.5 text-[#0B3048]" />
                        Experience
                    </Label>
                    <select
                        id="filter-experience"
                        value={filters.experience}
                        onChange={(e) => onChange({ experience: e.target.value })}
                        className="w-full h-10 px-3 rounded-lg border border-[#E6E2D6] text-xs bg-[#FAF9F6] font-medium text-[#0B3048] focus:outline-none focus:ring-2 focus:ring-[#0B3048]"
                    >
                        {EXPERIENCE_FILTER_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                                {opt.label}
                            </option>
                        ))}
                    </select>
                </div>

                {/* Candidate Type */}
                <div className="space-y-1.5">
                    <Label
                        htmlFor="filter-candidate-type"
                        className="text-xs font-semibold text-[#0B3048] flex items-center gap-1.5"
                    >
                        <Users className="w-3.5 h-3.5 text-[#0B3048]" />
                        Candidate Type
                    </Label>
                    <select
                        id="filter-candidate-type"
                        value={filters.candidateType}
                        onChange={(e) => onChange({ candidateType: e.target.value })}
                        className="w-full h-10 px-3 rounded-lg border border-[#E6E2D6] text-xs bg-[#FAF9F6] font-medium text-[#0B3048] focus:outline-none focus:ring-2 focus:ring-[#0B3048]"
                    >
                        {CANDIDATE_TYPE_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                                {opt.label}
                            </option>
                        ))}
                    </select>
                </div>
            </div>

            {/* Active Filter Chips & Reset */}
            {activeChips.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-medium text-[#8C877A] mr-1">Active:</span>
                        {activeChips.map((chip) => (
                            <Badge
                                key={chip.key}
                                variant="secondary"
                                className="bg-[#B9F12F]/20 text-[#0B3048] border border-[#B9F12F]/40 font-medium text-[11px] gap-1 pr-1.5"
                            >
                                <span>{chip.label}</span>
                                <button
                                    type="button"
                                    onClick={chip.onClear}
                                    aria-label={`Remove ${chip.label} filter`}
                                    className="hover:bg-[#0B3048]/10 rounded-full p-0.5"
                                >
                                    <X className="w-3 h-3" />
                                </button>
                            </Badge>
                        ))}
                    </div>
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={onReset}
                        className="h-8 text-xs font-semibold text-[#0B3048] hover:bg-slate-100"
                    >
                        <X className="w-3.5 h-3.5 mr-1" />
                        Reset Filters
                    </Button>
                </div>
            )}
        </div>
    )
}
