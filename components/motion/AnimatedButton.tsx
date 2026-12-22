'use client'

import { motion, type HTMLMotionProps } from 'framer-motion'
import { DURATION, EASE_OUT } from '@/lib/motion-variants'

export function AnimatedButton({
    children,
    className = '',
    disabled,
    ...props
}: HTMLMotionProps<'button'>) {
    return (
        <motion.button
            disabled={disabled}
            whileTap={disabled ? undefined : { scale: 0.98 }}
            transition={{ duration: DURATION.fast, ease: EASE_OUT }}
            className={className}
            {...props}
        >
            {children}
        </motion.button>
    )
}
