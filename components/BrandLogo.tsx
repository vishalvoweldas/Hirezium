'use client'

import React from 'react'
import Link from 'next/link'

export interface BrandLogoProps {
    /** Color scheme variant */
    theme?: 'dark' | 'light'
    /** Whether to display the official brand tagline */
    showTagline?: boolean
    /** Whether tagline is visible on mobile (<sm screens). Default false to prevent mobile header congestion */
    taglineOnMobile?: boolean
    /** Sizing variant */
    size?: 'sm' | 'default' | 'lg'
    /** Optional badge or suffix text (e.g. "Admin") */
    suffix?: string
    /** Navigation destination. Set to null or false to render as a non-clickable container */
    href?: string | null
    /** Optional extra className for the container */
    className?: string
}

export function BrandLogo({
    theme = 'dark',
    showTagline = true,
    taglineOnMobile = false,
    size = 'default',
    suffix,
    href = '/',
    className = '',
}: BrandLogoProps) {
    // Sizing presets
    const sizeConfig = {
        sm: {
            logo: 'w-7 h-7 sm:w-8 sm:h-8',
            brand: 'text-base sm:text-lg',
            tagline: 'text-[9px] sm:text-[10px] mt-0.5',
            gap: 'gap-2',
        },
        default: {
            logo: 'w-9 h-9 sm:w-12 sm:h-12', // Mobile 36px, Desktop 48px
            brand: 'text-xl sm:text-2xl',     // Mobile 20px, Desktop 24px
            tagline: 'text-[10px] sm:text-[12px] mt-1', // Mobile 10px, Desktop 12px
            gap: 'gap-3',
        },
        lg: {
            logo: 'w-12 h-12 sm:w-16 sm:h-16',
            brand: 'text-2xl sm:text-3xl',
            tagline: 'text-xs sm:text-sm mt-1',
            gap: 'gap-3.5',
        },
    }[size]

    // Color presets
    const brandColor = theme === 'dark' ? 'text-white' : 'text-[#0B2536]'
    const taglineColor = theme === 'dark' ? 'text-[#A9BEC7]' : 'text-[#536B7B]'

    const content = (
        <div className={`inline-flex items-center ${sizeConfig.gap} shrink-0 text-left select-none ${className}`}>
            {/* Original Hirezium Orange Logo */}
            <img
                src="/icon-transparent.png"
                alt="Hirezium Logo"
                className={`${sizeConfig.logo} object-contain shrink-0 transition-transform duration-200 group-hover:scale-105`}
            />

            {/* Brand Name & Official Tagline Container */}
            <div className="flex flex-col justify-center text-left">
                <div className="flex items-center gap-2">
                    <span
                        className={`${sizeConfig.brand} font-heading font-extrabold tracking-tight leading-none ${brandColor}`}
                    >
                        Hirezium
                    </span>
                    {suffix && (
                        <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#B9F12F]/20 text-[#B9F12F] border border-[#B9F12F]/30 leading-none">
                            {suffix}
                        </span>
                    )}
                </div>

                {showTagline && (
                    <span
                        className={`${sizeConfig.tagline} font-medium leading-tight whitespace-nowrap ${taglineColor} ${
                            taglineOnMobile ? 'block' : 'hidden sm:block'
                        }`}
                    >
                        Where Talent Meets Opportunity.
                    </span>
                )}
            </div>
        </div>
    )

    if (href) {
        return (
            <Link
                href={href}
                className="group focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B9F12F] rounded-lg transition-opacity hover:opacity-95"
            >
                {content}
            </Link>
        )
    }

    return content
}

export default BrandLogo
