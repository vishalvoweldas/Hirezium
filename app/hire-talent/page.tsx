'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Navbar } from '@/components/Navbar'
import { Footer } from '@/components/Footer'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import {
    Sparkles,
    Building2,
    Briefcase,
    Megaphone,
    Plus,
    Trash2,
    CheckCircle2,
    Shield,
    Clock,
    FileText,
    ArrowRight,
    ArrowUpRight,
    Loader2,
    AlertCircle,
    Check,
    HelpCircle
} from 'lucide-react'

interface JobRoleForm {
    jobTitle: string
    vacancies: number
    industry: string
    location: string
    employmentType: string
    workMode: string
    minExperience: string
    maxExperience: string
    qualification: string
    skills: string
    salaryRange: string
    eligibility: string
    description: string
    deadline: string
}

const emptyJobRole: JobRoleForm = {
    jobTitle: '',
    vacancies: 1,
    industry: '',
    location: '',
    employmentType: 'Full-time',
    workMode: 'On-site',
    minExperience: '',
    maxExperience: '',
    qualification: '',
    skills: '',
    salaryRange: '',
    eligibility: '',
    description: '',
    deadline: '',
}

export default function HireTalentPage() {
    const [submitting, setSubmitting] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [successData, setSuccessData] = useState<{ referenceId: string; message: string } | null>(null)

    // Section 1: Company & contact details
    const [companyInfo, setCompanyInfo] = useState({
        contactPerson: '',
        companyName: '',
        designation: '',
        email: '',
        phone: '',
        whatsapp: '',
        companyWebsite: '',
        location: '',
        organizationType: 'Direct employer',
    })

    // Section 2: Job opening requirements
    const [jobRoles, setJobRoles] = useState<JobRoleForm[]>([{ ...emptyJobRole }])

    // Section 3: Advertising & promotional channels
    const [advertisingInfo, setAdvertisingInfo] = useState({
        preferredChannels: ['Hirezium Job Portal', 'Instagram Reels'],
        campaignStartDate: '',
        campaignDuration: '15 days',
        budget: '',
        hiringUrgency: 'Immediate (1–2 weeks)',
        isConfidential: false,
        privacyConsent: false,
    })

    const totalVacancies = jobRoles.reduce((sum, r) => sum + (Number(r.vacancies) || 1), 0)

    const handleAddJobRole = () => {
        setJobRoles([...jobRoles, { ...emptyJobRole }])
    }

    const handleRemoveJobRole = (index: number) => {
        if (jobRoles.length === 1) return
        setJobRoles(jobRoles.filter((_, i) => i !== index))
    }

    const handleRoleChange = (index: number, field: keyof JobRoleForm, value: any) => {
        const updated = [...jobRoles]
        updated[index] = { ...updated[index], [field]: value }
        setJobRoles(updated)
    }

    const toggleChannel = (channel: string) => {
        const current = advertisingInfo.preferredChannels
        if (current.includes(channel)) {
            setAdvertisingInfo({
                ...advertisingInfo,
                preferredChannels: current.filter((c) => c !== channel),
            })
        } else {
            setAdvertisingInfo({
                ...advertisingInfo,
                preferredChannels: [...current, channel],
            })
        }
    }

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setError(null)

        if (!companyInfo.contactPerson || !companyInfo.companyName || !companyInfo.email || !companyInfo.phone) {
            setError('Please fill out all required company contact details (Contact Person, Company Name, Email, Phone).')
            window.scrollTo({ top: 300, behavior: 'smooth' })
            return
        }

        const missingRole = jobRoles.some((r) => !r.jobTitle.trim())
        if (missingRole) {
            setError('Please provide at least a Job Title for all role requirements.')
            return
        }

        if (!advertisingInfo.privacyConsent) {
            setError('You must authorize the consent and data authorization checkbox to request an advertising quotation.')
            return
        }

        setSubmitting(true)

        try {
            const res = await fetch('/api/hire-talent', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    ...companyInfo,
                    ...advertisingInfo,
                    jobRoles,
                }),
            })

            const data = await res.json()

            if (!res.ok) {
                throw new Error(data.error || 'Failed to submit advertising requirement.')
            }

            setSuccessData({
                referenceId: data.enquiryId || 'HZ-' + Math.floor(100000 + Math.random() * 900000),
                message: data.message || 'Your hiring requirements have been received.',
            })
            window.scrollTo({ top: 200, behavior: 'smooth' })
        } catch (err: any) {
            setError(err.message || 'An error occurred during submission. Please try again.')
        } finally {
            setSubmitting(false)
        }
    }

    return (
        <div className="min-h-screen bg-[#FAF9F6] flex flex-col font-sans">
            <Navbar />

            {/* Hero Section */}
            <section
                className="relative bg-[#061D29] text-white pt-10 pb-16 border-b border-white/10 overflow-hidden"
            >
                {/* Complete Hero Background Image */}
                <div
                    aria-hidden="true"
                    className="absolute inset-0 pointer-events-none hidden lg:block"
                    style={{
                        backgroundImage: "url('/assets/hiretalent/hiretalent-hero.png')",
                        backgroundSize: "cover",
                        backgroundPosition: "center center",
                        backgroundRepeat: "no-repeat",
                    }}
                />

                {/* Hero Content */}
                <div className="container mx-auto px-4 sm:px-6 relative z-10 max-w-7xl">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">

                        {/* Left Column: Heading & Description */}
                        <div className="lg:col-span-8 space-y-3 text-left">

                            <span className="inline-block text-[11px] font-bold tracking-wider text-[#B9F12F] uppercase">
                                RECRUITMENT ADVERTISING REQUEST
                            </span>

                            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-heading font-extrabold tracking-tight text-white leading-tight">
                                Advertise your job openings. <br />

                                <span className="text-[#B9F12F]">
                                    Reach the right audience.
                                </span>
                            </h1>

                            <p className="text-xs sm:text-sm text-[#A9BEC7] leading-relaxed max-w-xl">
                                Share your hiring requirements. Our team will
                                review your needs and connect with you to
                                discuss suitable job advertising and social
                                media promotion options.
                            </p>

                        </div>

                        {/* Reserved Background Artwork Space */}
                        <div className="hidden lg:block lg:col-span-4 min-h-[208px]" />

                    </div>
                </div>
            </section>

            {/* Breadcrumb Bar */}
            <div className="bg-[#FAF9F6] border-b border-[#E6E2D6] py-3">
                <div className="container mx-auto px-4 sm:px-6 max-w-7xl text-xs text-[#536775]">
                    <Link href="/" className="hover:text-[#0B2536]">Home</Link>
                    <span className="mx-2 text-[#A9BEC7]">/</span>
                    <Link href="/services" className="hover:text-[#0B2536]">Services</Link>
                    <span className="mx-2 text-[#A9BEC7]">/</span>
                    <span className="text-[#0B2536] font-semibold">Hire Talent</span>
                </div>
            </div>

            {/* Main Form Content */}
            <div className="container mx-auto px-4 sm:px-6 py-10 max-w-7xl">
                {/* Error Banner */}
                {error && (
                    <div className="mb-8 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium flex items-start gap-3">
                        <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                        <div>
                            <strong className="block font-bold">Please check the form:</strong>
                            <p className="mt-0.5 leading-relaxed">{error}</p>
                        </div>
                    </div>
                )}

                {/* Success Banner */}
                {successData ? (
                    <Card className="bg-white border-[#B9F12F] shadow-lg rounded-3xl p-8 md:p-12 text-center max-w-2xl mx-auto space-y-4">
                        <div className="w-16 h-16 rounded-full bg-[#B9F12F]/20 text-[#0B3048] flex items-center justify-center mx-auto">
                            <CheckCircle2 className="w-8 h-8 text-[#0B3048]" />
                        </div>
                        <h2 className="text-2xl font-heading font-extrabold text-[#0B2536]">Hiring Requirements Received!</h2>
                        <p className="text-xs text-[#536775] leading-relaxed max-w-md mx-auto">
                            Thank you for submitting your role specifications. Our advertising specialist will review your requirements and reach out within 24 business hours with campaign options and pricing.
                        </p>
                        <div className="inline-block px-4 py-2 rounded-xl bg-[#FAF9F6] border border-[#E6E2D6] text-xs font-mono font-bold text-[#0B3048]">
                            Reference ID: {successData.referenceId}
                        </div>
                        <div className="pt-4 flex justify-center gap-3">
                            <Link href="/">
                                <Button className="bg-[#0B3048] text-white text-xs rounded-xl font-bold">
                                    Return to Home
                                </Button>
                            </Link>
                            <Button
                                variant="outline"
                                onClick={() => {
                                    setSuccessData(null)
                                    setJobRoles([{ ...emptyJobRole }])
                                }}
                                className="border-[#E6E2D6] text-[#0B3048] text-xs rounded-xl"
                            >
                                Submit Another Requirement
                            </Button>
                        </div>
                    </Card>
                ) : (
                    <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                        {/* Main Form Column (~74%) */}
                        <div className="lg:col-span-8 space-y-8">
                            {/* SECTION 01: Company & Contact Details */}
                            <Card className="bg-white border-[#E6E2D6] rounded-2xl shadow-xs overflow-hidden">
                                <CardHeader className="p-6 pb-4 border-b border-[#E6E2D6] bg-[#FAF9F6]">
                                    <div className="flex items-center gap-3">
                                        <span className="w-7 h-7 rounded-lg bg-[#0B3048] text-[#B9F12F] text-xs font-mono font-bold flex items-center justify-center shrink-0">
                                            01
                                        </span>
                                        <div>
                                            <CardTitle className="text-base font-heading font-bold text-[#0B2536]">
                                                Company &amp; contact details
                                            </CardTitle>
                                            <CardDescription className="text-xs text-[#536775]">
                                                Tell us who you are and where we can reach you to share campaign pricing.
                                            </CardDescription>
                                        </div>
                                    </div>
                                </CardHeader>
                                <CardContent className="p-6 space-y-4">
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div className="space-y-1.5">
                                            <Label className="text-xs font-semibold text-[#0B2536]">Contact person name *</Label>
                                            <Input
                                                placeholder="e.g. Rahul Sharma"
                                                value={companyInfo.contactPerson}
                                                onChange={(e) => setCompanyInfo({ ...companyInfo, contactPerson: e.target.value })}
                                                className="text-xs border-[#E6E2D6] h-10 rounded-xl"
                                                required
                                            />
                                        </div>

                                        <div className="space-y-1.5">
                                            <Label className="text-xs font-semibold text-[#0B2536]">Company / organization name *</Label>
                                            <Input
                                                placeholder="e.g. Acme Innovations Pvt Ltd"
                                                value={companyInfo.companyName}
                                                onChange={(e) => setCompanyInfo({ ...companyInfo, companyName: e.target.value })}
                                                className="text-xs border-[#E6E2D6] h-10 rounded-xl"
                                                required
                                            />
                                        </div>

                                        <div className="space-y-1.5">
                                            <Label className="text-xs font-semibold text-[#0B2536]">Designation *</Label>
                                            <Input
                                                placeholder="e.g. Head of HR"
                                                value={companyInfo.designation}
                                                onChange={(e) => setCompanyInfo({ ...companyInfo, designation: e.target.value })}
                                                className="text-xs border-[#E6E2D6] h-10 rounded-xl"
                                                required
                                            />
                                        </div>

                                        <div className="space-y-1.5">
                                            <Label className="text-xs font-semibold text-[#0B2536]">Email address *</Label>
                                            <Input
                                                type="email"
                                                placeholder="name@company.com"
                                                value={companyInfo.email}
                                                onChange={(e) => setCompanyInfo({ ...companyInfo, email: e.target.value })}
                                                className="text-xs border-[#E6E2D6] h-10 rounded-xl"
                                                required
                                            />
                                        </div>

                                        <div className="space-y-1.5">
                                            <Label className="text-xs font-semibold text-[#0B2536]">Mobile number *</Label>
                                            <Input
                                                placeholder="+91 98765 43210"
                                                value={companyInfo.phone}
                                                onChange={(e) => setCompanyInfo({ ...companyInfo, phone: e.target.value })}
                                                className="text-xs border-[#E6E2D6] h-10 rounded-xl"
                                                required
                                            />
                                        </div>

                                        <div className="space-y-1.5">
                                            <Label className="text-xs font-semibold text-[#0B2536]">WhatsApp number (optional)</Label>
                                            <Input
                                                placeholder="+91 98765 43210"
                                                value={companyInfo.whatsapp}
                                                onChange={(e) => setCompanyInfo({ ...companyInfo, whatsapp: e.target.value })}
                                                className="text-xs border-[#E6E2D6] h-10 rounded-xl"
                                            />
                                        </div>

                                        <div className="space-y-1.5">
                                            <Label className="text-xs font-semibold text-[#0B2536]">Company website (optional)</Label>
                                            <Input
                                                placeholder="https://company.com"
                                                value={companyInfo.companyWebsite}
                                                onChange={(e) => setCompanyInfo({ ...companyInfo, companyWebsite: e.target.value })}
                                                className="text-xs border-[#E6E2D6] h-10 rounded-xl"
                                            />
                                        </div>

                                        <div className="space-y-1.5">
                                            <Label className="text-xs font-semibold text-[#0B2536]">Company location *</Label>
                                            <Input
                                                placeholder="e.g. Hyderabad / Mumbai"
                                                value={companyInfo.location}
                                                onChange={(e) => setCompanyInfo({ ...companyInfo, location: e.target.value })}
                                                className="text-xs border-[#E6E2D6] h-10 rounded-xl"
                                                required
                                            />
                                        </div>
                                    </div>

                                    <div className="space-y-1.5 pt-1">
                                        <Label className="text-xs font-semibold text-[#0B2536]">Organization type *</Label>
                                        <select
                                            value={companyInfo.organizationType}
                                            onChange={(e) => setCompanyInfo({ ...companyInfo, organizationType: e.target.value })}
                                            className="w-full h-10 rounded-xl border border-[#E6E2D6] bg-white px-3 text-xs text-[#0B2536] outline-none font-medium cursor-pointer"
                                        >
                                            <option value="Direct employer">Direct employer</option>
                                            <option value="Recruitment agency">Recruitment agency / Staffing consultancy</option>
                                            <option value="Startup / Growing team">Startup / Growing team</option>
                                            <option value="Enterprise / Corporate">Large Enterprise</option>
                                        </select>
                                    </div>
                                </CardContent>
                            </Card>

                            {/* SECTION 02: Job Opening Requirements */}
                            <Card className="bg-white border-[#E6E2D6] rounded-2xl shadow-xs overflow-hidden">
                                <CardHeader className="p-6 pb-4 border-b border-[#E6E2D6] bg-[#FAF9F6]">
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-3">
                                            <span className="w-7 h-7 rounded-lg bg-[#0B3048] text-[#B9F12F] text-xs font-mono font-bold flex items-center justify-center shrink-0">
                                                02
                                            </span>
                                            <div>
                                                <CardTitle className="text-base font-heading font-bold text-[#0B2536]">
                                                    Job opening requirements
                                                </CardTitle>
                                                <CardDescription className="text-xs text-[#536775]">
                                                    Provide role specifications. Add multiple positions in a single submission.
                                                </CardDescription>
                                            </div>
                                        </div>

                                        <Badge variant="outline" className="bg-[#B9F12F]/20 text-[#0B3048] border-[#B9F12F]/40 font-mono text-[11px] font-bold">
                                            Total vacancies: {totalVacancies}
                                        </Badge>
                                    </div>
                                </CardHeader>
                                <CardContent className="p-6 space-y-6">
                                    {jobRoles.map((role, idx) => (
                                        <div key={idx} className="p-5 rounded-2xl border border-[#E6E2D6] bg-[#FAF9F6] space-y-4">
                                            <div className="flex items-center justify-between pb-3 border-b border-[#E6E2D6]">
                                                <span className="font-heading font-bold text-xs text-[#0B2536]">
                                                    Job role #{idx + 1}
                                                </span>
                                                {jobRoles.length > 1 && (
                                                    <button
                                                        type="button"
                                                        onClick={() => handleRemoveJobRole(idx)}
                                                        className="text-xs text-rose-600 hover:text-rose-800 font-semibold flex items-center gap-1"
                                                    >
                                                        <Trash2 className="w-3.5 h-3.5" />
                                                        Remove role
                                                    </button>
                                                )}
                                            </div>

                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                                <div className="space-y-1.5 sm:col-span-2">
                                                    <Label className="text-xs font-semibold text-[#0B2536]">Job title *</Label>
                                                    <Input
                                                        placeholder="e.g. Senior Frontend Engineer"
                                                        value={role.jobTitle}
                                                        onChange={(e) => handleRoleChange(idx, 'jobTitle', e.target.value)}
                                                        className="text-xs border-[#E6E2D6] h-10 rounded-xl bg-white"
                                                        required
                                                    />
                                                </div>

                                                <div className="space-y-1.5">
                                                    <Label className="text-xs font-semibold text-[#0B2536]">Number of vacancies *</Label>
                                                    <Input
                                                        type="number"
                                                        min="1"
                                                        value={role.vacancies}
                                                        onChange={(e) => handleRoleChange(idx, 'vacancies', parseInt(e.target.value) || 1)}
                                                        className="text-xs border-[#E6E2D6] h-10 rounded-xl bg-white"
                                                        required
                                                    />
                                                </div>

                                                <div className="space-y-1.5">
                                                    <Label className="text-xs font-semibold text-[#0B2536]">Industry / domain</Label>
                                                    <Input
                                                        placeholder="e.g. IT, Fintech, Healthcare"
                                                        value={role.industry}
                                                        onChange={(e) => handleRoleChange(idx, 'industry', e.target.value)}
                                                        className="text-xs border-[#E6E2D6] h-10 rounded-xl bg-white"
                                                    />
                                                </div>

                                                <div className="space-y-1.5">
                                                    <Label className="text-xs font-semibold text-[#0B2536]">Job location</Label>
                                                    <Input
                                                        placeholder="e.g. Bangalore, Hyderabad"
                                                        value={role.location}
                                                        onChange={(e) => handleRoleChange(idx, 'location', e.target.value)}
                                                        className="text-xs border-[#E6E2D6] h-10 rounded-xl bg-white"
                                                    />
                                                </div>

                                                <div className="space-y-1.5">
                                                    <Label className="text-xs font-semibold text-[#0B2536]">Employment type</Label>
                                                    <select
                                                        value={role.employmentType}
                                                        onChange={(e) => handleRoleChange(idx, 'employmentType', e.target.value)}
                                                        className="w-full h-10 rounded-xl border border-[#E6E2D6] bg-white px-3 text-xs text-[#0B2536] outline-none font-medium cursor-pointer"
                                                    >
                                                        <option value="Full-time">Full-time</option>
                                                        <option value="Part-time">Part-time</option>
                                                        <option value="Contract">Contract</option>
                                                        <option value="Internship">Internship</option>
                                                    </select>
                                                </div>

                                                <div className="space-y-1.5">
                                                    <Label className="text-xs font-semibold text-[#0B2536]">Work mode</Label>
                                                    <select
                                                        value={role.workMode}
                                                        onChange={(e) => handleRoleChange(idx, 'workMode', e.target.value)}
                                                        className="w-full h-10 rounded-xl border border-[#E6E2D6] bg-white px-3 text-xs text-[#0B2536] outline-none font-medium cursor-pointer"
                                                    >
                                                        <option value="On-site">On-site</option>
                                                        <option value="Remote">Remote</option>
                                                        <option value="Hybrid">Hybrid</option>
                                                    </select>
                                                </div>

                                                <div className="space-y-1.5">
                                                    <Label className="text-xs font-semibold text-[#0B2536]">Salary / CTC range</Label>
                                                    <Input
                                                        placeholder="e.g. 5–8 LPA or Negotiable"
                                                        value={role.salaryRange}
                                                        onChange={(e) => handleRoleChange(idx, 'salaryRange', e.target.value)}
                                                        className="text-xs border-[#E6E2D6] h-10 rounded-xl bg-white"
                                                    />
                                                </div>

                                                <div className="space-y-1.5">
                                                    <Label className="text-xs font-semibold text-[#0B2536]">Min. experience (years)</Label>
                                                    <Input
                                                        placeholder="e.g. 2"
                                                        value={role.minExperience}
                                                        onChange={(e) => handleRoleChange(idx, 'minExperience', e.target.value)}
                                                        className="text-xs border-[#E6E2D6] h-10 rounded-xl bg-white"
                                                    />
                                                </div>

                                                <div className="space-y-1.5">
                                                    <Label className="text-xs font-semibold text-[#0B2536]">Max. experience (years)</Label>
                                                    <Input
                                                        placeholder="e.g. 5"
                                                        value={role.maxExperience}
                                                        onChange={(e) => handleRoleChange(idx, 'maxExperience', e.target.value)}
                                                        className="text-xs border-[#E6E2D6] h-10 rounded-xl bg-white"
                                                    />
                                                </div>

                                                <div className="space-y-1.5 sm:col-span-2">
                                                    <Label className="text-xs font-semibold text-[#0B2536]">Required skills (comma-separated)</Label>
                                                    <Input
                                                        placeholder="e.g. React, Next.js, TypeScript, Tailwind"
                                                        value={role.skills}
                                                        onChange={(e) => handleRoleChange(idx, 'skills', e.target.value)}
                                                        className="text-xs border-[#E6E2D6] h-10 rounded-xl bg-white"
                                                    />
                                                </div>

                                                <div className="space-y-1.5 sm:col-span-2">
                                                    <Label className="text-xs font-semibold text-[#0B2536]">Job description &amp; responsibilities</Label>
                                                    <Textarea
                                                        rows={4}
                                                        placeholder="Describe the role, key responsibilities, deliverables, and team context..."
                                                        value={role.description}
                                                        onChange={(e) => handleRoleChange(idx, 'description', e.target.value)}
                                                        className="text-xs border-[#E6E2D6] rounded-xl bg-white leading-relaxed"
                                                    />
                                                </div>

                                                <div className="space-y-1.5 sm:col-span-2">
                                                    <Label className="text-xs font-semibold text-[#0B2536]">Eligibility criteria / non-negotiables</Label>
                                                    <Input
                                                        placeholder="e.g. Notice period under 30 days, B.Tech/MCA graduate"
                                                        value={role.eligibility}
                                                        onChange={(e) => handleRoleChange(idx, 'eligibility', e.target.value)}
                                                        className="text-xs border-[#E6E2D6] h-10 rounded-xl bg-white"
                                                    />
                                                </div>

                                                <div className="space-y-1.5">
                                                    <Label className="text-xs font-semibold text-[#0B2536]">Application deadline (optional)</Label>
                                                    <Input
                                                        type="date"
                                                        value={role.deadline}
                                                        onChange={(e) => handleRoleChange(idx, 'deadline', e.target.value)}
                                                        className="text-xs border-[#E6E2D6] h-10 rounded-xl bg-white"
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                    ))}

                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={handleAddJobRole}
                                        className="w-full border-dashed border-[#0B3048]/40 hover:border-[#0B3048] text-[#0B3048] font-bold text-xs h-11 rounded-xl bg-[#FAF9F6] flex items-center justify-center gap-2"
                                    >
                                        <Plus className="w-4 h-4 text-[#0B3048]" />
                                        <span>Add another job role requirement</span>
                                    </Button>
                                </CardContent>
                            </Card>

                            {/* SECTION 03: Advertising & Promotional Channels */}
                            <Card className="bg-white border-[#E6E2D6] rounded-2xl shadow-xs overflow-hidden">
                                <CardHeader className="p-6 pb-4 border-b border-[#E6E2D6] bg-[#FAF9F6]">
                                    <div className="flex items-center gap-3">
                                        <span className="w-7 h-7 rounded-lg bg-[#0B3048] text-[#B9F12F] text-xs font-mono font-bold flex items-center justify-center shrink-0">
                                            03
                                        </span>
                                        <div>
                                            <CardTitle className="text-base font-heading font-bold text-[#0B2536]">
                                                Advertising &amp; promotional channels
                                            </CardTitle>
                                            <CardDescription className="text-xs text-[#536775]">
                                                Choose how and where you want your hiring campaign promoted.
                                            </CardDescription>
                                        </div>
                                    </div>
                                </CardHeader>
                                <CardContent className="p-6 space-y-6">
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        {[
                                            { id: 'Hirezium Job Portal', label: 'Hirezium Job Portal', sub: 'Dedicated job listing' },
                                            { id: 'Instagram Reels', label: 'Instagram Reels', sub: 'Short-form job promotions' },
                                            { id: 'YouTube Shorts or Videos', label: 'YouTube Shorts or Videos', sub: 'Video advertising' },
                                            { id: 'LinkedIn Promotions', label: 'LinkedIn Promotions', sub: 'Professional audience' },
                                            { id: 'Multi-channel advertising', label: 'Multi-channel advertising', sub: 'Promote across channels' },
                                            { id: 'Recommend a campaign', label: 'Recommend a campaign', sub: 'Let our team guide you' },
                                        ].map((ch) => {
                                            const isSelected = advertisingInfo.preferredChannels.includes(ch.id)
                                            return (
                                                <div
                                                    key={ch.id}
                                                    onClick={() => toggleChannel(ch.id)}
                                                    className={`p-3.5 rounded-xl border cursor-pointer transition-all flex items-center justify-between ${isSelected
                                                        ? 'bg-[#B9F12F]/15 border-[#B9F12F] shadow-xs'
                                                        : 'bg-[#FAF9F6] border-[#E6E2D6] hover:border-[#0B3048]/30'
                                                        }`}
                                                >
                                                    <div>
                                                        <p className="text-xs font-bold text-[#0B2536]">{ch.label}</p>
                                                        <p className="text-[11px] text-[#536775]">{ch.sub}</p>
                                                    </div>
                                                    <div className={`w-5 h-5 rounded-md flex items-center justify-center border ${isSelected ? 'bg-[#0B3048] border-[#0B3048] text-[#B9F12F]' : 'border-[#E6E2D6] bg-white'}`}>
                                                        {isSelected && <Check className="w-3.5 h-3.5" />}
                                                    </div>
                                                </div>
                                            )
                                        })}
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                                        <div className="space-y-1.5">
                                            <Label className="text-xs font-semibold text-[#0B2536]">Preferred campaign start date</Label>
                                            <Input
                                                type="date"
                                                value={advertisingInfo.campaignStartDate}
                                                onChange={(e) => setAdvertisingInfo({ ...advertisingInfo, campaignStartDate: e.target.value })}
                                                className="text-xs border-[#E6E2D6] h-10 rounded-xl"
                                            />
                                        </div>

                                        <div className="space-y-1.5">
                                            <Label className="text-xs font-semibold text-[#0B2536]">Campaign duration</Label>
                                            <select
                                                value={advertisingInfo.campaignDuration}
                                                onChange={(e) => setAdvertisingInfo({ ...advertisingInfo, campaignDuration: e.target.value })}
                                                className="w-full h-10 rounded-xl border border-[#E6E2D6] bg-white px-3 text-xs text-[#0B2536] outline-none font-medium cursor-pointer"
                                            >
                                                <option value="7 days">7 days</option>
                                                <option value="15 days">15 days</option>
                                                <option value="30 days">30 days</option>
                                                <option value="Custom duration">Custom duration</option>
                                            </select>
                                        </div>

                                        <div className="space-y-1.5">
                                            <Label className="text-xs font-semibold text-[#0B2536]">Estimated budget (optional)</Label>
                                            <Input
                                                placeholder="e.g. ₹5,000 – ₹15,000"
                                                value={advertisingInfo.budget}
                                                onChange={(e) => setAdvertisingInfo({ ...advertisingInfo, budget: e.target.value })}
                                                className="text-xs border-[#E6E2D6] h-10 rounded-xl"
                                            />
                                        </div>

                                        <div className="space-y-1.5">
                                            <Label className="text-xs font-semibold text-[#0B2536]">Hiring urgency</Label>
                                            <select
                                                value={advertisingInfo.hiringUrgency}
                                                onChange={(e) => setAdvertisingInfo({ ...advertisingInfo, hiringUrgency: e.target.value })}
                                                className="w-full h-10 rounded-xl border border-[#E6E2D6] bg-white px-3 text-xs text-[#0B2536] outline-none font-medium cursor-pointer"
                                            >
                                                <option value="Immediate (1–2 weeks)">Immediate (1–2 weeks)</option>
                                                <option value="Within a month">Within a month</option>
                                                <option value="Ongoing pipeline">Ongoing hiring pipeline</option>
                                            </select>
                                        </div>
                                    </div>

                                    {/* Confidential hiring checkbox */}
                                    <label className="flex items-start gap-2.5 p-3.5 rounded-xl border border-[#E6E2D6] bg-[#FAF9F6] cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={advertisingInfo.isConfidential}
                                            onChange={(e) => setAdvertisingInfo({ ...advertisingInfo, isConfidential: e.target.checked })}
                                            className="w-4 h-4 rounded text-[#0B3048] focus:ring-[#0B3048] border-[#E6E2D6] mt-0.5"
                                        />
                                        <div>
                                            <span className="text-xs font-bold text-[#0B2536] block">Confidential hiring advertisement</span>
                                            <span className="text-[11px] text-[#536775]">Keep your company name confidential in public promotional reels and listings.</span>
                                        </div>
                                    </label>

                                    {/* Consent & Data Authorization Checkbox */}
                                    <label className="flex items-start gap-2.5 p-4 rounded-xl border-2 border-[#B9F12F]/60 bg-[#B9F12F]/10 cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={advertisingInfo.privacyConsent}
                                            onChange={(e) => setAdvertisingInfo({ ...advertisingInfo, privacyConsent: e.target.checked })}
                                            className="w-4 h-4 rounded text-[#0B3048] focus:ring-[#0B3048] border-[#0B3048] mt-0.5"
                                            required
                                        />
                                        <div className="text-[11px] text-[#0B3048] leading-relaxed">
                                            <strong>Consent &amp; data authorization *</strong> <br />
                                            I authorize Hirezium to review our hiring requirements and contact us with campaign quotations. I understand that Hirezium is a job advertising platform and does not guarantee application volumes, candidate selection or placement outcomes.
                                        </div>
                                    </label>

                                    {/* Submit Button */}
                                    <Button
                                        type="submit"
                                        disabled={submitting}
                                        className="w-full bg-[#B9F12F] hover:bg-[#CCFF33] text-[#0B3048] font-bold h-12 text-sm rounded-xl shadow-md transition-all hover:-translate-y-0.5 flex items-center justify-center gap-2"
                                    >
                                        {submitting ? (
                                            <>
                                                <Loader2 className="w-4 h-4 animate-spin text-[#0B3048]" />
                                                <span>Submitting Requirements...</span>
                                            </>
                                        ) : (
                                            <>
                                                <span>Request Advertising Quote</span>
                                                <ArrowUpRight className="w-4 h-4" />
                                            </>
                                        )}
                                    </Button>
                                    <p className="text-[11px] text-[#8C877A] text-center">
                                        Our team will review your enquiry and share campaign options and pricing within 24 business hours.
                                    </p>
                                </CardContent>
                            </Card>
                        </div>

                        {/* Right Sticky Guidance Sidebar (~26%) */}
                        <div className="lg:col-span-4 space-y-5 sticky top-24">
                            {/* Dark Teal Campaign Guidance Card */}
                            <div className="bg-[#061D29] border border-white/10 rounded-2xl p-6 text-white space-y-6 shadow-xl">
                                <div>
                                    <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#B9F12F] block mb-1">
                                        YOUR HIRING CAMPAIGN
                                    </span>
                                    <h3 className="text-xl font-heading font-extrabold text-white">
                                        Let&apos;s get your jobs noticed.
                                    </h3>
                                </div>

                                <div className="space-y-4 text-xs">
                                    <div className="flex items-start gap-3">
                                        <span className="w-5 h-5 rounded-full bg-[#B9F12F] text-[#0B3048] font-bold text-[11px] flex items-center justify-center shrink-0">
                                            1
                                        </span>
                                        <div>
                                            <p className="font-bold text-white">Company details</p>
                                            <p className="text-[11px] text-[#A9BEC7]">Tell us about your business</p>
                                        </div>
                                    </div>

                                    <div className="flex items-start gap-3">
                                        <span className="w-5 h-5 rounded-full bg-white/10 text-white font-bold text-[11px] flex items-center justify-center shrink-0">
                                            2
                                        </span>
                                        <div>
                                            <p className="font-bold text-white">Job requirements</p>
                                            <p className="text-[11px] text-[#A9BEC7]">Outline your open positions</p>
                                        </div>
                                    </div>

                                    <div className="flex items-start gap-3">
                                        <span className="w-5 h-5 rounded-full bg-white/10 text-white font-bold text-[11px] flex items-center justify-center shrink-0">
                                            3
                                        </span>
                                        <div>
                                            <p className="font-bold text-white">Campaign preferences</p>
                                            <p className="text-[11px] text-[#A9BEC7]">Select promotional channels</p>
                                        </div>
                                    </div>
                                </div>

                                <div className="pt-4 border-t border-white/10 space-y-3">
                                    <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                                        <p className="text-xs font-bold text-[#B9F12F]">What happens next?</p>
                                        <p className="text-[11px] text-[#A9BEC7] mt-1 leading-relaxed">
                                            We review your requirements, discuss a custom advertising quote and agree on the campaign before publishing.
                                        </p>
                                    </div>

                                    <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                                        <p className="text-xs font-bold text-[#B9F12F]">One campaign. Multiple channels.</p>
                                        <p className="text-[11px] text-[#A9BEC7] mt-1 leading-relaxed">
                                            Hirezium portal • Instagram • YouTube • LinkedIn
                                        </p>
                                    </div>
                                </div>
                            </div>

                            {/* Need Assistance Card */}
                            <div className="bg-white border border-[#E6E2D6] rounded-2xl p-6 shadow-xs space-y-3">
                                <h4 className="font-heading font-bold text-sm text-[#0B2536]">Need assistance?</h4>
                                <p className="text-xs text-[#536775] leading-relaxed">
                                    Our team can help you choose an advertising package suited to your hiring needs.
                                </p>
                                <Link href="/contact-us">
                                    <Button variant="outline" className="w-full text-xs font-semibold border-[#E6E2D6] text-[#0B3048] hover:bg-[#FAF9F6] h-9 rounded-xl flex items-center justify-center gap-1.5">
                                        <span>Contact our team</span>
                                        <ArrowUpRight className="w-3.5 h-3.5" />
                                    </Button>
                                </Link>
                            </div>
                        </div>
                    </form>
                )}
            </div>

            <Footer />
        </div>
    )
}
