'use client'

import { motion } from 'framer-motion'
import { pageVariants } from '@/lib/motion-variants'

interface AnimatedPageProps {
    children: React.ReactNode
    className?: string
}

export function AnimatedPage({ children, className }: AnimatedPageProps) {
    return (
        <motion.div
            initial="initial"
            animate="animate"
            variants={pageVariants}
            className={className}
        >
            {children}
        </motion.div>
    )
}
