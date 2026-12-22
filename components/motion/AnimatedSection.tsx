'use client'

import { motion } from 'framer-motion'
import { fadeInUp } from '@/lib/motion-variants'

interface AnimatedSectionProps {
    children: React.ReactNode
    className?: string
    delay?: number
}

export function AnimatedSection({ children, className, delay = 0 }: AnimatedSectionProps) {
    return (
        <motion.section
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.12 }}
            variants={fadeInUp}
            transition={{ delay }}
            className={className}
        >
            {children}
        </motion.section>
    )
}
