'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Navbar } from '@/components/Navbar'
import { Footer } from '@/components/Footer'
import { Button } from '@/components/ui/button'
import {
    Search,
    ArrowUpRight,
    ArrowRight,
    BriefcaseBusiness,
    Network,
    Users,
    GraduationCap,
    Building2,
    Target,
    Eye,
    Handshake,
    Lightbulb,
    Accessibility,
    ShieldCheck,
    HeartHandshake,
    TrendingUp,
    LayoutDashboard,
    UserRoundCheck,
    ChartNoAxesCombined,
    CheckCircle2,
    Check,
    Sparkles,
    Briefcase,
} from 'lucide-react'

export default function AboutUsPage() {
    return (
        <div className="min-h-screen bg-[#FAF9F6] flex flex-col font-sans selection:bg-[#B9F12F] selection:text-[#061D29]">
            {/* 01. Existing Global Navbar */}
            <Navbar />

            {/* 02. About Us Hero Section */}
            <section id="about-hero" className="relative bg-[#061D29] text-white pt-16 pb-20 md:pt-20 md:pb-24 border-b border-white/10 overflow-hidden">
                {/* Background Asset with Fallback Gradient */}
                <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-cover bg-no-repeat pointer-events-none"
                    style={{
                        backgroundImage: `url('/assets/about-us/about-hero-background.webp')`,
                        backgroundPosition: "calc(50% - 60px) center",
                    }}
                />

                {/* Ambient Glows */}
                <div className="absolute top-0 right-1/4 w-[500px] h-[500px] bg-[#0B3048]/80 rounded-full blur-[120px] pointer-events-none" />
                <div className="absolute top-1/3 right-10 w-[380px] h-[380px] bg-[#B9F12F]/10 rounded-full blur-[140px] pointer-events-none" />
                <div className="absolute -bottom-20 left-10 w-[300px] h-[300px] bg-[#0077B5]/15 rounded-full blur-[100px] pointer-events-none" />

                <div className="container mx-auto px-4 sm:px-6 relative z-10 max-w-7xl">
                    <div className="max-w-3xl space-y-6 text-left">
                        {/* Eyebrow */}
                        <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/5 border border-white/15 backdrop-blur-md">
                            <span className="text-[11px] font-bold tracking-wider text-[#B9F12F] uppercase font-mono">
                                ABOUT HIREZIUM
                            </span>
                        </div>

                        {/* Main Heading */}
                        <h1 className="text-4xl sm:text-5xl lg:text-6xl font-heading font-extrabold tracking-tight leading-[1.1] text-white">
                            Connecting Talent. <br />
                            <span className="text-[#B9F12F]">Creating Opportunities.</span>
                        </h1>

                        {/* Description */}
                        <p className="text-base sm:text-lg text-[#A9BEC7] leading-relaxed max-w-2xl font-normal">
                            Hirezium is a modern digital recruitment platform connecting aspiring professionals with employers. We simplify job discovery, candidate applications and talent outreach through technology and digital innovation.
                        </p>

                        {/* CTA Buttons */}
                        <div className="flex flex-wrap items-center gap-4 pt-2">
                            <Link href="/jobs">
                                <Button
                                    size="lg"
                                    className="bg-[#B9F12F] hover:bg-[#CCFF33] text-[#0B3048] font-bold px-8 h-12 text-sm sm:text-base rounded-full shadow-lg shadow-lime/20 transition-all hover:-translate-y-0.5 flex items-center gap-2.5"
                                >
                                    <Search className="w-4 h-4 stroke-[2.5]" />
                                    <span>Explore Jobs</span>
                                </Button>
                            </Link>

                            <Link href="/hire-talent">
                                <Button
                                    size="lg"
                                    variant="outline"
                                    className="bg-white/5 hover:bg-white/10 text-white border-white/20 px-8 h-12 text-sm sm:text-base font-semibold rounded-full transition-all hover:-translate-y-0.5 backdrop-blur-md flex items-center gap-2"
                                >
                                    <span>Hire Talent</span>
                                    <ArrowUpRight className="w-4 h-4" />
                                </Button>
                            </Link>
                        </div>
                    </div>

                    {/* Bottom Hero Feature Cards */}
                    <div className="mt-16 pt-8 border-t border-white/10 grid grid-cols-1 sm:grid-cols-3 gap-4">
                        {/* 1. Career Opportunities */}
                        <div className="flex items-center gap-3.5 bg-white/5 border border-white/10 rounded-2xl p-4 sm:p-5 backdrop-blur-md hover:bg-white/10 transition-all">
                            <div className="w-10 h-10 rounded-xl bg-[#0B3048] border border-white/10 text-[#B9F12F] flex items-center justify-center shrink-0 shadow-xs">
                                <BriefcaseBusiness className="w-5 h-5 text-[#B9F12F]" />
                            </div>
                            <div>
                                <h3 className="text-sm font-bold text-white tracking-wide">Career Opportunities</h3>
                                <p className="text-xs text-[#A9BEC7]">Centralized job listings & applications</p>
                            </div>
                        </div>

                        {/* 2. Digital Recruitment */}
                        <div className="flex items-center gap-3.5 bg-white/5 border border-white/10 rounded-2xl p-4 sm:p-5 backdrop-blur-md hover:bg-white/10 transition-all">
                            <div className="w-10 h-10 rounded-xl bg-[#0B3048] border border-white/10 text-[#B9F12F] flex items-center justify-center shrink-0 shadow-xs">
                                <Network className="w-5 h-5 text-[#B9F12F]" />
                            </div>
                            <div>
                                <h3 className="text-sm font-bold text-white tracking-wide">Digital Recruitment</h3>
                                <p className="text-xs text-[#A9BEC7]">Multi-channel promotional outreach</p>
                            </div>
                        </div>

                        {/* 3. Talent & Employers */}
                        <div className="flex items-center gap-3.5 bg-white/5 border border-white/10 rounded-2xl p-4 sm:p-5 backdrop-blur-md hover:bg-white/10 transition-all">
                            <div className="w-10 h-10 rounded-xl bg-[#0B3048] border border-white/10 text-[#B9F12F] flex items-center justify-center shrink-0 shadow-xs">
                                <Users className="w-5 h-5 text-[#B9F12F]" />
                            </div>
                            <div>
                                <h3 className="text-sm font-bold text-white tracking-wide">Talent &amp; Employers</h3>
                                <p className="text-xs text-[#A9BEC7]">A connected, two-sided ecosystem</p>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* 03. Who We Are Section */}
            <section id="about-who-we-are" className="py-16 sm:py-20 md:py-24 bg-white border-b border-[#E6E2D6]">
                <div className="container mx-auto px-4 sm:px-6 max-w-7xl">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
                        {/* Left Column (55%): Content */}
                        <div className="lg:col-span-7 space-y-6 text-left">
                            <span className="inline-block px-3.5 py-1 rounded-full bg-[#0B3048]/10 text-[#0B3048] text-xs font-bold font-mono uppercase tracking-wider">
                                GET TO KNOW HIREZIUM
                            </span>

                            <div className="space-y-2">
                                <h2 className="text-3xl sm:text-4xl font-heading font-extrabold text-[#0B2536] tracking-tight">
                                    Who We Are
                                </h2>
                                <h3 className="text-lg sm:text-xl font-heading font-bold text-[#0B3048]">
                                    Bridging the Gap Between Talent and Opportunity
                                </h3>
                            </div>

                            <div className="space-y-4 text-sm sm:text-base text-[#536B7B] leading-relaxed">
                                <p>
                                    Hirezium is a digital recruitment platform built to connect job seekers and employers through a modern, accessible and technology-driven experience.
                                </p>
                                <p>
                                    For candidates, we provide a centralized platform to discover career opportunities, explore job requirements and apply for suitable positions.
                                </p>
                                <p>
                                    For employers and recruitment professionals, we provide digital tools and multi-channel recruitment marketing solutions to increase job visibility, attract potential candidates and streamline application collection.
                                </p>
                                <p className="p-4 rounded-xl bg-[#FAF9F6] border-l-4 border-[#B9F12F] border-y border-r border-[#E6E2D6] font-bold text-[#0B2536]">
                                    Our goal is simple: to make opportunities more accessible for candidates and talent discovery more effective for recruiters.
                                </p>
                            </div>
                        </div>

                        {/* Right Column (45%): Recruitment Ecosystem Illustration */}
                        <div className="lg:col-span-5 flex items-center justify-center lg:translate-y-10 lg:translate-x-10">
                            <div className="w-full max-w-md aspect-[4/3] relative rounded-3xl overflow-hidden border border-[#DDDCD5] shadow-xl bg-[#061D29]">
                                <img
                                    src="/assets/about-us/who-we-are.webp"
                                    alt="Recruitment Ecosystem Illustration"
                                    className="w-full h-full object-contain"
                                />
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* 04. One Platform. Two Perspectives. (NEW SECTION) */}
            <section id="about-two-perspectives" className="py-16 sm:py-20 md:py-24 bg-[#F8F7F3] border-b border-[#E6E2D6]">
                <div className="container mx-auto px-4 sm:px-6 max-w-7xl">
                    <div className="text-center max-w-2xl mx-auto mb-12 sm:mb-16 space-y-2.5">
                        <span className="inline-block px-3.5 py-1 rounded-full bg-[#B9F12F]/25 text-[#0B3048] text-xs font-bold font-mono uppercase tracking-wider">
                            BUILT FOR BOTH SIDES
                        </span>
                        <h2 className="text-3xl sm:text-4xl lg:text-5xl font-heading font-extrabold text-[#0B2536] tracking-tight">
                            One Platform. Endless Possibilities.
                        </h2>
                        <p className="text-sm sm:text-base text-[#536B7B] leading-relaxed">
                            Empowering career journeys and simplifying talent discovery.
                        </p>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 max-w-6xl mx-auto items-stretch">
                        {/* Card 1: For Job Seekers (Premium Light) */}
                        <div className="bg-white border border-[#DDDCD5] rounded-3xl p-8 sm:p-10 shadow-xs hover:shadow-lg transition-all flex flex-col justify-between relative overflow-hidden group">

                            <div className="space-y-6">
                                {/* Icon Container */}
                                <div className="w-14 h-14 rounded-2xl bg-[#0B3048] text-[#B9F12F] flex items-center justify-center shadow-xs">
                                    <GraduationCap className="w-7 h-7 text-[#B9F12F]" />
                                </div>

                                <div className="space-y-1.5">
                                    <h3 className="text-2xl sm:text-3xl font-heading font-extrabold text-[#0B2536]">
                                        For Job Seekers
                                    </h3>
                                    <h4 className="text-base font-bold text-[#0B3048]">
                                        Your Career. Your Next Opportunity.
                                    </h4>
                                    <p className="text-xs sm:text-sm text-[#536B7B] leading-relaxed pt-1">
                                        Take the next step in your professional journey with Hirezium.
                                    </p>
                                </div>

                                {/* Features List */}
                                <ul className="space-y-3 pt-2">
                                    {[
                                        'Discover relevant job opportunities',
                                        'Create your candidate account',
                                        'Explore industries and job roles',
                                        'Apply directly to job openings',
                                        'Connect with potential employers',
                                    ].map((feat, idx) => (
                                        <li key={idx} className="flex items-start gap-3 text-xs sm:text-sm text-[#0B2536] font-medium">
                                            <div className="w-5 h-5 rounded-full bg-[#B9F12F]/25 text-[#0B3048] flex items-center justify-center shrink-0 mt-0.5">
                                                <Check className="w-3.5 h-3.5 stroke-[3]" />
                                            </div>
                                            <span>{feat}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>

                            {/* Card 1 CTA */}
                            <div className="pt-8 mt-6 border-t border-[#E6E2D6]">
                                <Link href="/jobs" className="block w-full">
                                    <Button
                                        size="lg"
                                        className="w-full bg-[#B9F12F] hover:bg-[#CCFF33] text-[#0B3048] font-bold py-3.5 px-6 rounded-full text-sm sm:text-base flex items-center justify-center gap-2 shadow-md hover:-translate-y-0.5 transition-all"
                                    >
                                        <span>Find Your Next Job</span>
                                        <ArrowUpRight className="w-4 h-4" />
                                    </Button>
                                </Link>
                            </div>
                        </div>

                        {/* Card 2: For Employers & Recruiters (Premium Dark Teal) */}
                        <div className="bg-[#061D29] border border-white/10 rounded-3xl p-8 sm:p-10 shadow-xl flex flex-col justify-between text-white relative overflow-hidden group">
                            {/* Subtle top lime aura */}
                            <div className="absolute -top-16 -right-16 w-44 h-44 bg-[#B9F12F]/10 rounded-full blur-2xl pointer-events-none" />

                            <div className="space-y-6 relative z-10">
                                {/* Icon Container */}
                                <div className="w-14 h-14 rounded-2xl bg-white/10 border border-white/15 text-[#B9F12F] flex items-center justify-center shadow-xs">
                                    <Building2 className="w-7 h-7 text-[#B9F12F]" />
                                </div>

                                <div className="space-y-1.5">
                                    <h3 className="text-2xl sm:text-3xl font-heading font-extrabold text-white">
                                        For Employers &amp; Recruiters
                                    </h3>
                                    <h4 className="text-base font-bold text-[#B9F12F]">
                                        Your Hiring. Your Next Great Talent.
                                    </h4>
                                    <p className="text-xs sm:text-sm text-[#A9BEC7] leading-relaxed pt-1">
                                        Expand your recruitment reach and discover potential candidates.
                                    </p>
                                </div>

                                {/* Features List */}
                                <ul className="space-y-3 pt-2">
                                    {[
                                        'Publish and promote job openings',
                                        'Reach active and passive candidates',
                                        'Leverage multiple digital channels',
                                        'Collect candidate applications',
                                        'Receive organized applicant reports',
                                    ].map((feat, idx) => (
                                        <li key={idx} className="flex items-start gap-3 text-xs sm:text-sm text-white/95 font-medium">
                                            <div className="w-5 h-5 rounded-full bg-[#B9F12F] text-[#0B3048] flex items-center justify-center shrink-0 mt-0.5">
                                                <Check className="w-3.5 h-3.5 stroke-[3]" />
                                            </div>
                                            <span>{feat}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>

                            {/* Card 2 CTA */}
                            <div className="pt-8 mt-6 border-t border-white/10 relative z-10">
                                <Link href="/hire-talent" className="block w-full">
                                    <Button
                                        size="lg"
                                        className="w-full bg-[#B9F12F] hover:bg-[#CCFF33] text-[#0B3048] font-bold py-3.5 px-6 rounded-full text-sm sm:text-base flex items-center justify-center gap-2 shadow-md hover:-translate-y-0.5 transition-all"
                                    >
                                        <span>Find Your Next Talent</span>
                                        <ArrowUpRight className="w-4 h-4" />
                                    </Button>
                                </Link>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* 05. Our Mission & Vision */}
            <section id="about-mission-vision" className="py-16 sm:py-20 bg-white border-b border-[#E6E2D6]">
                <div className="container mx-auto px-4 sm:px-6 max-w-7xl">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-6xl mx-auto">
                        {/* Our Mission */}
                        <div className="bg-[#FAF9F6] border border-[#E6E2D6] rounded-3xl p-8 sm:p-10 shadow-xs hover:shadow-md transition-all space-y-5">
                            <div className="w-14 h-14 rounded-2xl bg-[#0B3048] text-[#B9F12F] flex items-center justify-center shadow-xs">
                                <Target className="w-7 h-7 text-[#B9F12F]" />
                            </div>
                            <h3 className="text-2xl sm:text-3xl font-heading font-extrabold text-[#0B2536]">
                                Our Mission
                            </h3>
                            <p className="text-sm sm:text-base text-[#536B7B] leading-relaxed">
                                To empower individuals to discover meaningful career opportunities and help organizations connect with potential talent through accessible, innovative and technology-driven recruitment solutions.
                            </p>
                        </div>

                        {/* Our Vision */}
                        <div className="bg-[#FAF9F6] border border-[#E6E2D6] rounded-3xl p-8 sm:p-10 shadow-xs hover:shadow-md transition-all space-y-5">
                            <div className="w-14 h-14 rounded-2xl bg-[#0B3048] text-[#B9F12F] flex items-center justify-center shadow-xs">
                                <Eye className="w-7 h-7 text-[#B9F12F]" />
                            </div>
                            <h3 className="text-2xl sm:text-3xl font-heading font-extrabold text-[#0B2536]">
                                Our Vision
                            </h3>
                            <p className="text-sm sm:text-base text-[#536B7B] leading-relaxed">
                                To build a trusted digital recruitment ecosystem where talent and opportunities connect seamlessly, enabling individuals to grow their careers and organizations to build stronger teams.
                            </p>
                        </div>
                    </div>
                </div>
            </section>

            {/* 06. Our Core Values (6 Cards with Lucide Icons) */}
            <section id="about-core-values" className="py-16 sm:py-20 md:py-24 bg-[#FAF9F6] border-b border-[#E6E2D6]">
                <div className="container mx-auto px-4 sm:px-6 max-w-7xl">
                    <div className="text-center max-w-2xl mx-auto mb-12 sm:mb-16 space-y-2.5">
                        <span className="inline-block px-3.5 py-1 rounded-full bg-[#B9F12F]/20 text-[#0B3048] text-xs font-bold font-mono uppercase tracking-wider">
                            GUIDING PRINCIPLES
                        </span>
                        <h2 className="text-3xl sm:text-4xl font-heading font-extrabold text-[#0B2536] tracking-tight">
                            Our Core Values
                        </h2>
                        <p className="text-sm sm:text-base text-[#536B7B] leading-relaxed">
                            The principles behind every opportunity and connection we create.
                        </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 max-w-6xl mx-auto">
                        {[
                            {
                                icon: Handshake,
                                title: 'Trust & Transparency',
                                desc: 'We believe in honest communication and transparent recruitment experiences for candidates and employers.',
                            },
                            {
                                icon: Lightbulb,
                                title: 'Innovation',
                                desc: 'We embrace technology and digital innovation to improve how people discover jobs and organizations discover talent.',
                            },
                            {
                                icon: Accessibility,
                                title: 'Accessibility',
                                desc: 'We strive to make career opportunities accessible to job seekers from diverse backgrounds.',
                            },
                            {
                                icon: ShieldCheck,
                                title: 'Data Privacy',
                                desc: 'We prioritize responsible handling of candidate information and employer data.',
                            },
                            {
                                icon: HeartHandshake,
                                title: 'People First',
                                desc: 'We put candidates, recruiters and their needs at the center of our platform.',
                            },
                            {
                                icon: TrendingUp,
                                title: 'Continuous Growth',
                                desc: 'We support professional development, business growth and meaningful career connections.',
                            },
                        ].map((val, idx) => (
                            <div
                                key={idx}
                                className="bg-white border border-[#E6E2D6] rounded-2xl p-6 sm:p-7 shadow-xs hover:border-[#0B3048]/40 hover:shadow-md transition-all flex flex-col space-y-4 group"
                            >
                                <div className="w-12 h-12 rounded-xl bg-[#0B3048] text-[#B9F12F] flex items-center justify-center shrink-0 shadow-xs group-hover:scale-105 transition-transform">
                                    <val.icon className="w-6 h-6 text-[#B9F12F]" />
                                </div>
                                <h3 className="text-base sm:text-lg font-bold text-[#0B2536]">
                                    {val.title}
                                </h3>
                                <p className="text-xs sm:text-sm text-[#536B7B] leading-relaxed">
                                    {val.desc}
                                </p>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* 07. What Makes Hirezium Different? */}
            <section id="about-difference" className="py-16 sm:py-20 md:py-24 bg-[#061D29] text-white border-b border-white/10 relative overflow-hidden">
                <div className="absolute top-1/4 -left-20 w-[450px] h-[450px] bg-[#0B3048]/60 rounded-full blur-[140px] pointer-events-none" />
                <div className="absolute bottom-10 right-10 w-[350px] h-[350px] bg-[#B9F12F]/10 rounded-full blur-[140px] pointer-events-none" />

                <div className="container mx-auto px-4 sm:px-6 max-w-7xl relative z-10">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
                        {/* Left Side: Heading, Description & 4 Platform Feature Cards */}
                        <div className="lg:col-span-7 space-y-6">
                            <span className="inline-block px-3.5 py-1 rounded-full bg-white/5 border border-white/15 text-[11px] font-bold font-mono text-[#B9F12F] uppercase tracking-wider">
                                THE HIREZIUM DIFFERENCE
                            </span>

                            <div className="space-y-3">
                                <h2 className="text-3xl sm:text-4xl font-heading font-extrabold text-white tracking-tight">
                                    More Than a Traditional Job Portal.
                                </h2>
                                <p className="text-sm sm:text-base text-[#A9BEC7] leading-relaxed max-w-xl">
                                    Hirezium brings together job discovery, digital recruitment marketing and centralized candidate applications in one connected platform.
                                </p>
                            </div>

                            {/* 4 Feature Cards Grid */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                                <div className="bg-white/5 border border-white/10 rounded-2xl p-5 sm:p-6 backdrop-blur-sm hover:bg-white/10 transition-all space-y-2.5">
                                    <div className="w-10 h-10 rounded-xl bg-[#0B3048] text-[#B9F12F] flex items-center justify-center">
                                        <LayoutDashboard className="w-5 h-5 text-[#B9F12F]" />
                                    </div>
                                    <h3 className="text-base font-bold text-white">Centralized Job Platform</h3>
                                    <p className="text-xs text-[#A9BEC7] leading-relaxed">
                                        A dedicated destination for discovering jobs and collecting applications.
                                    </p>
                                </div>

                                <div className="bg-white/5 border border-white/10 rounded-2xl p-5 sm:p-6 backdrop-blur-sm hover:bg-white/10 transition-all space-y-2.5">
                                    <div className="w-10 h-10 rounded-xl bg-[#0B3048] text-[#B9F12F] flex items-center justify-center">
                                        <Network className="w-5 h-5 text-[#B9F12F]" />
                                    </div>
                                    <h3 className="text-base font-bold text-white">Multi-Channel Reach</h3>
                                    <p className="text-xs text-[#A9BEC7] leading-relaxed">
                                        Connecting opportunities with audiences beyond traditional job boards.
                                    </p>
                                </div>

                                <div className="bg-white/5 border border-white/10 rounded-2xl p-5 sm:p-6 backdrop-blur-sm hover:bg-white/10 transition-all space-y-2.5">
                                    <div className="w-10 h-10 rounded-xl bg-[#0B3048] text-[#B9F12F] flex items-center justify-center">
                                        <UserRoundCheck className="w-5 h-5 text-[#B9F12F]" />
                                    </div>
                                    <h3 className="text-base font-bold text-white">Candidate-Centric Experience</h3>
                                    <p className="text-xs text-[#A9BEC7] leading-relaxed">
                                        Simple job discovery and direct application experiences.
                                    </p>
                                </div>

                                <div className="bg-white/5 border border-white/10 rounded-2xl p-5 sm:p-6 backdrop-blur-sm hover:bg-white/10 transition-all space-y-2.5">
                                    <div className="w-10 h-10 rounded-xl bg-[#0B3048] text-[#B9F12F] flex items-center justify-center">
                                        <ChartNoAxesCombined className="w-5 h-5 text-[#B9F12F]" />
                                    </div>
                                    <h3 className="text-base font-bold text-white">Organized Recruitment Data</h3>
                                    <p className="text-xs text-[#A9BEC7] leading-relaxed">
                                        Structured applicant information to support recruitment teams.
                                    </p>
                                </div>
                            </div>
                        </div>

                        {/* Right Side: Recruitment Tech Illustration */}
                        <div className="lg:col-span-5 flex items-center justify-center lg:translate-y-24 lg:translate-x-10">
                            <div className="w-full max-w-md aspect-[4/3] relative rounded-3xl overflow-hidden border border-[#DDDCD5] shadow-xl bg-[#061D29]">
                                <img
                                    src="/assets/about-us/hirezium-difference.webp"
                                    alt="Recruitment Ecosystem Illustration"
                                    className="w-full h-full object-contain"
                                />
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* 08. Who We Serve (Two Equal Groups) */}
            <section id="about-who-we-serve" className="py-16 sm:py-20 md:py-24 bg-[#FAF9F6] border-b border-[#E6E2D6]">
                <div className="container mx-auto px-4 sm:px-6 max-w-7xl">
                    <div className="text-center max-w-2xl mx-auto mb-12 sm:mb-16 space-y-2.5">
                        <span className="inline-block px-3.5 py-1 rounded-full bg-[#0B3048]/10 text-[#0B3048] text-xs font-bold font-mono uppercase tracking-wider">
                            OUR COMMUNITY
                        </span>
                        <h2 className="text-3xl sm:text-4xl font-heading font-extrabold text-[#0B2536] tracking-tight">
                            Who We Serve
                        </h2>
                        <p className="text-sm sm:text-base text-[#536B7B] leading-relaxed">
                            Supporting individuals at every career stage and organizations at every stage of growth.
                        </p>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 max-w-6xl mx-auto">
                        {/* Group 1: Candidates & Professionals */}
                        <div className="bg-white border border-[#E6E2D6] rounded-3xl p-8 sm:p-10 shadow-xs hover:shadow-md transition-all flex flex-col justify-between space-y-6">
                            <div className="space-y-6">
                                <div className="flex items-center gap-3.5">
                                    <div className="w-12 h-12 rounded-2xl bg-[#0B3048]/10 text-[#0B3048] flex items-center justify-center">
                                        <Users className="w-6 h-6 text-[#0B3048]" />
                                    </div>
                                    <h3 className="text-xl sm:text-2xl font-heading font-extrabold text-[#0B2536]">
                                        Candidates &amp; Professionals
                                    </h3>
                                </div>

                                <ul className="space-y-3.5">
                                    {[
                                        'Students & Recent Graduates',
                                        'Freshers & Entry-Level Candidates',
                                        'Experienced Professionals',
                                        'Career Switchers',
                                        'Remote & Hybrid Job Seekers',
                                        'Active & Passive Job Seekers',
                                    ].map((item, idx) => (
                                        <li key={idx} className="flex items-center gap-3 text-xs sm:text-sm text-[#0B2536]">
                                            <CheckCircle2 className="w-4 h-4 text-[#0B3048] shrink-0" />
                                            <span>{item}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>

                            <div className="pt-6 border-t border-[#E6E2D6]">
                                <Link
                                    href="/jobs"
                                    className="inline-flex items-center gap-2 text-sm font-bold text-[#0B3048] hover:text-[#0B2536] group"
                                >
                                    <span>Explore Career Opportunities</span>
                                    <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                                </Link>
                            </div>
                        </div>

                        {/* Group 2: Employers & Recruiters */}
                        <div className="bg-white border border-[#E6E2D6] rounded-3xl p-8 sm:p-10 shadow-xs hover:shadow-md transition-all flex flex-col justify-between space-y-6">
                            <div className="space-y-6">
                                <div className="flex items-center gap-3.5">
                                    <div className="w-12 h-12 rounded-2xl bg-[#0B3048]/10 text-[#0B3048] flex items-center justify-center">
                                        <Building2 className="w-6 h-6 text-[#0B3048]" />
                                    </div>
                                    <h3 className="text-xl sm:text-2xl font-heading font-extrabold text-[#0B2536]">
                                        Employers &amp; Recruiters
                                    </h3>
                                </div>

                                <ul className="space-y-3.5">
                                    {[
                                        'Startups & Growing Businesses',
                                        'Small & Medium Enterprises',
                                        'Corporate HR Teams',
                                        'Staffing & Recruitment Agencies',
                                        'Large Enterprises',
                                        'Industry-Specific Recruiters',
                                    ].map((item, idx) => (
                                        <li key={idx} className="flex items-center gap-3 text-xs sm:text-sm text-[#0B2536]">
                                            <CheckCircle2 className="w-4 h-4 text-[#0B3048] shrink-0" />
                                            <span>{item}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>

                            <div className="pt-6 border-t border-[#E6E2D6]">
                                <Link
                                    href="/hire-talent"
                                    className="inline-flex items-center gap-2 text-sm font-bold text-[#0B3048] hover:text-[#0B2536] group"
                                >
                                    <span>Partner With Hirezium</span>
                                    <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                                </Link>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* 09. Final Dual Call-to-Action Section */}
            <section id="about-cta" className="relative bg-[#061D29] text-white py-16 sm:py-20 md:py-10 border-t border-white/10 overflow-hidden">
                {/* CTA Background Asset with Graceful Fallback */}
                <div
                    className="absolute inset-0 bg-cover bg-center bg-no-repeat pointer-events-none opacity-30 mix-blend-screen"
                    style={{ backgroundImage: `url('/assets/about-us/about-cta-background.webp')` }}
                />

                {/* Ambient Glows */}
                <div className="absolute top-0 right-1/4 w-[400px] h-[400px] bg-[#0B3048]/60 rounded-full blur-[100px] pointer-events-none" />
                <div className="absolute bottom-0 left-1/3 w-[350px] h-[350px] bg-[#B9F12F]/10 rounded-full blur-[120px] pointer-events-none" />

                <div className="container mx-auto px-4 sm:px-6 relative z-10 max-w-4xl text-center space-y-6">
                    <span className="inline-block px-3.5 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-bold font-mono text-[#B9F12F] uppercase tracking-wider backdrop-blur-md">
                        YOUR NEXT CHAPTER STARTS HERE
                    </span>

                    <h2 className="text-3xl sm:text-4xl lg:text-5xl font-heading font-extrabold tracking-relaxed text-white max-w-2xl mx-auto leading-relaxed lg:whitespace-nowrap">
                        Great Talent. Great Opportunities. <br />
                        <span className="block mt-2 text-[#B9F12F]">Better Connections.</span>
                    </h2>

                    <p className="text-sm sm:text-base text-[#A9BEC7] max-w-xl mx-auto leading-relaxed">
                        Whether you&apos;re looking for your next career opportunity or searching for talent to grow your team, Hirezium is here to connect you.
                    </p>

                    <div className="flex flex-wrap items-center justify-center gap-4 pt-3">
                        <Link href="/jobs">
                            <Button
                                size="lg"
                                className="bg-[#B9F12F] hover:bg-[#CCFF33] text-[#0B3048] font-bold px-8 h-12 text-sm sm:text-base rounded-full shadow-lg shadow-lime/20 transition-all hover:-translate-y-0.5 flex items-center gap-2"
                            >
                                <span>Explore Jobs</span>
                                <ArrowUpRight className="w-4 h-4" />
                            </Button>
                        </Link>

                        <Link href="/hire-talent">
                            <Button
                                size="lg"
                                variant="outline"
                                className="bg-white/5 hover:bg-white/10 text-white border-white/20 px-8 h-12 text-sm sm:text-base font-semibold rounded-full transition-all hover:-translate-y-0.5 backdrop-blur-md flex items-center gap-2"
                            >
                                <span>Hire Talent</span>
                                <ArrowUpRight className="w-4 h-4" />
                            </Button>
                        </Link>
                    </div>
                </div>
            </section>

            {/* 10. Existing Global Footer */}
            <Footer />
        </div>
    )
}
