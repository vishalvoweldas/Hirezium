import type { Metadata } from 'next'
import { prisma } from '@/lib/prisma'
import { getAppUrl } from '@/lib/email-config'

export async function generateMetadata({
    params,
}: {
    params: Promise<{ id: string }>
}): Promise<Metadata> {
    try {
        const { id } = await params
        const job = await prisma.job.findUnique({
            where: { id },
            include: {
                recruiter: { include: { recruiterProfile: true } },
            },
        })

        if (!job) {
            return {
                title: 'Job Opening | Hirezium',
                description: 'Explore career opportunities on Hirezium.',
            }
        }

        const companyName = job.recruiter?.recruiterProfile?.companyName || 'Hirezium Partner'
        const title = `${job.title} at ${companyName} (${job.location})`
        const description = `${job.jobType.replace('_', ' ')} • ${job.workMode.replace('_', '-')} • ${job.experience} experience. Apply now on Hirezium.`
        const url = `${getAppUrl()}/jobs/${job.id}`

        return {
            title,
            description,
            openGraph: {
                title,
                description,
                url,
                siteName: 'Hirezium',
                type: 'website',
            },
            twitter: {
                card: 'summary_large_image',
                title,
                description,
            },
        }
    } catch {
        return {
            title: 'Job Details | Hirezium',
        }
    }
}

export default function JobDetailsLayout({
    children,
}: {
    children: React.ReactNode
}) {
    return children
}
