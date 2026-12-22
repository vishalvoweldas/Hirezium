'use client'

import { useState, useEffect, useRef, useMemo } from 'react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import {
    User,
    MapPin,
    Languages,
    GraduationCap,
    Briefcase,
    Award,
    Sliders,
    FileText,
    Plus,
    Trash2,
    Upload,
    ExternalLink,
    CheckCircle2,
    AlertTriangle,
    Loader2,
    ChevronDown,
    ChevronUp,
} from 'lucide-react'
import { useToast } from '@/components/shared/ToastProvider'
import {
    getPreviewResumeUrl,
    getProfileCompletionChecklist,
    calculateProfileCompletion,
} from '@/lib/utils'
import CascadingLocationSelect from '@/components/candidate/CascadingLocationSelect'
import {
    QUALIFICATION_CATEGORIES,
    getDegreeOptionsForQualification,
    getGraduationYearOptions,
} from '@/lib/education-options'

const COMMON_LANGUAGES = [
    'Arabic',
    'Assamese',
    'Bengali',
    'English',
    'French',
    'German',
    'Gujarati',
    'Hindi',
    'Japanese',
    'Kannada',
    'Malayalam',
    'Mandarin',
    'Marathi',
    'Odia',
    'Punjabi',
    'Spanish',
    'Tamil',
    'Telugu',
    'Urdu',
]

const PROFICIENCY_OPTIONS = [
    { value: 'BASIC', label: 'Basic' },
    { value: 'CONVERSATIONAL', label: 'Conversational' },
    { value: 'PROFESSIONAL', label: 'Professional' },
    { value: 'NATIVE_BILINGUAL', label: 'Native / Bilingual' },
]

const SUGGESTED_SKILLS = [
    'JavaScript',
    'TypeScript',
    'React',
    'Node.js',
    'Python',
    'Java',
    'SQL',
    'Excel',
    'Communication',
    'Customer Support',
    'Sales',
    'Digital Marketing',
    'Data Analysis',
]

interface LanguageEntry {
    language: string
    spokenProficiency: 'BASIC' | 'CONVERSATIONAL' | 'PROFESSIONAL' | 'NATIVE_BILINGUAL'
    readingProficiency?: 'BASIC' | 'CONVERSATIONAL' | 'PROFESSIONAL' | 'NATIVE_BILINGUAL' | ''
    writingProficiency?: 'BASIC' | 'CONVERSATIONAL' | 'PROFESSIONAL' | 'NATIVE_BILINGUAL' | ''
}

interface EducationEntry {
    qualification: string
    degree: string
    specialization: string
    institution: string
    graduationYear: string
    isPursuing: boolean
}

interface ExperienceEntry {
    company: string
    jobTitle: string
    startDate: string
    endDate: string
    isCurrent: boolean
    description: string
}

interface CertificationEntry {
    name: string
    issuer: string
    issueDate: string
    credentialUrl: string
}

const SECTION_META = [
    { id: 'personal', checklistKey: 'basic', label: 'Personal Information', icon: User, required: true },
    { id: 'address', checklistKey: 'location', label: 'Address Information', icon: MapPin, required: true },
    { id: 'languages', checklistKey: 'languages', label: 'Languages', icon: Languages, required: false },
    { id: 'education', checklistKey: 'education', label: 'Education', icon: GraduationCap, required: true },
    { id: 'experience', checklistKey: 'experience', label: 'Work Experience', icon: Briefcase, required: true },
    { id: 'skills', checklistKey: 'skills', label: 'Skills', icon: Award, required: false },
    { id: 'preferences', checklistKey: 'preferences', label: 'Job Preferences', icon: Sliders, required: false },
    { id: 'resume', checklistKey: 'resume', label: 'Resume & Documents', icon: FileText, required: true },
] as const

export default function CandidateProfilePage() {
    const { showToast } = useToast()
    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)
    const [uploadingResume, setUploadingResume] = useState(false)
    const [saveError, setSaveError] = useState<string | null>(null)
    const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
    const [lastSavedAt, setLastSavedAt] = useState<string | null>(null)
    const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false)
    const [mobileNavOpen, setMobileNavOpen] = useState(false)
    const savingRef = useRef(false)
    const [activeSection, setActiveSection] = useState<string>('personal')

    const [email, setEmail] = useState('')
    const [firstName, setFirstName] = useState('')
    const [lastName, setLastName] = useState('')
    const [phone, setPhone] = useState('')
    const [bio, setBio] = useState('')
    const [profilePhotoUrl, setProfilePhotoUrl] = useState('')

    // Structured Address (Area / Locality removed per spec)
    const [country, setCountry] = useState('')
    const [state, setState] = useState('')
    const [city, setCity] = useState('')
    const [addressLine1, setAddressLine1] = useState('')
    const [addressLine2, setAddressLine2] = useState('')
    const [postalCode, setPostalCode] = useState('')
    const [legacyLocation, setLegacyLocation] = useState('')

    // Experience summary
    const [experience, setExperience] = useState<number>(0)
    const [currentCompany, setCurrentCompany] = useState('')
    const [currentRole, setCurrentRole] = useState('')
    const [noticePeriod, setNoticePeriod] = useState('')
    const [currentCtc, setCurrentCtc] = useState('')
    const [expectedCtc, setExpectedCtc] = useState('')

    // Skills & Certifications
    const [skills, setSkills] = useState<string[]>([])
    const [softSkills, setSoftSkills] = useState<string[]>([])
    const [skillInput, setSkillInput] = useState('')
    const [softSkillInput, setSoftSkillInput] = useState('')
    const [certifications, setCertifications] = useState<CertificationEntry[]>([])

    // Languages (Search Language input removed per spec)
    const [languages, setLanguages] = useState<LanguageEntry[]>([])
    const [newLang, setNewLang] = useState('')
    const [newLangOther, setNewLangOther] = useState('')
    const [newSpoken, setNewSpoken] = useState<LanguageEntry['spokenProficiency']>('CONVERSATIONAL')
    const [newReading, setNewReading] = useState<LanguageEntry['readingProficiency']>('')
    const [newWriting, setNewWriting] = useState<LanguageEntry['writingProficiency']>('')

    // Education & Work History
    const [educations, setEducations] = useState<EducationEntry[]>([])
    const [experiences, setExperiences] = useState<ExperienceEntry[]>([])

    // Job Preferences
    const [preferredJobTitles, setPreferredJobTitles] = useState('')
    const [preferredIndustries, setPreferredIndustries] = useState('')
    const [preferredLocations, setPreferredLocations] = useState('')
    const [preferredWorkModes, setPreferredWorkModes] = useState<string[]>([])
    const [preferredJobTypes, setPreferredJobTypes] = useState<string[]>([])
    const [willingToRelocate, setWillingToRelocate] = useState(false)
    const [linkedinUrl, setLinkedinUrl] = useState('')
    const [portfolioUrl, setPortfolioUrl] = useState('')

    // Resume
    const [resumeUrl, setResumeUrl] = useState('')
    const [resumePublicId, setResumePublicId] = useState('')

    const graduationYears = useMemo(() => getGraduationYearOptions(1965), [])

    // Live completion state (consistent between header & left progression sidebar)
    const liveProfileSnapshot = useMemo(
        () => ({
            firstName,
            lastName,
            phone,
            country,
            state,
            city,
            resumeUrl,
            skills,
            experience,
            currentCompany,
            currentRole,
            currentCtc,
            noticePeriod,
            languages,
            educations,
            experiences,
            preferredJobTitles: preferredJobTitles.split(',').map((s) => s.trim()).filter(Boolean),
            preferredWorkModes,
            preferredLocations: preferredLocations.split(',').map((s) => s.trim()).filter(Boolean),
            expectedCtc,
        }),
        [
            firstName,
            lastName,
            phone,
            country,
            state,
            city,
            resumeUrl,
            skills,
            experience,
            currentCompany,
            currentRole,
            currentCtc,
            noticePeriod,
            languages,
            educations,
            experiences,
            preferredJobTitles,
            preferredWorkModes,
            preferredLocations,
            expectedCtc,
        ]
    )

    const checklist = useMemo(
        () => getProfileCompletionChecklist(liveProfileSnapshot),
        [liveProfileSnapshot]
    )
    const completion = useMemo(
        () => calculateProfileCompletion(liveProfileSnapshot),
        [liveProfileSnapshot]
    )

    const checklistMap = useMemo(() => {
        const m = new Map<string, boolean>()
        for (const item of checklist) m.set(item.key, item.completed)
        return m
    }, [checklist])

    useEffect(() => {
        fetchProfile()
    }, [])

    // Auto-scroll to #section-<id> when linked from Candidate Dashboard Profile Readiness cards
    useEffect(() => {
        if (loading || typeof window === 'undefined') return
        const hash = window.location.hash.replace('#', '')
        if (!hash) return
        const target = document.getElementById(hash)
        if (target) {
            setTimeout(() => {
                target.scrollIntoView({ behavior: 'smooth', block: 'start' })
                setActiveSection(hash.replace(/^section-/, ''))
            }, 100)
        }
    }, [loading])

    // Track active section while scrolling
    useEffect(() => {
        if (loading || typeof window === 'undefined' || !('IntersectionObserver' in window)) return
        const observer = new IntersectionObserver(
            (entries) => {
                const visible = entries
                    .filter((e) => e.isIntersecting)
                    .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
                if (visible[0]?.target?.id) {
                    setActiveSection(visible[0].target.id.replace(/^section-/, ''))
                }
            },
            { rootMargin: '-20% 0px -65% 0px', threshold: 0.05 }
        )

        for (const sec of SECTION_META) {
            const el = document.getElementById(`section-${sec.id}`)
            if (el) observer.observe(el)
        }
        return () => observer.disconnect()
    }, [loading])

    const scrollToSection = (sectionId: string) => {
        setActiveSection(sectionId)
        setMobileNavOpen(false)
        const el = document.getElementById(`section-${sectionId}`)
        if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'start' })
        }
    }

    const fetchProfile = async () => {
        setLoading(true)
        try {
            const res = await fetch('/api/candidate/profile', {

            })
            if (!res.ok) throw new Error('Failed to load profile')
            const data = await res.json()
            const p = data.profile

            setEmail(data.email || '')
            setFirstName(p.firstName || '')
            setLastName(p.lastName || '')
            setPhone(p.phone || '')
            setBio(p.bio || '')
            setProfilePhotoUrl(p.profilePhotoUrl || '')

            setCountry(p.country || '')
            setState(p.state || '')
            setCity(p.city || '')
            setAddressLine1(p.addressLine1 || '')
            setAddressLine2(p.addressLine2 || '')
            setPostalCode(p.postalCode || '')
            setLegacyLocation(p.location || '')

            setExperience(p.experience ?? 0)
            setCurrentCompany(p.currentCompany || '')
            setCurrentRole(p.currentRole || '')
            setNoticePeriod(p.noticePeriod || '')
            setCurrentCtc(p.currentCtc || '')
            setExpectedCtc(p.expectedCtc || '')

            setSkills(p.skills || [])
            setSoftSkills(p.softSkills || [])
            setLanguages(
                (p.languages || []).map((l: any) => ({
                    language: l.language,
                    spokenProficiency: l.spokenProficiency,
                    readingProficiency: l.readingProficiency || '',
                    writingProficiency: l.writingProficiency || '',
                }))
            )
            setEducations(
                (p.educations || []).map((e: any) => ({
                    qualification: e.qualification || '',
                    degree: e.degree || '',
                    specialization: e.specialization || '',
                    institution: e.institution || '',
                    graduationYear: e.graduationYear ? String(e.graduationYear) : '',
                    isPursuing: Boolean(e.isPursuing),
                }))
            )
            setExperiences(
                (p.experiences || []).map((ex: any) => ({
                    company: ex.company || '',
                    jobTitle: ex.jobTitle || '',
                    startDate: ex.startDate ? String(ex.startDate).slice(0, 10) : '',
                    endDate: ex.endDate ? String(ex.endDate).slice(0, 10) : '',
                    isCurrent: Boolean(ex.isCurrent),
                    description: ex.description || '',
                }))
            )
            setCertifications(
                (p.certifications || []).map((c: any) => ({
                    name: c.name || '',
                    issuer: c.issuer || '',
                    issueDate: c.issueDate ? String(c.issueDate).slice(0, 10) : '',
                    credentialUrl: c.credentialUrl || '',
                }))
            )

            setPreferredJobTitles((p.preferredJobTitles || []).join(', '))
            setPreferredIndustries((p.preferredIndustries || []).join(', '))
            setPreferredLocations((p.preferredLocations || []).join(', '))
            setPreferredWorkModes(p.preferredWorkModes || [])
            setPreferredJobTypes(p.preferredJobTypes || [])
            setWillingToRelocate(Boolean(p.willingToRelocate))
            setLinkedinUrl(p.linkedinUrl || '')
            setPortfolioUrl(p.portfolioUrl || '')

            setResumeUrl(p.resumeUrl || '')
            setResumePublicId(p.resumePublicId || '')
        } catch (err) {
            console.error(err)
            showToast('Failed to load profile', 'error')
        } finally {
            setLoading(false)
        }
    }

    const validateForm = (): Record<string, string> => {
        const errs: Record<string, string> = {}
        if (!firstName.trim()) errs.firstName = 'First name is required'
        if (!lastName.trim()) errs.lastName = 'Last name is required'
        if (!country.trim()) errs.country = 'Country is required'
        if (!state.trim()) errs.state = 'State / Province is required'
        if (!city.trim()) errs.city = 'City is required'

        const validEdu = educations.filter(
            (e) => e.qualification.trim() && e.degree.trim() && (e.graduationYear.trim() || e.isPursuing)
        )
        if (validEdu.length === 0) {
            errs.education = 'Add at least one education record with Qualification, Degree / Course, and Graduation Year'
        }

        if (Number(experience) > 0) {
            if (!currentCompany.trim()) errs.currentCompany = 'Current / Last Company is required for experienced candidates'
            if (!currentRole.trim()) errs.currentRole = 'Current / Last Role is required for experienced candidates'
            if (!currentCtc.trim()) errs.currentCtc = 'Current CTC is required for experienced candidates'
            if (!noticePeriod.trim()) errs.noticePeriod = 'Notice Period is required for experienced candidates'
            const validRoles = experiences.filter((ex) => ex.company.trim() && ex.jobTitle.trim() && ex.startDate)
            if (validRoles.length === 0) {
                errs.experiences = 'Add at least one primary work experience record'
            }
        }
        return errs
    }

    const handleSaveProfile = async () => {
        if (savingRef.current) return
        const errs = validateForm()
        setFieldErrors(errs)
        const errorKeys = Object.keys(errs)
        if (errorKeys.length > 0) {
            const firstMsg = errs[errorKeys[0]]
            setSaveError(firstMsg)
            showToast(firstMsg, 'error')
            if (errs.firstName || errs.lastName) scrollToSection('personal')
            else if (errs.country || errs.state || errs.city) scrollToSection('address')
            else if (errs.education) scrollToSection('education')
            else if (errs.currentCompany || errs.currentRole || errs.currentCtc || errs.noticePeriod || errs.experiences)
                scrollToSection('experience')
            return
        }

        savingRef.current = true
        setSaving(true)
        setSaveError(null)
        try {
            const payload = {
                firstName: firstName.trim(),
                lastName: lastName.trim(),
                phone: phone.trim() || null,
                bio: bio.trim() || null,
                profilePhotoUrl: profilePhotoUrl.trim() || null,
                country: country.trim() || null,
                state: state.trim() || null,
                city: city.trim() || null,
                area: null,
                addressLine1: addressLine1.trim() || null,
                addressLine2: addressLine2.trim() || null,
                postalCode: postalCode.trim() || null,
                location: [city, state, country].filter((x) => x.trim()).join(', ') || legacyLocation || null,
                experience: Number(experience) || 0,
                currentCompany: Number(experience) > 0 ? currentCompany.trim() || null : null,
                currentRole: Number(experience) > 0 ? currentRole.trim() || null : null,
                noticePeriod: Number(experience) > 0 ? noticePeriod.trim() || null : null,
                currentCtc: Number(experience) > 0 ? currentCtc.trim() || null : null,
                expectedCtc: expectedCtc.trim() || null,
                skills,
                softSkills,
                languages: languages.map((l) => ({
                    language: l.language,
                    spokenProficiency: l.spokenProficiency,
                    readingProficiency: l.readingProficiency || null,
                    writingProficiency: l.writingProficiency || null,
                })),
                educations: educations
                    .filter((e) => e.qualification.trim() && e.degree.trim() && (e.institution.trim() || e.graduationYear.trim()))
                    .map((e) => ({
                        qualification: e.qualification.trim(),
                        degree: e.degree.trim(),
                        specialization: e.specialization.trim() || null,
                        institution: e.institution.trim() || 'Not Specified',
                        graduationYear: e.graduationYear ? parseInt(e.graduationYear, 10) : null,
                        isPursuing: e.isPursuing,
                    })),
                experiences: experiences
                    .filter((ex) => ex.company.trim() && ex.jobTitle.trim() && ex.startDate)
                    .map((ex) => ({
                        company: ex.company.trim(),
                        jobTitle: ex.jobTitle.trim(),
                        startDate: ex.startDate,
                        endDate: ex.isCurrent ? null : ex.endDate || null,
                        isCurrent: ex.isCurrent,
                        description: ex.description.trim() || null,
                    })),
                certifications: certifications
                    .filter((c) => c.name.trim())
                    .map((c) => ({
                        name: c.name.trim(),
                        issuer: c.issuer.trim() || null,
                        issueDate: c.issueDate || null,
                        credentialUrl: c.credentialUrl.trim() || null,
                    })),
                preferredJobTitles: preferredJobTitles.split(',').map((s) => s.trim()).filter(Boolean),
                preferredIndustries: preferredIndustries.split(',').map((s) => s.trim()).filter(Boolean),
                preferredLocations: preferredLocations.split(',').map((s) => s.trim()).filter(Boolean),
                preferredWorkModes,
                preferredJobTypes,
                willingToRelocate,
                linkedinUrl: linkedinUrl.trim() || null,
                portfolioUrl: portfolioUrl.trim() || null,
                resumeUrl: resumeUrl.trim() || null,
                resumePublicId: resumePublicId.trim() || null,
            }

            const res = await fetch('/api/candidate/profile', {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(payload),
            })

            const data = await res.json()
            if (!res.ok) {
                throw new Error(data.error || 'Failed to save profile')
            }

            setHasUnsavedChanges(false)
            setFieldErrors({})
            setLastSavedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }))
            setSaveError(null)
            showToast('Profile saved successfully!', 'success')
        } catch (err: any) {
            const msg =
                err.message ||
                'Could not save profile. Your entered data and uploaded resume are still preserved—please retry.'
            setSaveError(msg)
            showToast(msg, 'error')
        } finally {
            savingRef.current = false
            setSaving(false)
        }
    }

    const handleResumeUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0]
        if (!file) return

        const allowedTypes = [
            'application/pdf',
            'application/msword',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        ]
        if (!allowedTypes.includes(file.type) && !/\.(pdf|doc|docx)$/i.test(file.name)) {
            showToast('Please upload a PDF, DOC, or DOCX resume', 'error')
            return
        }
        if (file.size > 5 * 1024 * 1024) {
            showToast('Resume file size must be under 5MB', 'error')
            return
        }

        setUploadingResume(true)
        try {
            const formData = new FormData()
            formData.append('file', file)

            const res = await fetch('/api/upload/resume', {
                method: 'POST',

                body: formData,
            })
            const data = await res.json()
            if (!res.ok) throw new Error(data.error || 'Upload failed')

            setResumeUrl(data.url)
            setResumePublicId(data.publicId || '')
            setHasUnsavedChanges(true)
            showToast('Resume uploaded! Click Save All Changes to persist.', 'success')
        } catch (err: any) {
            showToast(err.message || 'Failed to upload resume', 'error')
        } finally {
            setUploadingResume(false)
        }
    }

    const addLanguage = () => {
        const finalLang = newLang === 'OTHER' ? newLangOther.trim() : newLang.trim()
        if (!finalLang) {
            showToast('Please select or enter a language', 'error')
            return
        }
        if (languages.some((l) => l.language.toLowerCase() === finalLang.toLowerCase())) {
            showToast(`${finalLang} is already added`, 'error')
            return
        }
        setLanguages([
            ...languages,
            {
                language: finalLang,
                spokenProficiency: newSpoken,
                readingProficiency: newReading || '',
                writingProficiency: newWriting || '',
            },
        ])
        setNewLang('')
        setNewLangOther('')
        setHasUnsavedChanges(true)
    }

    const addSkill = (val: string, list: string[], setter: (v: string[]) => void, clear: () => void) => {
        const trimmed = val.trim()
        if (!trimmed) return
        if (!list.some((s) => s.toLowerCase() === trimmed.toLowerCase())) {
            setter([...list, trimmed])
            setHasUnsavedChanges(true)
        }
        clear()
    }

    const toggleArrayValue = (val: string, list: string[], setter: (v: string[]) => void) => {
        if (list.includes(val)) setter(list.filter((i) => i !== val))
        else setter([...list, val])
        setHasUnsavedChanges(true)
    }

    if (loading) {
        return (
            <div className="container mx-auto px-4 py-12 flex items-center justify-center">
                <Loader2 className="w-8 h-8 animate-spin text-[#0B3048]" />
            </div>
        )
    }

    return (
        <div className="py-5 sm:py-8">
            <div className="container mx-auto px-4 max-w-7xl space-y-6">
                {/* Header */}
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div>
                            <h1 className="text-2xl sm:text-3xl font-heading font-bold text-[#061D29]">
                                Candidate Profile
                            </h1>
                            <p className="text-sm text-slate-600 mt-1">
                                Profile completion: <span className="font-bold text-[#0B3048]">{completion}%</span>
                                {lastSavedAt && !hasUnsavedChanges && (
                                    <span className="ml-2 text-emerald-700 text-xs font-medium">
                                        • Saved at {lastSavedAt}
                                    </span>
                                )}
                                {saving && (
                                    <span className="ml-2 text-[#0B3048] text-xs font-medium inline-flex items-center gap-1">
                                        <Loader2 className="w-3 h-3 animate-spin" /> Saving changes...
                                    </span>
                                )}
                            </p>
                        </div>
                        <Button
                            type="button"
                            onClick={handleSaveProfile}
                            disabled={saving || uploadingResume}
                            className="min-h-[44px] px-6 bg-[#0B3048] hover:bg-[#061D29] text-[#FAF9F6] font-semibold"
                        >
                            {saving ? 'Saving...' : 'Save All Changes'}
                        </Button>
                    </div>
                    <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                            className="h-full bg-[#0B3048] transition-all duration-300 rounded-full"
                            style={{ width: `${completion}%` }}
                        />
                    </div>
                </div>

                {saveError && (
                    <div
                        role="alert"
                        className="p-4 rounded-xl bg-rose-50 border border-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                        <p className="text-sm text-rose-800">{saveError}</p>
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={handleSaveProfile}
                            disabled={saving}
                            className="min-h-[40px] border-rose-300 text-rose-800 hover:bg-rose-100 shrink-0"
                        >
                            Retry Save
                        </Button>
                    </div>
                )}

                {/* Mobile Collapsible Section Navigator */}
                <div className="lg:hidden bg-white rounded-xl border border-slate-200 shadow-xs">
                    <button
                        type="button"
                        onClick={() => setMobileNavOpen(!mobileNavOpen)}
                        className="w-full px-4 py-3 flex items-center justify-between text-sm font-semibold text-[#061D29]"
                    >
                        <span>Profile Sections ({completion}% complete)</span>
                        {mobileNavOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </button>
                    {mobileNavOpen && (
                        <div className="border-t border-slate-100 p-2 grid grid-cols-1 gap-1">
                            {SECTION_META.map((sec) => {
                                const done = checklistMap.get(sec.checklistKey) ?? false
                                return (
                                    <button
                                        key={sec.id}
                                        type="button"
                                        onClick={() => scrollToSection(sec.id)}
                                        className="flex items-center justify-between px-3 py-2 rounded-lg text-xs text-left hover:bg-slate-50"
                                    >
                                        <span className="font-medium text-[#061D29]">
                                            {sec.label} {sec.required && <span className="text-rose-600">*</span>}
                                        </span>
                                        {done ? (
                                            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                                        ) : sec.required ? (
                                            <AlertTriangle className="w-4 h-4 text-amber-500" />
                                        ) : null}
                                    </button>
                                )
                            })}
                        </div>
                    )}
                </div>

                {/* Two-Column Single-Page Layout */}
                <div className="flex flex-col lg:flex-row gap-6 items-start">
                    {/* Left Column – Persistent Progression Sidebar */}
                    <aside className="hidden lg:block w-72 shrink-0 sticky top-20">
                        <Card className="border-slate-200 shadow-sm">
                            <CardHeader className="pb-3">
                                <CardTitle className="text-sm font-bold uppercase tracking-wide text-[#0B3048]">
                                    Profile Progression
                                </CardTitle>
                                <CardDescription className="text-xs">
                                    Click any section to jump directly
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="p-2 space-y-1">
                                {SECTION_META.map((sec, idx) => {
                                    const Icon = sec.icon
                                    const done = checklistMap.get(sec.checklistKey) ?? false
                                    const active = activeSection === sec.id
                                    return (
                                        <button
                                            key={sec.id}
                                            type="button"
                                            onClick={() => scrollToSection(sec.id)}
                                            className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-left text-sm transition-colors ${
                                                active
                                                    ? 'bg-[#0B3048] text-[#FAF9F6]'
                                                    : 'text-slate-700 hover:bg-slate-100'
                                            }`}
                                        >
                                            <span className="flex items-center gap-2.5 min-w-0">
                                                <Icon className="w-4 h-4 shrink-0" />
                                                <span className="truncate text-xs font-medium">
                                                    {idx + 1}. {sec.label}{' '}
                                                    {sec.required && (
                                                        <span className={active ? 'text-[#B9F12F]' : 'text-rose-600'}>*</span>
                                                    )}
                                                </span>
                                            </span>
                                            {done ? (
                                                <CheckCircle2 className={`w-4 h-4 shrink-0 ${active ? 'text-[#B9F12F]' : 'text-emerald-600'}`} />
                                            ) : sec.required ? (
                                                <AlertTriangle className={`w-4 h-4 shrink-0 ${active ? 'text-amber-300' : 'text-amber-500'}`} />
                                            ) : (
                                                <span className={`w-2 h-2 rounded-full shrink-0 ${active ? 'bg-white/50' : 'bg-slate-300'}`} />
                                            )}
                                        </button>
                                    )
                                })}
                            </CardContent>
                        </Card>
                    </aside>

                    {/* Right Column – All 8 Sections Vertically */}
                    <div className="flex-1 min-w-0 w-full space-y-6">
                        {/* 1. Personal Information */}
                        <Card id="section-personal" className="scroll-mt-24 border-slate-200">
                            <CardHeader>
                                <CardTitle className="text-lg text-[#061D29] flex items-center gap-2">
                                    <User className="w-5 h-5 text-[#0B3048]" />
                                    Personal Information <span className="text-rose-600">*</span>
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div>
                                        <Label htmlFor="firstName">First Name *</Label>
                                        <Input
                                            id="firstName"
                                            value={firstName}
                                            onChange={(e) => { setFirstName(e.target.value); setHasUnsavedChanges(true) }}
                                            className={`text-base min-h-[44px] mt-1 ${fieldErrors.firstName ? 'border-rose-400' : ''}`}
                                        />
                                        {fieldErrors.firstName && <p className="text-xs text-rose-600 mt-1">{fieldErrors.firstName}</p>}
                                    </div>
                                    <div>
                                        <Label htmlFor="lastName">Last Name *</Label>
                                        <Input
                                            id="lastName"
                                            value={lastName}
                                            onChange={(e) => { setLastName(e.target.value); setHasUnsavedChanges(true) }}
                                            className={`text-base min-h-[44px] mt-1 ${fieldErrors.lastName ? 'border-rose-400' : ''}`}
                                        />
                                        {fieldErrors.lastName && <p className="text-xs text-rose-600 mt-1">{fieldErrors.lastName}</p>}
                                    </div>
                                    <div>
                                        <Label htmlFor="email">Email Address</Label>
                                        <Input id="email" value={email} disabled className="text-base min-h-[44px] mt-1 bg-slate-50" />
                                    </div>
                                    <div>
                                        <Label htmlFor="phone">Phone Number</Label>
                                        <Input
                                            id="phone"
                                            type="tel"
                                            value={phone}
                                            onChange={(e) => { setPhone(e.target.value); setHasUnsavedChanges(true) }}
                                            placeholder="+91 9876543210"
                                            className="text-base min-h-[44px] mt-1"
                                        />
                                    </div>
                                </div>
                                <div>
                                    <Label htmlFor="photoUrl">Profile Photo URL (Optional)</Label>
                                    <Input
                                        id="photoUrl"
                                        type="url"
                                        value={profilePhotoUrl}
                                        onChange={(e) => { setProfilePhotoUrl(e.target.value); setHasUnsavedChanges(true) }}
                                        placeholder="https://..."
                                        className="text-base min-h-[44px] mt-1"
                                    />
                                </div>
                                <div>
                                    <Label htmlFor="bio">Professional Summary / Bio (Optional)</Label>
                                    <textarea
                                        id="bio"
                                        rows={3}
                                        value={bio}
                                        onChange={(e) => { setBio(e.target.value); setHasUnsavedChanges(true) }}
                                        placeholder="Brief summary of your background and career goals..."
                                        className="w-full rounded-lg border border-slate-200 p-3 text-base mt-1"
                                    />
                                </div>
                            </CardContent>
                        </Card>

                        {/* 2. Address Information */}
                        <Card id="section-address" className="scroll-mt-24 border-slate-200">
                            <CardHeader>
                                <CardTitle className="text-lg text-[#061D29] flex items-center gap-2">
                                    <MapPin className="w-5 h-5 text-[#0B3048]" />
                                    Address Information <span className="text-rose-600">*</span>
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                <CascadingLocationSelect
                                    country={country}
                                    state={state}
                                    city={city}
                                    onCountryChange={(v) => { setCountry(v); setHasUnsavedChanges(true) }}
                                    onStateChange={(v) => { setState(v); setHasUnsavedChanges(true) }}
                                    onCityChange={(v) => { setCity(v); setHasUnsavedChanges(true) }}
                                    errors={{
                                        country: fieldErrors.country,
                                        state: fieldErrors.state,
                                        city: fieldErrors.city,
                                    }}
                                />
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                    <div>
                                        <Label htmlFor="postalCode">PIN / Postal Code (Optional)</Label>
                                        <Input
                                            id="postalCode"
                                            value={postalCode}
                                            onChange={(e) => { setPostalCode(e.target.value); setHasUnsavedChanges(true) }}
                                            placeholder="e.g. 500081"
                                            className="text-base min-h-[44px] mt-1"
                                        />
                                    </div>
                                    <div>
                                        <Label htmlFor="addressLine1">Address Line 1 (Optional)</Label>
                                        <Input
                                            id="addressLine1"
                                            value={addressLine1}
                                            onChange={(e) => { setAddressLine1(e.target.value); setHasUnsavedChanges(true) }}
                                            className="text-base min-h-[44px] mt-1"
                                        />
                                    </div>
                                    <div>
                                        <Label htmlFor="addressLine2">Address Line 2 (Optional)</Label>
                                        <Input
                                            id="addressLine2"
                                            value={addressLine2}
                                            onChange={(e) => { setAddressLine2(e.target.value); setHasUnsavedChanges(true) }}
                                            className="text-base min-h-[44px] mt-1"
                                        />
                                    </div>
                                </div>
                            </CardContent>
                        </Card>

                        {/* 3. Languages Known (Search Language input removed) */}
                        <Card id="section-languages" className="scroll-mt-24 border-slate-200">
                            <CardHeader>
                                <CardTitle className="text-lg text-[#061D29] flex items-center gap-2">
                                    <Languages className="w-5 h-5 text-[#0B3048]" />
                                    Languages
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-5">
                                <div className="p-4 rounded-xl bg-[#FAF9F6] border border-slate-200 space-y-3">
                                    <div>
                                        <Label htmlFor="langSelect">Select Language</Label>
                                        <select
                                            id="langSelect"
                                            value={newLang}
                                            onChange={(e) => setNewLang(e.target.value)}
                                            className="w-full h-11 px-3 rounded-lg border border-slate-200 bg-white text-base mt-1"
                                        >
                                            <option value="">Choose a language...</option>
                                            {COMMON_LANGUAGES.map((lang) => (
                                                <option key={lang} value={lang}>{lang}</option>
                                            ))}
                                            <option value="OTHER">Other (Specify)</option>
                                        </select>
                                    </div>

                                    {newLang === 'OTHER' && (
                                        <div>
                                            <Label htmlFor="newLangOther">Custom Language Name</Label>
                                            <Input
                                                id="newLangOther"
                                                value={newLangOther}
                                                onChange={(e) => setNewLangOther(e.target.value)}
                                                placeholder="Enter language name"
                                                className="text-base min-h-[44px] mt-1 bg-white"
                                            />
                                        </div>
                                    )}

                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                        <div>
                                            <Label htmlFor="spokenProf">Spoken Proficiency *</Label>
                                            <select
                                                id="spokenProf"
                                                value={newSpoken}
                                                onChange={(e) => setNewSpoken(e.target.value as any)}
                                                className="w-full h-11 px-3 rounded-lg border border-slate-200 bg-white text-base mt-1"
                                            >
                                                {PROFICIENCY_OPTIONS.map((opt) => (
                                                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                                                ))}
                                            </select>
                                        </div>
                                        <div>
                                            <Label htmlFor="readingProf">Reading (Optional)</Label>
                                            <select
                                                id="readingProf"
                                                value={newReading}
                                                onChange={(e) => setNewReading(e.target.value as any)}
                                                className="w-full h-11 px-3 rounded-lg border border-slate-200 bg-white text-base mt-1"
                                            >
                                                <option value="">Not specified</option>
                                                {PROFICIENCY_OPTIONS.map((opt) => (
                                                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                                                ))}
                                            </select>
                                        </div>
                                        <div>
                                            <Label htmlFor="writingProf">Writing (Optional)</Label>
                                            <select
                                                id="writingProf"
                                                value={newWriting}
                                                onChange={(e) => setNewWriting(e.target.value as any)}
                                                className="w-full h-11 px-3 rounded-lg border border-slate-200 bg-white text-base mt-1"
                                            >
                                                <option value="">Not specified</option>
                                                {PROFICIENCY_OPTIONS.map((opt) => (
                                                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                                                ))}
                                            </select>
                                        </div>
                                    </div>

                                    <Button type="button" onClick={addLanguage} className="min-h-[44px] bg-[#0B3048] text-white">
                                        <Plus className="w-4 h-4 mr-1.5" /> Add Language
                                    </Button>
                                </div>

                                {languages.length === 0 ? (
                                    <p className="text-sm text-slate-500">No languages added yet.</p>
                                ) : (
                                    <div className="space-y-2.5">
                                        {languages.map((lang, idx) => (
                                            <div key={lang.language} className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-slate-200 bg-white">
                                                <div className="min-w-0">
                                                    <p className="font-semibold text-[#061D29]">{lang.language}</p>
                                                    <p className="text-xs sm:text-sm text-slate-600">
                                                        Spoken: {lang.spokenProficiency.replace('_', ' / ')}
                                                        {lang.readingProficiency ? ` • Reading: ${lang.readingProficiency.replace('_', ' / ')}` : ''}
                                                        {lang.writingProficiency ? ` • Writing: ${lang.writingProficiency.replace('_', ' / ')}` : ''}
                                                    </p>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => { setLanguages(languages.filter((_, i) => i !== idx)); setHasUnsavedChanges(true) }}
                                                    aria-label={`Remove ${lang.language}`}
                                                    className="p-2.5 rounded-lg text-rose-600 hover:bg-rose-50 shrink-0"
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </CardContent>
                        </Card>

                        {/* 4. Education (Required, Dropdowns for Qualification, Degree, Year) */}
                        <Card id="section-education" className="scroll-mt-24 border-slate-200">
                            <CardHeader className="flex flex-row items-center justify-between gap-2">
                                <div>
                                    <CardTitle className="text-lg text-[#061D29] flex items-center gap-2">
                                        <GraduationCap className="w-5 h-5 text-[#0B3048]" />
                                        Education <span className="text-rose-600">*</span>
                                    </CardTitle>
                                    <CardDescription className="text-xs mt-1">
                                        At least one education record is required.
                                    </CardDescription>
                                </div>
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() =>
                                        setEducations([
                                            ...educations,
                                            { qualification: '', degree: '', specialization: '', institution: '', graduationYear: '', isPursuing: false },
                                        ])
                                    }
                                    className="min-h-[44px] shrink-0"
                                >
                                    <Plus className="w-4 h-4 mr-1.5" /> Add Education
                                </Button>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                {fieldErrors.education && (
                                    <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 p-2.5 rounded-lg">
                                        {fieldErrors.education}
                                    </p>
                                )}
                                {educations.length === 0 ? (
                                    <p className="text-sm text-slate-500">No education records added yet. Click &ldquo;Add Education&rdquo; to begin.</p>
                                ) : (
                                    educations.map((edu, idx) => {
                                        const degreeOptions = getDegreeOptionsForQualification(edu.qualification)
                                        return (
                                            <div key={idx} className="p-4 rounded-xl border border-slate-200 space-y-3 bg-[#FAF9F6]">
                                                <div className="flex justify-between items-center">
                                                    <span className="text-sm font-semibold text-[#0B3048]">Education #{idx + 1}</span>
                                                    <button
                                                        type="button"
                                                        onClick={() => { setEducations(educations.filter((_, i) => i !== idx)); setHasUnsavedChanges(true) }}
                                                        className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg"
                                                        aria-label="Remove education"
                                                    >
                                                        <Trash2 className="w-4 h-4" />
                                                    </button>
                                                </div>
                                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                    <div>
                                                        <Label className="text-xs">Qualification *</Label>
                                                        <select
                                                            value={edu.qualification}
                                                            onChange={(e) => {
                                                                const copy = [...educations]
                                                                copy[idx].qualification = e.target.value
                                                                copy[idx].degree = ''
                                                                setEducations(copy)
                                                                setHasUnsavedChanges(true)
                                                            }}
                                                            className="w-full h-11 px-3 rounded-lg border border-slate-200 bg-white text-sm mt-1"
                                                        >
                                                            <option value="">Select qualification...</option>
                                                            {edu.qualification && !(QUALIFICATION_CATEGORIES as readonly string[]).includes(edu.qualification) && (
                                                                <option value={edu.qualification}>{edu.qualification}</option>
                                                            )}
                                                            {QUALIFICATION_CATEGORIES.map((q) => (
                                                                <option key={q} value={q}>{q}</option>
                                                            ))}
                                                        </select>
                                                    </div>
                                                    <div>
                                                        <Label className="text-xs">Degree / Course *</Label>
                                                        <select
                                                            value={edu.degree}
                                                            onChange={(e) => {
                                                                const copy = [...educations]
                                                                copy[idx].degree = e.target.value
                                                                setEducations(copy)
                                                                setHasUnsavedChanges(true)
                                                            }}
                                                            className="w-full h-11 px-3 rounded-lg border border-slate-200 bg-white text-sm mt-1"
                                                        >
                                                            <option value="">Select degree / course...</option>
                                                            {edu.degree && !degreeOptions.includes(edu.degree) && (
                                                                <option value={edu.degree}>{edu.degree}</option>
                                                            )}
                                                            {degreeOptions.map((d) => (
                                                                <option key={d} value={d}>{d}</option>
                                                            ))}
                                                        </select>
                                                    </div>
                                                    <div>
                                                        <Label className="text-xs">Specialization</Label>
                                                        <Input
                                                            placeholder="e.g. Computer Science"
                                                            value={edu.specialization}
                                                            onChange={(e) => {
                                                                const copy = [...educations]
                                                                copy[idx].specialization = e.target.value
                                                                setEducations(copy)
                                                                setHasUnsavedChanges(true)
                                                            }}
                                                            className="text-base min-h-[44px] bg-white mt-1"
                                                        />
                                                    </div>
                                                    <div>
                                                        <Label className="text-xs">Institution / University</Label>
                                                        <Input
                                                            placeholder="e.g. Osmania University"
                                                            value={edu.institution}
                                                            onChange={(e) => {
                                                                const copy = [...educations]
                                                                copy[idx].institution = e.target.value
                                                                setEducations(copy)
                                                                setHasUnsavedChanges(true)
                                                            }}
                                                            className="text-base min-h-[44px] bg-white mt-1"
                                                        />
                                                    </div>
                                                    <div>
                                                        <Label className="text-xs">{edu.isPursuing ? 'Expected Graduation Year *' : 'Graduation Year *'}</Label>
                                                        <select
                                                            value={edu.graduationYear}
                                                            onChange={(e) => {
                                                                const copy = [...educations]
                                                                copy[idx].graduationYear = e.target.value
                                                                setEducations(copy)
                                                                setHasUnsavedChanges(true)
                                                            }}
                                                            className="w-full h-11 px-3 rounded-lg border border-slate-200 bg-white text-sm mt-1"
                                                        >
                                                            <option value="">Select year...</option>
                                                            {graduationYears.map((yr) => (
                                                                <option key={yr} value={yr}>{yr}</option>
                                                            ))}
                                                        </select>
                                                    </div>
                                                    <label className="flex items-center gap-2 text-sm font-medium text-[#061D29] px-2 pt-5">
                                                        <input
                                                            type="checkbox"
                                                            checked={edu.isPursuing}
                                                            onChange={(e) => {
                                                                const copy = [...educations]
                                                                copy[idx].isPursuing = e.target.checked
                                                                setEducations(copy)
                                                                setHasUnsavedChanges(true)
                                                            }}
                                                            className="w-5 h-5"
                                                        />
                                                        Currently Pursuing
                                                    </label>
                                                </div>
                                            </div>
                                        )
                                    })
                                )}
                            </CardContent>
                        </Card>

                        {/* 5. Work Experience (Conditional for Fresher vs Experienced) */}
                        <Card id="section-experience" className="scroll-mt-24 border-slate-200">
                            <CardHeader>
                                <CardTitle className="text-lg text-[#061D29] flex items-center gap-2">
                                    <Briefcase className="w-5 h-5 text-[#0B3048]" />
                                    Work Experience <span className="text-rose-600">*</span>
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-5">
                                <div className="max-w-xs">
                                    <Label htmlFor="totalExp">Total Years of Experience (0 for Fresher) *</Label>
                                    <Input
                                        id="totalExp"
                                        type="number"
                                        min={0}
                                        max={50}
                                        step={0.5}
                                        value={experience}
                                        onChange={(e) => {
                                            const val = parseFloat(e.target.value)
                                            setExperience(Number.isFinite(val) && val >= 0 ? val : 0)
                                            setHasUnsavedChanges(true)
                                        }}
                                        className="text-base min-h-[44px] mt-1"
                                    />
                                </div>

                                {Number(experience) === 0 ? (
                                    <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-900 flex items-center gap-2.5">
                                        <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
                                        <span>
                                            <strong>Fresher Status:</strong> Employment history is not required when total experience is 0 years.
                                        </span>
                                    </div>
                                ) : (
                                    <>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                            <div>
                                                <Label htmlFor="currentCompany">Current / Last Company *</Label>
                                                <Input
                                                    id="currentCompany"
                                                    value={currentCompany}
                                                    onChange={(e) => { setCurrentCompany(e.target.value); setHasUnsavedChanges(true) }}
                                                    className={`text-base min-h-[44px] mt-1 ${fieldErrors.currentCompany ? 'border-rose-400' : ''}`}
                                                />
                                                {fieldErrors.currentCompany && <p className="text-xs text-rose-600 mt-1">{fieldErrors.currentCompany}</p>}
                                            </div>
                                            <div>
                                                <Label htmlFor="currentRole">Current / Last Role *</Label>
                                                <Input
                                                    id="currentRole"
                                                    value={currentRole}
                                                    onChange={(e) => { setCurrentRole(e.target.value); setHasUnsavedChanges(true) }}
                                                    className={`text-base min-h-[44px] mt-1 ${fieldErrors.currentRole ? 'border-rose-400' : ''}`}
                                                />
                                                {fieldErrors.currentRole && <p className="text-xs text-rose-600 mt-1">{fieldErrors.currentRole}</p>}
                                            </div>
                                            <div>
                                                <Label htmlFor="currentCtc">Current CTC *</Label>
                                                <Input
                                                    id="currentCtc"
                                                    value={currentCtc}
                                                    onChange={(e) => { setCurrentCtc(e.target.value); setHasUnsavedChanges(true) }}
                                                    placeholder="e.g. 6 LPA"
                                                    className={`text-base min-h-[44px] mt-1 ${fieldErrors.currentCtc ? 'border-rose-400' : ''}`}
                                                />
                                                {fieldErrors.currentCtc && <p className="text-xs text-rose-600 mt-1">{fieldErrors.currentCtc}</p>}
                                            </div>
                                            <div>
                                                <Label htmlFor="noticePeriod">Notice Period *</Label>
                                                <Input
                                                    id="noticePeriod"
                                                    value={noticePeriod}
                                                    onChange={(e) => { setNoticePeriod(e.target.value); setHasUnsavedChanges(true) }}
                                                    placeholder="e.g. Immediate, 30 days"
                                                    className={`text-base min-h-[44px] mt-1 ${fieldErrors.noticePeriod ? 'border-rose-400' : ''}`}
                                                />
                                                {fieldErrors.noticePeriod && <p className="text-xs text-rose-600 mt-1">{fieldErrors.noticePeriod}</p>}
                                            </div>
                                        </div>

                                        <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                                            <span className="font-semibold text-sm text-[#061D29]">
                                                Primary Work Experience Records *
                                            </span>
                                            <Button
                                                type="button"
                                                variant="outline"
                                                onClick={() =>
                                                    setExperiences([
                                                        ...experiences,
                                                        { company: '', jobTitle: '', startDate: '', endDate: '', isCurrent: false, description: '' },
                                                    ])
                                                }
                                                className="min-h-[44px]"
                                            >
                                                <Plus className="w-4 h-4 mr-1.5" /> Add Role
                                            </Button>
                                        </div>

                                        {fieldErrors.experiences && (
                                            <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 p-2.5 rounded-lg">
                                                {fieldErrors.experiences}
                                            </p>
                                        )}

                                        {experiences.map((ex, idx) => (
                                            <div key={idx} className="p-4 rounded-xl border border-slate-200 space-y-3 bg-[#FAF9F6]">
                                                <div className="flex justify-between items-center">
                                                    <span className="text-sm font-semibold text-[#0B3048]">
                                                        Role #{idx + 1} {idx === 0 && <Badge variant="outline" className="ml-2 text-[10px]">Primary</Badge>}
                                                    </span>
                                                    <button
                                                        type="button"
                                                        onClick={() => { setExperiences(experiences.filter((_, i) => i !== idx)); setHasUnsavedChanges(true) }}
                                                        className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg"
                                                    >
                                                        <Trash2 className="w-4 h-4" />
                                                    </button>
                                                </div>
                                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                    <Input
                                                        placeholder="Company Name *"
                                                        value={ex.company}
                                                        onChange={(e) => {
                                                            const copy = [...experiences]
                                                            copy[idx].company = e.target.value
                                                            setExperiences(copy)
                                                            setHasUnsavedChanges(true)
                                                        }}
                                                        className="text-base min-h-[44px] bg-white"
                                                    />
                                                    <Input
                                                        placeholder="Job Title *"
                                                        value={ex.jobTitle}
                                                        onChange={(e) => {
                                                            const copy = [...experiences]
                                                            copy[idx].jobTitle = e.target.value
                                                            setExperiences(copy)
                                                            setHasUnsavedChanges(true)
                                                        }}
                                                        className="text-base min-h-[44px] bg-white"
                                                    />
                                                    <div>
                                                        <Label className="text-xs">Start Date *</Label>
                                                        <Input
                                                            type="date"
                                                            value={ex.startDate}
                                                            onChange={(e) => {
                                                                const copy = [...experiences]
                                                                copy[idx].startDate = e.target.value
                                                                setExperiences(copy)
                                                                setHasUnsavedChanges(true)
                                                            }}
                                                            className="text-base min-h-[44px] bg-white mt-1"
                                                        />
                                                    </div>
                                                    <div>
                                                        <Label className="text-xs">End Date</Label>
                                                        <Input
                                                            type="date"
                                                            disabled={ex.isCurrent}
                                                            value={ex.endDate}
                                                            onChange={(e) => {
                                                                const copy = [...experiences]
                                                                copy[idx].endDate = e.target.value
                                                                setExperiences(copy)
                                                                setHasUnsavedChanges(true)
                                                            }}
                                                            className="text-base min-h-[44px] bg-white mt-1"
                                                        />
                                                    </div>
                                                </div>
                                                <label className="flex items-center gap-2 text-sm font-medium text-[#061D29]">
                                                    <input
                                                        type="checkbox"
                                                        checked={ex.isCurrent}
                                                        onChange={(e) => {
                                                            const copy = [...experiences]
                                                            copy[idx].isCurrent = e.target.checked
                                                            setExperiences(copy)
                                                            setHasUnsavedChanges(true)
                                                        }}
                                                        className="w-5 h-5"
                                                    />
                                                    I currently work here
                                                </label>
                                            </div>
                                        ))}
                                    </>
                                )}
                            </CardContent>
                        </Card>

                        {/* 6. Skills & Certifications */}
                        <Card id="section-skills" className="scroll-mt-24 border-slate-200">
                            <CardHeader>
                                <CardTitle className="text-lg text-[#061D29] flex items-center gap-2">
                                    <Award className="w-5 h-5 text-[#0B3048]" />
                                    Skills & Certifications
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-6">
                                <div className="space-y-2">
                                    <Label>Technical Skills</Label>
                                    <div className="flex gap-2">
                                        <Input
                                            value={skillInput}
                                            onChange={(e) => setSkillInput(e.target.value)}
                                            onKeyDown={(e) =>
                                                e.key === 'Enter' && (e.preventDefault(), addSkill(skillInput, skills, setSkills, () => setSkillInput('')))
                                            }
                                            placeholder="Add a technical skill..."
                                            className="text-base min-h-[44px]"
                                        />
                                        <Button
                                            type="button"
                                            onClick={() => addSkill(skillInput, skills, setSkills, () => setSkillInput(''))}
                                            className="min-h-[44px] bg-[#0B3048] text-white"
                                        >
                                            Add
                                        </Button>
                                    </div>
                                    <div className="flex flex-wrap gap-2 pt-2">
                                        {skills.map((s) => (
                                            <Badge key={s} variant="secondary" className="px-3 py-1.5 text-sm gap-2">
                                                {s}
                                                <button type="button" onClick={() => { setSkills(skills.filter((i) => i !== s)); setHasUnsavedChanges(true) }} aria-label={`Remove ${s}`}>
                                                    ×
                                                </button>
                                            </Badge>
                                        ))}
                                    </div>
                                    <div className="pt-2">
                                        <p className="text-xs text-slate-500 mb-1.5">Suggested skills:</p>
                                        <div className="flex flex-wrap gap-1.5">
                                            {SUGGESTED_SKILLS.filter((s) => !skills.includes(s)).map((s) => (
                                                <button
                                                    key={s}
                                                    type="button"
                                                    onClick={() => { setSkills([...skills, s]); setHasUnsavedChanges(true) }}
                                                    className="text-xs px-2.5 py-1 rounded-full border border-slate-200 hover:bg-slate-100"
                                                >
                                                    + {s}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                </div>

                                <div className="space-y-2 pt-4 border-t border-slate-100">
                                    <Label>Soft Skills</Label>
                                    <div className="flex gap-2">
                                        <Input
                                            value={softSkillInput}
                                            onChange={(e) => setSoftSkillInput(e.target.value)}
                                            onKeyDown={(e) =>
                                                e.key === 'Enter' && (e.preventDefault(), addSkill(softSkillInput, softSkills, setSoftSkills, () => setSoftSkillInput('')))
                                            }
                                            placeholder="e.g. Leadership, Teamwork"
                                            className="text-base min-h-[44px]"
                                        />
                                        <Button
                                            type="button"
                                            onClick={() => addSkill(softSkillInput, softSkills, setSoftSkills, () => setSoftSkillInput(''))}
                                            className="min-h-[44px] bg-[#0B3048] text-white"
                                        >
                                            Add
                                        </Button>
                                    </div>
                                    <div className="flex flex-wrap gap-2 pt-2">
                                        {softSkills.map((s) => (
                                            <Badge key={s} variant="outline" className="px-3 py-1.5 text-sm gap-2">
                                                {s}
                                                <button type="button" onClick={() => { setSoftSkills(softSkills.filter((i) => i !== s)); setHasUnsavedChanges(true) }}>
                                                    ×
                                                </button>
                                            </Badge>
                                        ))}
                                    </div>
                                </div>

                                <div className="space-y-3 pt-4 border-t border-slate-100">
                                    <div className="flex items-center justify-between">
                                        <Label>Certifications (Optional)</Label>
                                        <Button
                                            type="button"
                                            variant="outline"
                                            onClick={() => setCertifications([...certifications, { name: '', issuer: '', issueDate: '', credentialUrl: '' }])}
                                            className="min-h-[44px]"
                                        >
                                            <Plus className="w-4 h-4 mr-1.5" /> Add Certification
                                        </Button>
                                    </div>
                                    {certifications.map((cert, idx) => (
                                        <div key={idx} className="p-3 rounded-xl border border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#FAF9F6]">
                                            <Input
                                                placeholder="Certification Name"
                                                value={cert.name}
                                                onChange={(e) => {
                                                    const copy = [...certifications]
                                                    copy[idx].name = e.target.value
                                                    setCertifications(copy)
                                                    setHasUnsavedChanges(true)
                                                }}
                                                className="text-base min-h-[44px] bg-white"
                                            />
                                            <Input
                                                placeholder="Issuing Organization"
                                                value={cert.issuer}
                                                onChange={(e) => {
                                                    const copy = [...certifications]
                                                    copy[idx].issuer = e.target.value
                                                    setCertifications(copy)
                                                    setHasUnsavedChanges(true)
                                                }}
                                                className="text-base min-h-[44px] bg-white"
                                            />
                                            <Input
                                                placeholder="Credential URL (Optional)"
                                                value={cert.credentialUrl}
                                                onChange={(e) => {
                                                    const copy = [...certifications]
                                                    copy[idx].credentialUrl = e.target.value
                                                    setCertifications(copy)
                                                    setHasUnsavedChanges(true)
                                                }}
                                                className="text-base min-h-[44px] bg-white"
                                            />
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                onClick={() => { setCertifications(certifications.filter((_, i) => i !== idx)); setHasUnsavedChanges(true) }}
                                                className="text-rose-600 justify-start min-h-[44px]"
                                            >
                                                <Trash2 className="w-4 h-4 mr-1.5" /> Remove
                                            </Button>
                                        </div>
                                    ))}
                                </div>
                            </CardContent>
                        </Card>

                        {/* 7. Job Preferences */}
                        <Card id="section-preferences" className="scroll-mt-24 border-slate-200">
                            <CardHeader>
                                <CardTitle className="text-lg text-[#061D29] flex items-center gap-2">
                                    <Sliders className="w-5 h-5 text-[#0B3048]" />
                                    Job Preferences
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div>
                                        <Label>Preferred Job Titles (comma-separated)</Label>
                                        <Input value={preferredJobTitles} onChange={(e) => { setPreferredJobTitles(e.target.value); setHasUnsavedChanges(true) }} placeholder="e.g. Frontend Developer, UI Engineer" className="text-base min-h-[44px] mt-1" />
                                    </div>
                                    <div>
                                        <Label>Preferred Industries (comma-separated)</Label>
                                        <Input value={preferredIndustries} onChange={(e) => { setPreferredIndustries(e.target.value); setHasUnsavedChanges(true) }} placeholder="e.g. SaaS, FinTech" className="text-base min-h-[44px] mt-1" />
                                    </div>
                                    <div>
                                        <Label>Preferred Locations (comma-separated)</Label>
                                        <Input value={preferredLocations} onChange={(e) => { setPreferredLocations(e.target.value); setHasUnsavedChanges(true) }} placeholder="e.g. Hyderabad, Bengaluru, Remote" className="text-base min-h-[44px] mt-1" />
                                    </div>
                                    <div>
                                        <Label>Expected Salary / CTC</Label>
                                        <Input value={expectedCtc} onChange={(e) => { setExpectedCtc(e.target.value); setHasUnsavedChanges(true) }} placeholder="e.g. 8-10 LPA" className="text-base min-h-[44px] mt-1" />
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <Label>Preferred Work Modes</Label>
                                    <div className="flex flex-wrap gap-2">
                                        {['ON_SITE', 'HYBRID', 'REMOTE'].map((mode) => (
                                            <button
                                                key={mode}
                                                type="button"
                                                onClick={() => toggleArrayValue(mode, preferredWorkModes, setPreferredWorkModes)}
                                                className={`px-4 py-2 rounded-lg text-sm font-medium border min-h-[44px] ${
                                                    preferredWorkModes.includes(mode)
                                                        ? 'bg-[#0B3048] text-white border-[#0B3048]'
                                                        : 'bg-white text-slate-700 border-slate-200'
                                                }`}
                                            >
                                                {mode.replace('_', '-')}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <Label>Preferred Employment Types</Label>
                                    <div className="flex flex-wrap gap-2">
                                        {['FULL_TIME', 'PART_TIME', 'CONTRACT', 'INTERNSHIP'].map((jt) => (
                                            <button
                                                key={jt}
                                                type="button"
                                                onClick={() => toggleArrayValue(jt, preferredJobTypes, setPreferredJobTypes)}
                                                className={`px-4 py-2 rounded-lg text-sm font-medium border min-h-[44px] ${
                                                    preferredJobTypes.includes(jt)
                                                        ? 'bg-[#0B3048] text-white border-[#0B3048]'
                                                        : 'bg-white text-slate-700 border-slate-200'
                                                }`}
                                            >
                                                {jt.replace('_', ' ')}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                <label className="flex items-center gap-2 text-sm font-medium text-[#061D29] pt-1">
                                    <input type="checkbox" checked={willingToRelocate} onChange={(e) => { setWillingToRelocate(e.target.checked); setHasUnsavedChanges(true) }} className="w-5 h-5" />
                                    Willing to relocate
                                </label>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                                    <div>
                                        <Label>LinkedIn Profile URL</Label>
                                        <Input type="url" value={linkedinUrl} onChange={(e) => { setLinkedinUrl(e.target.value); setHasUnsavedChanges(true) }} placeholder="https://linkedin.com/in/..." className="text-base min-h-[44px] mt-1" />
                                    </div>
                                    <div>
                                        <Label>Portfolio / GitHub URL</Label>
                                        <Input type="url" value={portfolioUrl} onChange={(e) => { setPortfolioUrl(e.target.value); setHasUnsavedChanges(true) }} placeholder="https://..." className="text-base min-h-[44px] mt-1" />
                                    </div>
                                </div>
                            </CardContent>
                        </Card>

                        {/* 8. Resume & Documents */}
                        <Card id="section-resume" className="scroll-mt-24 border-slate-200">
                            <CardHeader>
                                <CardTitle className="text-lg text-[#061D29] flex items-center gap-2">
                                    <FileText className="w-5 h-5 text-[#0B3048]" />
                                    Resume & Documents <span className="text-rose-600">*</span>
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                {resumeUrl && (
                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-emerald-50 border border-emerald-200">
                                        <div className="flex items-center gap-2 text-emerald-900 font-medium text-sm">
                                            <CheckCircle2 className="w-5 h-5 shrink-0" />
                                            Resume uploaded and ready for applications
                                        </div>
                                        <a
                                            href={getPreviewResumeUrl(resumeUrl) || resumeUrl}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0B3048] hover:underline"
                                        >
                                            Preview Resume <ExternalLink className="w-4 h-4" />
                                        </a>
                                    </div>
                                )}

                                <label className="flex flex-col items-center justify-center p-6 border-2 border-dashed border-slate-300 rounded-xl bg-[#FAF9F6] cursor-pointer hover:border-[#0B3048] transition-colors">
                                    <Upload className="w-8 h-8 text-[#0B3048] mb-2" />
                                    <span className="text-sm font-semibold text-[#061D29]">
                                        {uploadingResume
                                            ? 'Uploading resume...'
                                            : resumeUrl
                                            ? 'Tap to replace resume (PDF, DOC, DOCX)'
                                            : 'Tap to upload resume (PDF, DOC, DOCX)'}
                                    </span>
                                    <span className="text-xs text-slate-500 mt-1">Maximum file size: 5MB</span>
                                    <input
                                        type="file"
                                        accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                                        onChange={handleResumeUpload}
                                        disabled={uploadingResume}
                                        className="hidden"
                                    />
                                </label>
                            </CardContent>
                        </Card>

                        {/* Bottom Save Bar */}
                        <div className="flex justify-end">
                            <Button
                                type="button"
                                onClick={handleSaveProfile}
                                disabled={saving || uploadingResume}
                                className="w-full sm:w-auto min-h-[48px] px-8 bg-[#0B3048] hover:bg-[#061D29] text-[#FAF9F6] font-semibold"
                            >
                                {saving ? 'Saving Profile...' : 'Save All Changes'}
                            </Button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    )
}
