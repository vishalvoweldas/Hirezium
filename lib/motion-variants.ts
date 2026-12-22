import type { Variants, Transition } from 'framer-motion'

export const EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1]

export const DURATION = {
    fast: 0.16,
    base: 0.22,
    section: 0.34,
} as const

export const defaultTransition: Transition = {
    duration: DURATION.base,
    ease: EASE_OUT,
}

export const sectionTransition: Transition = {
    duration: DURATION.section,
    ease: EASE_OUT,
}

export const pageVariants: Variants = {
    initial: { opacity: 0, y: 6 },
    animate: {
        opacity: 1,
        y: 0,
        transition: { duration: DURATION.base, ease: EASE_OUT },
    },
    exit: {
        opacity: 0,
        transition: { duration: DURATION.fast, ease: EASE_OUT },
    },
}

export const fadeInUp: Variants = {
    hidden: { opacity: 0, y: 12 },
    visible: {
        opacity: 1,
        y: 0,
        transition: sectionTransition,
    },
}

export const fadeIn: Variants = {
    hidden: { opacity: 0 },
    visible: {
        opacity: 1,
        transition: { duration: DURATION.base, ease: EASE_OUT },
    },
}

export const staggerContainer: Variants = {
    hidden: {},
    visible: {
        transition: {
            staggerChildren: 0.05,
        },
    },
}

export const staggerItem: Variants = {
    hidden: { opacity: 0, y: 10 },
    visible: {
        opacity: 1,
        y: 0,
        transition: { duration: DURATION.base, ease: EASE_OUT },
    },
}

export const modalOverlayVariants: Variants = {
    hidden: { opacity: 0 },
    visible: { opacity: 1, transition: { duration: DURATION.fast } },
    exit: { opacity: 0, transition: { duration: DURATION.fast } },
}

export const modalContentVariants: Variants = {
    hidden: { opacity: 0, scale: 0.97, y: 8 },
    visible: {
        opacity: 1,
        scale: 1,
        y: 0,
        transition: { duration: DURATION.base, ease: EASE_OUT },
    },
    exit: {
        opacity: 0,
        scale: 0.98,
        y: 4,
        transition: { duration: DURATION.fast, ease: EASE_OUT },
    },
}
