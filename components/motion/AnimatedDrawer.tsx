'use client'

import { useEffect } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { DURATION, EASE_OUT } from '@/lib/motion-variants'

interface AnimatedDrawerProps {
    open: boolean
    onClose: () => void
    side?: 'left' | 'right'
    children: React.ReactNode
    className?: string
}

export function AnimatedDrawer({
    open,
    onClose,
    side = 'right',
    children,
    className = '',
}: AnimatedDrawerProps) {
    useEffect(() => {
        if (!open) return
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose()
        }
        const prevOverflow = document.body.style.overflow
        document.body.style.overflow = 'hidden'
        window.addEventListener('keydown', onKey)
        return () => {
            document.body.style.overflow = prevOverflow
            window.removeEventListener('keydown', onKey)
        }
    }, [open, onClose])

    const offsetX = side === 'left' ? '-100%' : '100%'

    return (
        <AnimatePresence>
            {open && (
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: DURATION.fast }}
                    onClick={onClose}
                    className="fixed inset-0 z-50 bg-black/45 flex"
                    style={{ justifyContent: side === 'left' ? 'flex-start' : 'flex-end' }}
                >
                    <motion.div
                        initial={{ x: offsetX }}
                        animate={{ x: 0 }}
                        exit={{ x: offsetX }}
                        transition={{ duration: DURATION.base, ease: EASE_OUT }}
                        onClick={(e) => e.stopPropagation()}
                        role="dialog"
                        aria-modal="true"
                        className={`h-full w-full max-w-sm bg-white shadow-2xl overflow-y-auto ${className}`}
                    >
                        {children}
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>
    )
}
