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
import {
    Mail,
    Phone,
    MapPin,
    Send,
    CheckCircle2,
    Sparkles,
    Building2,
    MessageSquare,
    Loader2,
    ArrowUpRight,
    ArrowRight,
    ExternalLink,
    Zap,
    Headphones,
    Handshake,
    ChevronDown
} from 'lucide-react'

export default function ContactUsPage() {
    const [formData, setFormData] = useState({
        name: '',
        email: '',
        phone: '',
        companyName: '',
        category: 'Job Advertising',
        message: '',
    })
    const [submitting, setSubmitting] = useState(false)
    const [successMessage, setSuccessMessage] = useState<string | null>(null)
    const [errorMessage, setErrorMessage] = useState<string | null>(null)
    const [openFaq, setOpenFaq] = useState<number | null>(0)

    const categories = [
        'Job Advertising',
        'Instagram Job Promotion',
        'YouTube Job Promotion',
        'LinkedIn Job Promotion',
        'Bulk Job Advertising',
        'Recruitment Agency Partnership',
        'Advertising Pricing',
        'Candidate Support',
        'General Enquiry',
    ]

    const faqs = [
        {
            q: 'How can I contact the Hirezium team?',
            a: 'You can reach us by sending an enquiry through the contact form on this page, emailing noreply.hirezium@gmail.com, or messaging our official social channels.'
        },
        {
            q: 'What is the typical response time for enquiries?',
            a: 'We aim to reply to all business and client campaign enquiries within 24 business hours (Monday – Friday, 10:00 AM – 6:00 PM IST).'
        },
        {
            q: 'Can I get help with campaign setup and job advertising?',
            a: 'Yes! Our digital advertising specialists work directly with you to craft the campaign, produce reels/shorts, and target the right candidate demographics.'
        },
        {
            q: 'How do I request a quote for job advertising?',
            a: 'You can either use the form on this page and select "Advertising Pricing" or visit our Hire Talent page to provide complete role specifications for an accurate quotation.'
        },
        {
            q: 'Can we discuss a partnership or collaboration?',
            a: 'Absolutely. We partner with staffing agencies, HR tech companies, and independent recruiters to expand candidate distribution across social media.'
        },
        {
            q: 'Is there a dedicated support for existing campaigns?',
            a: 'Yes, once a campaign is booked, an assigned account manager assists you through publication, social promotion, and applicant report delivery.'
        },
        {
            q: 'What information should I include in my enquiry?',
            a: 'Please share your company name, hiring roles/skills, target location, and any specific timelines or questions regarding advertising channels.'
        }
    ]

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setSubmitting(true)
        setSuccessMessage(null)
        setErrorMessage(null)

        try {
            const res = await fetch('/api/contact', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formData),
            })
            const data = await res.json()

            if (!res.ok) {
                throw new Error(data.error || 'Failed to submit enquiry')
            }

            setSuccessMessage(data.message || 'Thank you! Your message has been sent.')
            setFormData({
                name: '',
                email: '',
                phone: '',
                companyName: '',
                category: 'Job Advertising',
                message: '',
            })
        } catch (err: any) {
            setErrorMessage(err.message || 'Something went wrong. Please try again.')
        } finally {
            setSubmitting(false)
        }
    }

    return (
        <div className="min-h-screen bg-[#FAF9F6] flex flex-col font-sans">
            <Navbar />

            {/* Hero Section */}
            <section
                className="relative bg-[#061D29] text-whitept-12 pb-20 md:py-20 border-b border-white/10 overflow-hidden lg:min-h-[620px] flex items-center"
            >
                {/* Desktop Background Image */}
                <div
                    aria-hidden="true"
                    className="absolute inset-0 hidden lg:block pointer-events-none"
                >
                    {/* Full-width Base Background */}
                    <div
                        className="absolute inset-0"
                        style={{
                            backgroundImage:
                                "url('/assets/contact/contact-background.png')",
                            backgroundSize: "cover",
                            backgroundPosition: "center center",
                            backgroundRepeat: "no-repeat",
                        }}
                    />

                    {/* Right-Aligned Background Image */}
                    <div
                        className="absolute inset-0"
                        style={{
                            backgroundImage:
                                "url('/assets/contact/contact-background.png')",
                            backgroundSize: "cover",
                            backgroundPosition: "calc(50% + 50px) center",
                            backgroundRepeat: "no-repeat",
                            maskImage:
                                "linear-gradient(to right, transparent 0%, transparent 8%, black 20%)",
                            WebkitMaskImage:
                                "linear-gradient(to right, transparent 0%, transparent 8%, black 20%)",
                        }}
                    />
                </div>

                {/* Left-Side Gradient for Text Readability */}
                <div
                    className="absolute inset-0 hidden lg:block
        pointer-events-none"
                    style={{
                        background:
                            "linear-gradient(to right, rgba(6,29,41,0.65) 0%, rgba(6,29,41,0.25) 35%, transparent 55%)",
                    }}
                />

                {/* Main Hero Content */}
                <div className="container mx-auto px-4 sm:px-6
        relative z-10 max-w-7xl">

                    <div className="grid grid-cols-1
            lg:grid-cols-12 gap-10 items-center">

                        {/* Left Column: Heading & Description */}
                        <div className="lg:col-span-7 space-y-4 text-left lg:-translate-x-8 lg:-translate-y-10">

                            {/* Eyebrow Badge */}
                            <div className="inline-flex items-center
                    gap-2 px-3 py-1 rounded-full
                    bg-white/5 border border-white/10
                    backdrop-blur-md">

                                <span className="text-[11px] font-bold
                        tracking-wider text-[#B9F12F] uppercase">
                                    Contact Hirezium
                                </span>

                            </div>

                            {/* Main Heading */}
                            <h1 className="text-4xl sm:text-5xl
                    lg:text-6xl font-heading font-extrabold
                    tracking-tight leading-[1.08] text-white">

                                Let&apos;s Get <br />

                                <span className="text-[#B9F12F]">
                                    in Touch
                                </span>

                            </h1>

                            {/* Description */}
                            <p className="text-sm sm:text-base
                    text-[#A9BEC7] leading-relaxed max-w-xl">

                                Have questions about job advertising,
                                pricing, campaign setup or partnerships?
                                Reach out to our team — we&apos;re here to help.

                            </p>

                            {/* Submit Enquiry Button */}
                            <div className="pt-2">
                                <a href="#enquiry-form">
                                    <Button
                                        size="lg"
                                        className="bg-[#B9F12F]
                            hover:bg-[#CCFF33]
                            text-[#0B3048] font-bold
                            px-7 h-12 text-sm rounded-full
                            shadow-lg shadow-lime/20
                            transition-all
                            hover:-translate-y-0.5
                            flex items-center gap-2"
                                    >
                                        <Send className="w-4 h-4" />
                                        <span>Submit Enquiry</span>
                                    </Button>
                                </a>
                            </div>

                        </div>

                        {/* Desktop Reserved Artwork Space */}
                        <div className="hidden lg:block lg:col-span-5" />

                        {/* Mobile Contact Artwork */}
                        <div className="lg:hidden w-full">
                            <div className="relative w-full
                    overflow-hidden rounded-xl">

                                <img
                                    src="/assets/contact/contact-background.png"
                                    alt="Hirezium contact and communication illustration"
                                    className="w-full h-auto object-contain"
                                />

                            </div>
                        </div>

                    </div>
                </div>
            </section>

            {/* Main Contact Grid */}
            <div id="enquiry-form" className="container mx-auto px-4 sm:px-6 py-16 max-w-7xl">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
                    {/* Left Column: Get in Touch Channels (~40%) */}
                    <div className="lg:col-span-5 space-y-6">
                        <div className="space-y-2">
                            <h2 className="text-2xl font-heading font-extrabold text-[#0B2536]">
                                Get in Touch
                            </h2>
                            <p className="text-xs text-[#536775] leading-relaxed">
                                Reach us through email, phone or our official channels. Our team typically responds within 24 business hours.
                            </p>
                        </div>

                        <div className="space-y-3">
                            {/* Email */}
                            <div className="p-4 rounded-2xl bg-white border border-[#E6E2D6] shadow-xs flex items-center gap-3.5">
                                <div className="w-10 h-10 rounded-xl bg-[#0B3048] text-[#B9F12F] flex items-center justify-center shrink-0">
                                    <Mail className="w-5 h-5" />
                                </div>
                                <div>
                                    <span className="text-[10px] font-bold text-[#8C877A] uppercase tracking-wider block">Email Enquiries</span>
                                    <a href="mailto:noreply.hirezium@gmail.com" className="text-xs font-bold text-[#0B3048] hover:underline">
                                        noreply.hirezium@gmail.com
                                    </a>
                                </div>
                            </div>

                            {/* Phone */}
                            <div className="p-4 rounded-2xl bg-white border border-[#E6E2D6] shadow-xs flex items-center gap-3.5">
                                <div className="w-10 h-10 rounded-xl bg-[#0B3048] text-[#B9F12F] flex items-center justify-center shrink-0">
                                    <Phone className="w-5 h-5" />
                                </div>
                                <div>
                                    <span className="text-[10px] font-bold text-[#8C877A] uppercase tracking-wider block">Phone Support</span>
                                    <p className="text-xs font-bold text-[#0B3048]">Available on Request</p>
                                    <span className="text-[10px] text-[#536775]">Mon – Fri, 10:00 AM – 6:00 PM (IST)</span>
                                </div>
                            </div>

                            {/* Platform Model */}
                            <div className="p-4 rounded-2xl bg-white border border-[#E6E2D6] shadow-xs flex items-center gap-3.5">
                                <div className="w-10 h-10 rounded-xl bg-[#0B3048] text-[#B9F12F] flex items-center justify-center shrink-0">
                                    <Building2 className="w-5 h-5" />
                                </div>
                                <div>
                                    <span className="text-[10px] font-bold text-[#8C877A] uppercase tracking-wider block">Platform Model</span>
                                    <p className="text-xs font-bold text-[#0B3048]">Digital Job Advertising &amp; Recruitment Marketing</p>
                                </div>
                            </div>
                        </div>

                        {/* Official Social Platforms */}
                        <div className="pt-2 space-y-3">
                            <span className="text-[11px] font-bold text-[#0B2536] uppercase tracking-wider block">
                                OFFICIAL SOCIAL PLATFORMS
                            </span>

                            <div className="space-y-2">
                                <a
                                    href="https://www.instagram.com/hirezium?igsh=aW95Z2p0NDFqaDRv"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="p-3 rounded-xl bg-white border border-[#E6E2D6] hover:border-[#E1306C] transition-all flex items-center justify-between text-xs"
                                >
                                    <div className="flex items-center gap-2.5">
                                        <div className="w-7 h-7 rounded-lg bg-[#E1306C]/10 text-[#E1306C] flex items-center justify-center">
                                            <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" /></svg>
                                        </div>
                                        <span className="font-semibold text-[#0B2536]">Instagram (@hirezium)</span>
                                    </div>
                                    <span className="text-[#E1306C] font-bold flex items-center gap-1">
                                        View Reels →
                                    </span>
                                </a>

                                <a
                                    href="https://youtube.com/@hirezium?si=4S8Gza6YAvI3SgIu"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="p-3 rounded-xl bg-white border border-[#E6E2D6] hover:border-[#FF0000] transition-all flex items-center justify-between text-xs"
                                >
                                    <div className="flex items-center gap-2.5">
                                        <div className="w-7 h-7 rounded-lg bg-[#FF0000]/10 text-[#FF0000] flex items-center justify-center">
                                            <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24"><path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" /></svg>
                                        </div>
                                        <span className="font-semibold text-[#0B2536]">YouTube Channel</span>
                                    </div>
                                    <span className="text-[#FF0000] font-bold flex items-center gap-1">
                                        Watch Videos →
                                    </span>
                                </a>

                                <a
                                    href="https://www.linkedin.com/in/veeresh-voweldas-711945267"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="p-3 rounded-xl bg-white border border-[#E6E2D6] hover:border-[#0077B5] transition-all flex items-center justify-between text-xs"
                                >
                                    <div className="flex items-center gap-2.5">
                                        <div className="w-7 h-7 rounded-lg bg-[#0077B5]/10 text-[#0077B5] flex items-center justify-center">
                                            <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24"><path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" /></svg>
                                        </div>
                                        <span className="font-semibold text-[#0B2536]">LinkedIn Profile</span>
                                    </div>
                                    <span className="text-[#0077B5] font-bold flex items-center gap-1">
                                        Connect →
                                    </span>
                                </a>
                            </div>
                        </div>
                    </div>

                    {/* Right Column: Send Us an Enquiry Form (~60%) */}
                    <div className="lg:col-span-7">
                        <Card className="bg-white border-[#E6E2D6] rounded-3xl shadow-xs overflow-hidden">
                            <CardHeader className="p-8 pb-4 border-b border-[#E6E2D6] bg-[#FAF9F6]">
                                <CardTitle className="text-xl font-heading font-extrabold text-[#0B2536]">
                                    Send Us an Enquiry
                                </CardTitle>
                                <CardDescription className="text-xs text-[#536775]">
                                    Select your enquiry topic and send us a note. We typically reply within 24 business hours.
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="p-8 space-y-4">
                                {successMessage && (
                                    <div className="p-4 rounded-xl bg-[#B9F12F]/15 border border-[#B9F12F]/40 text-[#0B3048] text-xs font-medium flex items-center gap-2">
                                        <CheckCircle2 className="w-5 h-5 text-[#0B3048] shrink-0" />
                                        <span>{successMessage}</span>
                                    </div>
                                )}

                                {errorMessage && (
                                    <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
                                        {errorMessage}
                                    </div>
                                )}

                                <form onSubmit={handleSubmit} className="space-y-4">
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div className="space-y-1.5">
                                            <Label className="text-xs font-semibold text-[#0B2536]">Your Name *</Label>
                                            <Input
                                                placeholder="Full Name"
                                                value={formData.name}
                                                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                                className="text-xs border-[#E6E2D6] h-10 rounded-xl"
                                                required
                                            />
                                        </div>
                                        <div className="space-y-1.5">
                                            <Label className="text-xs font-semibold text-[#0B2536]">Your Email *</Label>
                                            <Input
                                                type="email"
                                                placeholder="name@example.com"
                                                value={formData.email}
                                                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                                className="text-xs border-[#E6E2D6] h-10 rounded-xl"
                                                required
                                            />
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div className="space-y-1.5">
                                            <Label className="text-xs font-semibold text-[#0B2536]">Phone Number</Label>
                                            <Input
                                                placeholder="+91 98765 43210"
                                                value={formData.phone}
                                                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                                                className="text-xs border-[#E6E2D6] h-10 rounded-xl"
                                            />
                                        </div>
                                        <div className="space-y-1.5">
                                            <Label className="text-xs font-semibold text-[#0B2536]">Company Name</Label>
                                            <Input
                                                placeholder="Acme Inc."
                                                value={formData.companyName}
                                                onChange={(e) => setFormData({ ...formData, companyName: e.target.value })}
                                                className="text-xs border-[#E6E2D6] h-10 rounded-xl"
                                            />
                                        </div>
                                    </div>

                                    <div className="space-y-1.5">
                                        <Label className="text-xs font-semibold text-[#0B2536]">Enquiry Category *</Label>
                                        <select
                                            value={formData.category}
                                            onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                                            className="w-full h-10 rounded-xl border border-[#E6E2D6] bg-white px-3 text-xs text-[#0B2536] outline-none font-medium cursor-pointer"
                                        >
                                            {categories.map((c) => (
                                                <option key={c} value={c}>{c}</option>
                                            ))}
                                        </select>
                                    </div>

                                    <div className="space-y-1.5">
                                        <Label className="text-xs font-semibold text-[#0B2536]">Message *</Label>
                                        <Textarea
                                            rows={5}
                                            placeholder="Share your question, requirements or collaboration details..."
                                            value={formData.message}
                                            onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                                            className="text-xs border-[#E6E2D6] rounded-xl leading-relaxed"
                                            required
                                        />
                                    </div>

                                    <Button
                                        type="submit"
                                        disabled={submitting}
                                        className="w-full bg-[#0B3048] hover:bg-[#061A27] text-white font-bold h-12 text-sm rounded-xl shadow-xs transition-all flex items-center justify-center gap-2"
                                    >
                                        {submitting ? (
                                            <>
                                                <Loader2 className="w-4 h-4 animate-spin text-[#B9F12F]" />
                                                <span>Submitting Enquiry...</span>
                                            </>
                                        ) : (
                                            <>
                                                <Send className="w-4 h-4 text-[#B9F12F]" />
                                                <span>Submit Enquiry</span>
                                            </>
                                        )}
                                    </Button>
                                </form>
                            </CardContent>
                        </Card>
                    </div>
                </div>

                {/* 3 Supporting Feature Cards */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mt-14">
                    <div className="bg-white border border-[#E6E2D6] rounded-2xl p-6 shadow-xs flex items-start gap-4">
                        <div className="w-10 h-10 rounded-xl bg-[#FAF9F6] border border-[#E6E2D6] text-[#0B3048] flex items-center justify-center shrink-0">
                            <Zap className="w-5 h-5 text-[#0B3048]" />
                        </div>
                        <div>
                            <h4 className="text-sm font-bold text-[#0B2536]">Quick Response</h4>
                            <p className="text-xs text-[#536775] mt-1 leading-relaxed">
                                We aim to reply to all enquiries within 24 business hours.
                            </p>
                        </div>
                    </div>

                    <div className="bg-white border border-[#E6E2D6] rounded-2xl p-6 shadow-xs flex items-start gap-4">
                        <div className="w-10 h-10 rounded-xl bg-[#FAF9F6] border border-[#E6E2D6] text-[#0B3048] flex items-center justify-center shrink-0">
                            <Headphones className="w-5 h-5 text-[#0B3048]" />
                        </div>
                        <div>
                            <h4 className="text-sm font-bold text-[#0B2536]">Campaign Support</h4>
                            <p className="text-xs text-[#536775] mt-1 leading-relaxed">
                                Get help with job advertising, reels, reports and campaign setup.
                            </p>
                        </div>
                    </div>

                    <div className="bg-white border border-[#E6E2D6] rounded-2xl p-6 shadow-xs flex items-start gap-4">
                        <div className="w-10 h-10 rounded-xl bg-[#FAF9F6] border border-[#E6E2D6] text-[#0B3048] flex items-center justify-center shrink-0">
                            <Handshake className="w-5 h-5 text-[#0B3048]" />
                        </div>
                        <div>
                            <h4 className="text-sm font-bold text-[#0B2536]">Partnerships</h4>
                            <p className="text-xs text-[#536775] mt-1 leading-relaxed">
                                Interested in working with Hirezium? We&apos;d love to hear from you.
                            </p>
                        </div>
                    </div>
                </div>

                {/* FAQ Section */}
                <div className="mt-16 space-y-6 max-w-4xl mx-auto">
                    <div className="text-center space-y-1">
                        <span className="inline-block px-3 py-1 rounded-full bg-[#0B3048]/10 text-[#0B3048] text-xs font-bold font-mono uppercase tracking-wider">
                            Common Questions
                        </span>
                        <h3 className="text-2xl font-heading font-extrabold text-[#0B2536]">
                            Frequently Asked Questions
                        </h3>
                        <p className="text-xs text-[#536775]">
                            Find quick answers to common queries about contacting and working with Hirezium.
                        </p>
                    </div>

                    <div className="space-y-3 pt-4">
                        {faqs.map((faq, idx) => {
                            const isOpen = openFaq === idx
                            return (
                                <div
                                    key={idx}
                                    className="border border-[#E6E2D6] rounded-2xl overflow-hidden transition-all bg-white shadow-xs"
                                >
                                    <button
                                        onClick={() => setOpenFaq(isOpen ? null : idx)}
                                        className="w-full p-4 sm:p-5 text-left flex items-center justify-between gap-4 font-bold text-xs sm:text-sm text-[#0B2536] hover:bg-[#FAF9F6] transition-colors"
                                    >
                                        <span>{faq.q}</span>
                                        <ChevronDown
                                            className={`w-4 h-4 text-[#0B3048] shrink-0 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
                                        />
                                    </button>
                                    {isOpen && (
                                        <div className="p-4 sm:p-5 pt-0 text-xs text-[#536775] leading-relaxed border-t border-[#E6E2D6]/60 bg-[#FAF9F6]">
                                            {faq.a}
                                        </div>
                                    )}
                                </div>
                            )
                        })}
                    </div>
                </div>

                {/* Final Campaign CTA Banner */}
                <div className="mt-16 bg-[#061D29] border border-white/10 rounded-3xl p-8 md:p-12 text-white relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-96 h-full bg-gradient-to-l from-[#B9F12F]/10 to-transparent pointer-events-none" />

                    <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-6">
                        <div className="space-y-2 text-center md:text-left">
                            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#B9F12F] block">
                                START YOUR HIRING CAMPAIGN
                            </span>
                            <h3 className="text-2xl sm:text-3xl font-heading font-extrabold text-white">
                                Your Job Openings. <span className="text-[#B9F12F]">Our Reach.</span>
                            </h3>
                            <p className="text-xs sm:text-sm text-[#A9BEC7] max-w-lg">
                                Promote your hiring requirements through Hirezium&apos;s portal, Instagram Reels, YouTube and LinkedIn.
                            </p>
                        </div>

                        <div className="flex items-center gap-4 shrink-0">
                            <Link href="/hire-talent">
                                <Button className="bg-[#B9F12F] hover:bg-[#CCFF33] text-[#0B3048] font-bold px-7 h-12 text-xs sm:text-sm rounded-full shadow-md flex items-center gap-1.5">
                                    <span>Hire Talent / Advertise</span>
                                    <ArrowUpRight className="w-4 h-4" />
                                </Button>
                            </Link>
                        </div>
                    </div>
                </div>
            </div>

            <Footer />
        </div>
    )
}
