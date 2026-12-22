'use client'

import { motion } from 'framer-motion'
import { DURATION, EASE_OUT } from '@/lib/motion-variants'

interface AnimatedCardProps {
    children: React.ReactNode
    className?: string
    interactive?: boolean
    onClick?: () => void
}

export function AnimatedCard({
    children,
    className = '',
    interactive = true,
    onClick,
}: AnimatedCardProps) {
    return (
        <motion.div
            onClick={onClick}
            whileHover={interactive ? { y: -3 } : undefined}
            whileTap={interactive ? { scale: 0.99 } : undefined}
            transition={{ duration: DURATION.fast, ease: EASE_OUT }}
            className={`${interactive ? 'cursor-pointer' : ''} ${className}`}
        >
            {children}
        </motion.div>
    )
}
