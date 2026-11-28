'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Navbar } from '@/components/Navbar'
import { Footer } from '@/components/Footer'
import { Button } from '@/components/ui/button'
import {
    Globe,
    Share2,
    Video,
    Users,
    FileSpreadsheet,
    Handshake,
    CheckCircle2,
    ArrowRight,
    ArrowUpRight,
    HelpCircle,
    ChevronDown,
    ChevronUp,
    Sparkles,
    Megaphone,
    Layers,
    ShieldAlert,
    FileText
} from 'lucide-react'

export default function ServicesPage() {
    const [openFaq, setOpenFaq] = useState<number | null>(0)

    const faqs = [
        {
            q: 'How does Hirezium work?',
            a: 'Hirezium is a digital job advertising and recruitment marketing platform. You share your hiring requirements, and we publish your job on our platform and promote it across Instagram, YouTube, and LinkedIn. Interested candidates apply directly, and we deliver organized applicant data and resumes to you in a structured Excel report.'
        },
        {
            q: 'How much does job advertising cost?',
            a: 'Pricing depends on the advertising package, promotional channels (Instagram Reels, YouTube Shorts, LinkedIn), and the duration of your campaign. Contact us through our Hire Talent page to receive a customized quote tailored to your hiring requirements.'
        },
        {
            q: 'Does Hirezium charge per successful hire?',
            a: 'No. Hirezium is a job advertising and recruitment marketing platform, not a placement agency. We charge for job advertising and promotion services, not for successful hires or candidate placements.'
        },
        {
            q: 'Can recruitment agencies advertise jobs through Hirezium?',
            a: 'Yes! We actively collaborate with recruitment consultancies, staffing firms, and independent recruiters who want to amplify candidate reach for their open mandates.'
        },
        {
            q: 'Will I receive candidate resumes?',
            a: 'Yes. All applications collected through your job campaign are organized into a structured Excel report containing complete candidate details, contact information, and accessible resume links.'
        },
        {
            q: 'Does Hirezium conduct interviews?',
            a: 'No. Hirezium focuses exclusively on digital recruitment marketing, candidate attraction, and application collection. Screening, interviews, assessments, and final hiring decisions are conducted independently by your recruitment team.'
        },
        {
            q: 'Does Hirezium guarantee a specific number of applications?',
            a: 'No. Application volume depends on market demand, role eligibility, salary offering, location, and industry conditions. While we optimize your campaign for maximum targeted visibility, we do not guarantee specific applicant counts or hiring outcomes.'
        }
    ]

    return (
        <div className="min-h-screen bg-[#FAF9F6] flex flex-col font-sans">
            <Navbar />

            {/* Hero Section */}
            <section
                className="relative bg-[#061D29] text-white pt-12 pb-20 md:py-20 border-b border-white/10 overflow-hidden"
            >
                {/* Desktop Background Artwork */}
                <div
                    className="absolute inset-0 hidden lg:block pointer-events-none"
                    style={{
                        backgroundImage: `
                linear-gradient(
                    to right,
                    #061D29 0%,
                    rgba(6, 29, 41, 0.97) 20%,
                    rgba(6, 29, 41, 0.90) 35%,
                    rgba(6, 29, 41, 0.65) 45%,
                    rgba(6, 29, 41, 0.15) 55%,
                    transparent 65%
                ),
                url('/assets/service/services-new-hero.png')
            `,
                        backgroundSize: '100% 100%, cover',
                        backgroundPosition: 'center, right -40px center',
                        backgroundRepeat: 'no-repeat',
                    }}
                />

                <div className="container mx-auto px-4 sm:px-6 relative z-10 max-w-7xl">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
                        {/* Left Column: Heading & Subtitle */}
                        <div className="lg:col-span-7 space-y-5 text-left text-left lg:-translate-x-8 lg:-translate-y-8">
                            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/10 backdrop-blur-md">
                                <span className="text-[11px] font-bold tracking-wider text-[#B9F12F] uppercase">
                                    Our Services
                                </span>
                            </div>

                            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-heading font-extrabold tracking-tight leading-[1.08] text-white">
                                Digital Recruitment <br />
                                Marketing &amp; <br />
                                <span className="text-[#B9F12F]">Job Advertising Solutions</span>
                            </h1>

                            <p className="text-sm sm:text-base text-[#A9BEC7] leading-relaxed max-w-xl">
                                Increase the visibility of your job openings, reach potential candidates across digital channels and simplify applicant collection with Hirezium.
                            </p>

                            <div className="flex flex-wrap items-center gap-4 pt-2">
                                <Link href="/hire-talent">
                                    <Button size="lg" className="bg-[#B9F12F] hover:bg-[#CCFF33] text-[#0B3048] font-bold px-7 h-12 text-sm rounded-full shadow-lg shadow-lime/20 transition-all hover:-translate-y-0.5 flex items-center gap-2">
                                        <span>Advertise Your Job</span>
                                        <ArrowUpRight className="w-4 h-4" />
                                    </Button>
                                </Link>

                                <Link href="/hire-talent">
                                    <Button size="lg" variant="outline" className="bg-white/5 hover:bg-white/10 text-white border-white/20 px-7 h-12 text-sm font-semibold rounded-full transition-all hover:-translate-y-0.5 backdrop-blur-md">
                                        Get a Quote
                                    </Button>
                                </Link>
                            </div>
                        </div>

                        {/* Right Column: Reserved Background Artwork Space */}
                        <div className="hidden lg:block lg:col-span-5" />
                    </div>
                </div>
            </section>

            {/* Services Grid (6 Cards, 3-Column) */}
            <section className="py-20 bg-[#FAF9F6] border-b border-[#E6E2D6]">
                <div className="container mx-auto px-4 sm:px-6 max-w-7xl">
                    <div className="text-center max-w-2xl mx-auto mb-14 space-y-2.5">
                        <span className="inline-block px-3 py-1 rounded-full bg-[#0B3048]/10 text-[#0B3048] text-xs font-bold font-mono uppercase tracking-wider">
                            What We Offer
                        </span>
                        <h2 className="text-3xl sm:text-4xl font-heading font-extrabold text-[#0B2536]">
                            Our Recruitment Marketing Services
                        </h2>
                        <p className="text-xs sm:text-sm text-[#536775] leading-relaxed">
                            A complete set of job advertising and candidate reach solutions to help you hire faster.
                        </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {/* 1. Job Posting */}
                        <div className="bg-white border border-[#E6E2D6] rounded-2xl p-7 shadow-xs hover:border-[#0B3048]/40 transition-all card-hover flex flex-col justify-between">
                            <div className="space-y-4">
                                <div className="w-12 h-12 rounded-xl bg-[#FAF9F6] border border-[#E6E2D6] text-[#0B3048] flex items-center justify-center">
                                    <Globe className="w-6 h-6" />
                                </div>
                                <h3 className="text-lg font-heading font-bold text-[#0B2536]">
                                    Job Posting &amp; Advertising
                                </h3>
                                <p className="text-xs text-[#536775] leading-relaxed">
                                    Publish your job openings on Hirezium with detailed role information and a direct application process for candidates.
                                </p>
                            </div>
                            <Link href="/hire-talent" className="mt-6">
                                <Button className="w-full bg-[#0B3048] hover:bg-[#061A27] text-white text-xs font-bold h-10 rounded-xl flex items-center justify-center gap-1.5">
                                    <span>Advertise Your Job</span>
                                    <ArrowUpRight className="w-3.5 h-3.5 text-[#B9F12F]" />
                                </Button>
                            </Link>
                        </div>

                        {/* 2. Social Media Marketing */}
                        <div className="bg-white border border-[#E6E2D6] rounded-2xl p-7 shadow-xs hover:border-[#0B3048]/40 transition-all card-hover flex flex-col justify-between">
                            <div className="space-y-4">
                                <div className="w-12 h-12 rounded-xl bg-[#FAF9F6] border border-[#E6E2D6] text-[#0B3048] flex items-center justify-center">
                                    <Share2 className="w-6 h-6" />
                                </div>
                                <h3 className="text-lg font-heading font-bold text-[#0B2536]">
                                    Social Media Recruitment Marketing
                                </h3>
                                <p className="text-xs text-[#536775] leading-relaxed">
                                    Promote your hiring requirements through Instagram, YouTube and LinkedIn to increase job visibility and candidate engagement.
                                </p>
                            </div>
                            <Link href="/hire-talent" className="mt-6">
                                <Button className="w-full bg-[#0B3048] hover:bg-[#061A27] text-white text-xs font-bold h-10 rounded-xl flex items-center justify-center gap-1.5">
                                    <span>Get a Quote</span>
                                    <ArrowUpRight className="w-3.5 h-3.5 text-[#B9F12F]" />
                                </Button>
                            </Link>
                        </div>

                        {/* 3. Job Reels */}
                        <div className="bg-white border border-[#E6E2D6] rounded-2xl p-7 shadow-xs hover:border-[#0B3048]/40 transition-all card-hover flex flex-col justify-between">
                            <div className="space-y-4">
                                <div className="w-12 h-12 rounded-xl bg-[#FAF9F6] border border-[#E6E2D6] text-[#0B3048] flex items-center justify-center">
                                    <Video className="w-6 h-6" />
                                </div>
                                <h3 className="text-lg font-heading font-bold text-[#0B2536]">
                                    Job Reels &amp; Video Promotions
                                </h3>
                                <p className="text-xs text-[#536775] leading-relaxed">
                                    Create engaging recruitment reels, short videos and promotional content that drive interested candidates to your job openings.
                                </p>
                            </div>
                            <Link href="/hire-talent" className="mt-6">
                                <Button className="w-full bg-[#0B3048] hover:bg-[#061A27] text-white text-xs font-bold h-10 rounded-xl flex items-center justify-center gap-1.5">
                                    <span>Create Job Reels</span>
                                    <ArrowUpRight className="w-3.5 h-3.5 text-[#B9F12F]" />
                                </Button>
                            </Link>
                        </div>

                        {/* 4. Candidate Applications */}
                        <div className="bg-white border border-[#E6E2D6] rounded-2xl p-7 shadow-xs hover:border-[#0B3048]/40 transition-all card-hover flex flex-col justify-between">
                            <div className="space-y-4">
                                <div className="w-12 h-12 rounded-xl bg-[#FAF9F6] border border-[#E6E2D6] text-[#0B3048] flex items-center justify-center">
                                    <Users className="w-6 h-6" />
                                </div>
                                <h3 className="text-lg font-heading font-bold text-[#0B2536]">
                                    Candidate Application Generation
                                </h3>
                                <p className="text-xs text-[#536775] leading-relaxed">
                                    Attract relevant job seekers through targeted promotion and collect applications directly on the Hirezium platform.
                                </p>
                            </div>
                            <Link href="/hire-talent" className="mt-6">
                                <Button className="w-full bg-[#0B3048] hover:bg-[#061A27] text-white text-xs font-bold h-10 rounded-xl flex items-center justify-center gap-1.5">
                                    <span>Generate Applications</span>
                                    <ArrowUpRight className="w-3.5 h-3.5 text-[#B9F12F]" />
                                </Button>
                            </Link>
                        </div>

                        {/* 5. Applicant Data & Excel */}
                        <div className="bg-white border border-[#E6E2D6] rounded-2xl p-7 shadow-xs hover:border-[#0B3048]/40 transition-all card-hover flex flex-col justify-between">
                            <div className="space-y-4">
                                <div className="w-12 h-12 rounded-xl bg-[#FAF9F6] border border-[#E6E2D6] text-[#0B3048] flex items-center justify-center">
                                    <FileSpreadsheet className="w-6 h-6" />
                                </div>
                                <h3 className="text-lg font-heading font-bold text-[#0B2536]">
                                    Applicant Data &amp; Resume Collection
                                </h3>
                                <p className="text-xs text-[#536775] leading-relaxed">
                                    Receive organized applicant information and resume links in a structured Excel report to help your recruitment team manage applications.
                                </p>
                            </div>
                            <Link href="/hire-talent" className="mt-6">
                                <Button className="w-full bg-[#0B3048] hover:bg-[#061A27] text-white text-xs font-bold h-10 rounded-xl flex items-center justify-center gap-1.5">
                                    <span>Request Excel Report Info</span>
                                    <ArrowUpRight className="w-3.5 h-3.5 text-[#B9F12F]" />
                                </Button>
                            </Link>
                        </div>

                        {/* 6. Partnerships */}
                        <div className="bg-white border border-[#E6E2D6] rounded-2xl p-7 shadow-xs hover:border-[#0B3048]/40 transition-all card-hover flex flex-col justify-between">
                            <div className="space-y-4">
                                <div className="w-12 h-12 rounded-xl bg-[#FAF9F6] border border-[#E6E2D6] text-[#0B3048] flex items-center justify-center">
                                    <Handshake className="w-6 h-6" />
                                </div>
                                <h3 className="text-lg font-heading font-bold text-[#0B2536]">
                                    Recruitment Advertising Partnerships
                                </h3>
                                <p className="text-xs text-[#536775] leading-relaxed">
                                    Collaborate with employers, recruitment agencies and HR teams to advertise single or multiple job openings through customized campaigns.
                                </p>
                            </div>
                            <Link href="/hire-talent" className="mt-6">
                                <Button className="w-full bg-[#0B3048] hover:bg-[#061A27] text-white text-xs font-bold h-10 rounded-xl flex items-center justify-center gap-1.5">
                                    <span>Partner With Us</span>
                                    <ArrowUpRight className="w-3.5 h-3.5 text-[#B9F12F]" />
                                </Button>
                            </Link>
                        </div>
                    </div>
                </div>
            </section>

            {/* How Hirezium Works: 4-Stage Process Strip */}
            <section className="py-16 bg-[#061D29] text-white border-b border-white/10 relative overflow-hidden">
                <div className="container mx-auto px-4 sm:px-6 max-w-7xl relative z-10">
                    <div className="text-center max-w-2xl mx-auto mb-12 space-y-2">
                        <span className="inline-block px-3 py-1 rounded-full bg-white/5 border border-white/10 text-xs font-bold font-mono text-[#B9F12F] uppercase tracking-wider">
                            Our Process
                        </span>
                        <h2 className="text-2xl sm:text-3xl font-heading font-extrabold text-white">
                            How Hirezium Works
                        </h2>
                        <p className="text-xs sm:text-sm text-[#A9BEC7]">
                            A simple, transparent process from sharing your job requirement to receiving applicant data.
                        </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                        <div className="bg-[#082733] border border-white/10 rounded-2xl p-6 space-y-3">
                            <div className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 text-[#B9F12F] flex items-center justify-center">
                                <FileText className="w-5 h-5" />
                            </div>
                            <h4 className="text-sm font-bold text-white">Share Requirements</h4>
                            <p className="text-xs text-[#A9BEC7] leading-relaxed">Tell us about your hiring needs, role specifications and target candidate profile.</p>
                        </div>

                        <div className="bg-[#082733] border border-white/10 rounded-2xl p-6 space-y-3">
                            <div className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 text-[#B9F12F] flex items-center justify-center">
                                <Globe className="w-5 h-5" />
                            </div>
                            <h4 className="text-sm font-bold text-white">Publish Your Job</h4>
                            <p className="text-xs text-[#A9BEC7] leading-relaxed">We create a dedicated, SEO-optimized job listing on the Hirezium portal.</p>
                        </div>

                        <div className="bg-[#082733] border border-white/10 rounded-2xl p-6 space-y-3">
                            <div className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 text-[#B9F12F] flex items-center justify-center">
                                <Megaphone className="w-5 h-5" />
                            </div>
                            <h4 className="text-sm font-bold text-white">Promote on Social Media</h4>
                            <p className="text-xs text-[#A9BEC7] leading-relaxed">We run targeted promotions across Instagram, YouTube and LinkedIn channels.</p>
                        </div>

                        <div className="bg-[#082733] border border-white/10 rounded-2xl p-6 space-y-3">
                            <div className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 text-[#B9F12F] flex items-center justify-center">
                                <Users className="w-5 h-5" />
                            </div>
                            <h4 className="text-sm font-bold text-white">Collect &amp; Deliver Applications</h4>
                            <p className="text-xs text-[#A9BEC7] leading-relaxed">Receive organized applicant details and verified resume links in an Excel report.</p>
                        </div>
                    </div>
                </div>
            </section>

            {/* FAQ & Boost Your Hiring Section */}
            <section className="py-20 bg-white border-b border-[#E6E2D6]">
                <div className="container mx-auto px-4 sm:px-6 max-w-7xl">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
                        {/* Left: FAQs */}
                        <div className="lg:col-span-7 space-y-6">
                            <div>
                                <span className="inline-block px-3 py-1 rounded-full bg-[#0B3048]/10 text-[#0B3048] text-xs font-bold font-mono uppercase tracking-wider mb-2">
                                    Clear Answers
                                </span>
                                <h2 className="text-2xl sm:text-3xl font-heading font-extrabold text-[#0B2536]">
                                    Frequently Asked Questions
                                </h2>
                                <p className="text-xs sm:text-sm text-[#536775] mt-1">
                                    Find answers to common questions about our job advertising and recruitment marketing services.
                                </p>
                            </div>

                            <div className="space-y-3">
                                {faqs.map((faq, idx) => {
                                    const isOpen = openFaq === idx
                                    return (
                                        <div
                                            key={idx}
                                            className="border border-[#E6E2D6] rounded-2xl overflow-hidden transition-all bg-[#FAF9F6]"
                                        >
                                            <button
                                                onClick={() => setOpenFaq(isOpen ? null : idx)}
                                                className="w-full p-4 sm:p-5 text-left flex items-center justify-between gap-4 font-bold text-xs sm:text-sm text-[#0B2536] hover:bg-white transition-colors"
                                            >
                                                <span>{faq.q}</span>
                                                <ChevronDown
                                                    className={`w-4 h-4 text-[#0B3048] shrink-0 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
                                                />
                                            </button>
                                            {isOpen && (
                                                <div className="p-4 sm:p-5 pt-0 text-xs text-[#536775] leading-relaxed border-t border-[#E6E2D6]/60 bg-white">
                                                    {faq.a}
                                                </div>
                                            )}
                                        </div>
                                    )
                                })}
                            </div>

                            {/* Fair Practice Notice */}
                            <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#E6E2D6] flex items-start gap-3 text-xs text-[#536775]">
                                <ShieldAlert className="w-4 h-4 text-[#0B3048] shrink-0 mt-0.5" />
                                <p className="leading-relaxed">
                                    <strong className="text-[#0B2536]">Fair Practice Disclosure:</strong> Hirezium does not guarantee a specific number of applications or successful hires. Campaign success varies based on market demand, candidate qualifications, and client hiring criteria.
                                </p>
                            </div>
                        </div>

                        {/* Right: Boost Your Hiring Card */}

                        {/* Boost Your Hiring Card */}
                        <div
                            className="lg:col-span-5 relative w-full min-w-0 self-start 
               rounded-3xl overflow-hidden bg-[#061D29] 
               shadow-xl border border-white/10 p-6 sm:p-8 lg:translate-x-6 lg:translate-y-14"
                        >
                            {/* Background Artwork */}
                            <div
                                aria-hidden="true"
                                className="absolute inset-0 pointer-events-none"
                                style={{
                                    backgroundImage:
                                        "url('/assets/service/boost-your-hiring.png')",
                                    backgroundSize: "90% auto",
                                    backgroundPosition: "right 0px top 25px",
                                    backgroundRepeat: "no-repeat",
                                }}
                            />

                            {/* Gradient Overlay for Text Readability */}
                            <div
                                aria-hidden="true"
                                className="absolute inset-0 pointer-events-none"
                                style={{
                                    background: `linear-gradient(
                                    to right,
                                    #061D29 0%,
                                    #061D29 35%,
                                    rgba(6, 29, 41, 0.95) 45%,
                                    rgba(6, 29, 41, 0.65) 55%,
                                    rgba(6, 29, 41, 0.15) 70%,
                                    transparent 85%
                                )`,
                                }}
                            />

                            {/* Card Content */}
                            <div className="relative z-10 w-full sm:max-w-[76%]">

                                {/* Eyebrow Badge */}
                                <div
                                    className="inline-flex items-center gap-2 px-3 py-1 
                       rounded-full bg-white/5 border border-white/10 
                       backdrop-blur-md"
                                >
                                    <span
                                        className="text-[11px] font-bold tracking-wider 
                           text-[#B9F12F] uppercase"
                                    >
                                        Hire Smarter
                                    </span>
                                </div>

                                {/* Heading */}
                                <h3
                                    className="text-xl xl:text-2xl font-heading font-bold 
                       leading-[1.2] tracking-tight text-white 
                       mt-4 mb-5"
                                >
                                    Boost Your Hiring
                                    <br />
                                    with Multi-Channel Reach
                                </h3>

                                {/* Benefits List */}
                                <div className="space-y-2.5">
                                    {[
                                        "Higher job visibility across active feeds",
                                        "Targeted candidate reach in your industry",
                                        "Centralized candidate application capture",
                                        "Organized applicant reports & resume links",
                                    ].map((benefit, index) => (
                                        <div
                                            key={index}
                                            className="flex items-start gap-2.5"
                                        >
                                            <CheckCircle2
                                                className="w-4 h-4 mt-0.5 
                                   text-[#B9F12F] shrink-0"
                                            />

                                            <span
                                                className="text-[13px] text-[#A9BEC7] 
                                   leading-relaxed"
                                            >
                                                {benefit}
                                            </span>
                                        </div>
                                    ))}
                                </div>

                                {/* CTA Button */}
                                <div className="mt-6">
                                    <Link href="/hire-talent">
                                        <Button
                                            className="bg-[#B9F12F] hover:bg-[#CCFF33] 
                               text-[#0B3048] font-bold 
                               px-6 h-12 text-sm rounded-full 
                               shadow-lg shadow-lime/10 
                               transition-all hover:-translate-y-0.5 
                               inline-flex items-center 
                               justify-center gap-2"
                                        >
                                            <span>Advertise Your Job Now</span>

                                            <ArrowUpRight className="w-4 h-4 shrink-0" />
                                        </Button>
                                    </Link>
                                </div>

                            </div>
                        </div>

                    </div>
                </div>
            </section>

            {/* Final CTA Banner */}
            <section className="relative bg-[#061D29] text-white py-16 border-t border-white/10">
                <div className="container mx-auto px-4 sm:px-6 relative z-10 max-w-5xl flex flex-col sm:flex-row items-center justify-between gap-6">
                    <div className="space-y-1 text-center sm:text-left">
                        <h3 className="text-2xl sm:text-3xl font-heading font-extrabold text-white">
                            Ready to Advertise? <span className="text-[#B9F12F]">Request a Quote.</span>
                        </h3>
                        <p className="text-xs sm:text-sm text-[#A9BEC7]">
                            Share your hiring requirements and get a customized advertising plan from our team.
                        </p>
                    </div>

                    <Link href="/hire-talent" className="shrink-0">
                        <Button className="bg-[#B9F12F] hover:bg-[#CCFF33] text-[#0B3048] font-bold px-8 h-12 text-xs sm:text-sm rounded-full shadow-lg shadow-lime/20 flex items-center gap-2">
                            <span>Request a Quote</span>
                            <ArrowUpRight className="w-4 h-4" />
                        </Button>
                    </Link>
                </div>
            </section>

            <Footer />
        </div >
    )
}
