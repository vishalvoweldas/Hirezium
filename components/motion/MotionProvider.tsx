'use client'

import { MotionConfig } from 'framer-motion'

/**
 * Global Framer Motion configuration respecting OS `prefers-reduced-motion: reduce`.
 * Mounted in RootLayout so all routes automatically honor accessibility preferences.
 */
export function MotionProvider({ children }: { children: React.ReactNode }) {
    return <MotionConfig reducedMotion="user">{children}</MotionConfig>
}
