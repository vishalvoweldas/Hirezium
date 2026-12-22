'use client'

import { useEffect } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { modalOverlayVariants, modalContentVariants } from '@/lib/motion-variants'

interface AnimatedModalProps {
    open: boolean
    onClose: () => void
    children: React.ReactNode
    className?: string
}

export function AnimatedModal({ open, onClose, children, className = '' }: AnimatedModalProps) {
    useEffect(() => {
        if (!open) return
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose()
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
    }, [open, onClose])

    return (
        <AnimatePresence>
            {open && (
                <motion.div
                    initial="hidden"
                    animate="visible"
                    exit="exit"
                    variants={modalOverlayVariants}
                    onClick={onClose}
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]"
                >
                    <motion.div
                        variants={modalContentVariants}
                        onClick={(e) => e.stopPropagation()}
                        role="dialog"
                        aria-modal="true"
                        className={`w-full max-w-lg max-h-[90vh] overflow-y-auto bg-white rounded-2xl border border-[#E6E2D6] shadow-2xl ${className}`}
                    >
                        {children}
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>
    )
}
