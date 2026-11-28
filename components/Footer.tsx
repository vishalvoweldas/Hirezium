'use client'

import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { BrandLogo } from '@/components/BrandLogo'

export function Footer() {
    return (
        <footer className="bg-[#061D29] text-[#F2F0E9] border-t border-white/10 relative overflow-hidden">
            {/* Ambient Background Glow */}
            <div className="absolute top-0 right-1/4 w-96 h-96 bg-[#0B3048]/40 rounded-full blur-3xl pointer-events-none" />
            <div className="absolute bottom-0 left-1/4 w-80 h-80 bg-[#B9F12F]/5 rounded-full blur-3xl pointer-events-none" />

            {/* Main Links */}
            <div className="container mx-auto px-4 sm:px-6 pt-12 pb-8 relative z-10">
                <div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-12 mb-8">
                    {/* Brand Column */}
                    <div className="md:col-span-4 space-y-3.5">
                        <BrandLogo taglineOnMobile={true} />
                        <p className="text-xs text-[#A9BEC7] leading-relaxed max-w-sm">
                            Connecting employers with potential candidates through digital job advertising and social media recruitment marketing.
                        </p>
                        <div className="pt-1">
                            <span className="text-[11px] font-bold text-[#B9F12F] uppercase tracking-wider block mb-2">
                                CONNECT WITH US
                            </span>
                            <div className="flex gap-2">
                                {/* YouTube */}
                                <a
                                    href="https://youtube.com/@hirezium?si=4S8Gza6YAvI3SgIu"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="w-8 h-8 rounded-full bg-white/5 border border-white/10 hover:border-[#B9F12F] hover:bg-[#B9F12F] hover:text-[#0B3048] flex items-center justify-center transition-all text-white"
                                    aria-label="YouTube"
                                >
                                    <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                                        <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
                                    </svg>
                                </a>
                                {/* Instagram */}
                                <a
                                    href="https://www.instagram.com/hirezium?igsh=aW95Z2p0NDFqaDRv"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="w-8 h-8 rounded-full bg-white/5 border border-white/10 hover:border-[#B9F12F] hover:bg-[#B9F12F] hover:text-[#0B3048] flex items-center justify-center transition-all text-white"
                                    aria-label="Instagram"
                                >
                                    <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                                        <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
                                    </svg>
                                </a>
                                {/* LinkedIn */}
                                <a
                                    href="https://www.linkedin.com/in/veeresh-voweldas-711945267"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="w-8 h-8 rounded-full bg-white/5 border border-white/10 hover:border-[#B9F12F] hover:bg-[#B9F12F] hover:text-[#0B3048] flex items-center justify-center transition-all text-white"
                                    aria-label="LinkedIn"
                                >
                                    <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                                        <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
                                    </svg>
                                </a>
                            </div>
                        </div>
                    </div>

                    {/* Column 2: For Employers & Agencies */}
                    <div className="md:col-span-3">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-[#B9F12F] mb-3.5 font-mono">
                            FOR EMPLOYERS &amp; AGENCIES
                        </h4>
                        <ul className="space-y-2 text-xs text-[#A9BEC7]">
                            <li>
                                <Link href="/hire-talent" className="hover:text-[#B9F12F] transition-colors flex items-center gap-2 font-semibold text-white">
                                    <span className="w-1.5 h-1.5 rounded-full bg-[#B9F12F]"></span>
                                    Hire Talent / Request Quote
                                </Link>
                            </li>
                            <li>
                                <Link href="/services#job-posting" className="hover:text-white transition-colors">
                                    Job Posting &amp; Advertising
                                </Link>
                            </li>
                            <li>
                                <Link href="/services#social-media" className="hover:text-white transition-colors">
                                    Social Media Promotion
                                </Link>
                            </li>
                            <li>
                                <Link href="/services#video-promotions" className="hover:text-white transition-colors">
                                    Job Reels &amp; Video Promotion
                                </Link>
                            </li>
                            <li>
                                <Link href="/services#applicant-data" className="hover:text-white transition-colors">
                                    Excel Applicant Reports
                                </Link>
                            </li>
                            <li>
                                <Link href="/services#advertising-partnerships" className="hover:text-white transition-colors">
                                    Recruitment Partnerships
                                </Link>
                            </li>
                        </ul>
                    </div>

                    {/* Column 3: For Job Seekers */}
                    <div className="md:col-span-2">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-[#B9F12F] mb-3.5 font-mono">
                            FOR JOB SEEKERS
                        </h4>
                        <ul className="space-y-2 text-xs text-[#A9BEC7]">
                            <li>
                                <Link href="/jobs" className="hover:text-white transition-colors">
                                    Browse Active Jobs
                                </Link>
                            </li>
                            <li>
                                <Link href="/auth/signup" className="hover:text-white transition-colors">
                                    Create Candidate Account
                                </Link>
                            </li>
                            <li>
                                <Link href="/auth/login" className="hover:text-white transition-colors">
                                    Login to Dashboard
                                </Link>
                            </li>
                            <li>
                                <Link href="/contact-us" className="hover:text-white transition-colors">
                                    Candidate Support
                                </Link>
                            </li>
                        </ul>
                    </div>

                    {/* Column 4: Company */}
                    <div className="md:col-span-3">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-[#B9F12F] mb-3.5 font-mono">
                            COMPANY
                        </h4>
                        <ul className="space-y-2 text-xs text-[#A9BEC7]">
                            <li>
                                <Link href="/about-us" className="hover:text-white transition-colors">
                                    About Us
                                </Link>
                            </li>
                            <li>
                                <Link href="/services" className="hover:text-white transition-colors">
                                    Our Services &amp; FAQs
                                </Link>
                            </li>
                            <li>
                                <Link href="/contact-us" className="hover:text-white transition-colors">
                                    Contact &amp; Enquiries
                                </Link>
                            </li>
                            <li>
                                <Link href="/hire-talent" className="hover:text-white transition-colors">
                                    Submit Hiring Requirement
                                </Link>
                            </li>
                        </ul>
                    </div>
                </div>

                {/* Transparency Notice & Bottom Copyright */}
                <div className="pt-6 border-t border-white/10 space-y-4">
                    <p className="text-[11px] text-[#A9BEC7]/80 leading-relaxed max-w-5xl">
                        <strong className="text-white font-semibold">Business Model Notice:</strong> Hirezium is a digital job advertising, recruitment marketing and candidate application generation platform. We assist employers, recruitment agencies and HR professionals by promoting their job openings across digital channels (portal, Instagram, YouTube and LinkedIn) and delivering organized candidate applications. Hirezium is not a placement agency and does not guarantee candidate selection, interview scheduling or placement outcomes. Screening, interviews, selection and hiring decisions are conducted independently by the client.
                    </p>

                    <div className="flex flex-col sm:flex-row items-center justify-between gap-2 pt-2 text-[11px] text-[#A9BEC7]">
                        <p>&copy; {new Date().getFullYear()} Hirezium. All rights reserved.</p>
                        <p className="font-medium text-[#B9F12F]">Where Talent Meets Opportunity.</p>
                    </div>
                </div>
            </div>
        </footer>
    )
}
