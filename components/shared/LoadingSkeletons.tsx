import React from 'react'
import { Skeleton } from '@/components/ui/skeleton'

export function JobCardSkeletonGrid({ count = 6 }: { count?: number }) {
    return (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {Array.from({ length: count }).map((_, idx) => (
                <div key={idx} className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
                    <div className="space-y-2">
                        <Skeleton className="h-5 w-3/4" />
                        <Skeleton className="h-4 w-1/2" />
                    </div>
                    <div className="flex gap-2">
                        <Skeleton className="h-6 w-20" />
                        <Skeleton className="h-6 w-20" />
                        <Skeleton className="h-6 w-20" />
                    </div>
                    <Skeleton className="h-10 w-full" />
                    <Skeleton className="h-11 w-full rounded-lg" />
                </div>
            ))}
        </div>
    )
}

export function EmptyState({
    icon,
    title,
    description,
    action,
}: {
    icon?: React.ReactNode
    title: string
    description: string
    action?: React.ReactNode
}) {
    return (
        <div className="bg-white rounded-xl border border-slate-200 p-8 sm:p-10 text-center max-w-lg mx-auto">
            {icon && <div className="mx-auto mb-4 flex justify-center text-slate-400">{icon}</div>}
            <h3 className="text-lg font-bold text-[#061D29] mb-2">{title}</h3>
            <p className="text-sm text-slate-600 mb-6">{description}</p>
            {action}
        </div>
    )
}
