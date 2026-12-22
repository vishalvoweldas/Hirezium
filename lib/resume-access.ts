import { prisma } from '@/lib/prisma'
import { UserRole } from '@prisma/client'
import { extractCloudinaryPublicId } from '@/lib/cloudinary'

const ALLOWED_RESUME_PREFIXES = ['hirezium/resumes/', 'hireflow/resumes/']

/**
 * Validates that a resume publicId is safe (no traversal, within expected folders).
 */
export function isValidResumePublicId(publicId: string): boolean {
    if (!publicId || publicId.includes('..') || publicId.includes('\\')) {
        return false
    }
    const lower = publicId.toLowerCase()
    return ALLOWED_RESUME_PREFIXES.some((prefix) => lower.startsWith(prefix))
}

/**
 * Checks whether an authenticated user is authorized to access a given resume identifier.
 *
 * - ADMIN: allowed for any valid resume in CandidateProfile, Application, or ExternalCandidate.
 * - RECRUITER: allowed ONLY for resumes belonging to applicants of jobs owned by this recruiter.
 *   Arbitrary registered candidate resumes and ExternalCandidate resumes are denied.
 * - CANDIDATE: allowed ONLY for their own CandidateProfile or own Application resumes.
 */
export async function canUserAccessResume(
    userId: string,
    role: UserRole,
    rawFileParam: string
): Promise<{ allowed: boolean; publicId: string | null; extension: string }> {
    const extracted = extractCloudinaryPublicId(rawFileParam)
    if (!extracted || !isValidResumePublicId(extracted.publicId)) {
        return { allowed: false, publicId: null, extension: 'pdf' }
    }

    const { publicId, extension } = extracted

    if (role === UserRole.ADMIN) {
        return { allowed: true, publicId, extension }
    }

    const matchConditions = [
        { resumePublicId: publicId },
        { resumeUrl: { contains: publicId } },
    ]

    if (role === UserRole.CANDIDATE) {
        const ownProfile = await prisma.candidateProfile.findFirst({
            where: {
                userId,
                OR: matchConditions,
            },
            select: { id: true },
        })
        if (ownProfile) {
            return { allowed: true, publicId, extension }
        }

        const ownApplication = await prisma.application.findFirst({
            where: {
                candidateId: userId,
                OR: matchConditions,
            },
            select: { id: true },
        })
        return { allowed: !!ownApplication, publicId, extension }
    }

    if (role === UserRole.RECRUITER) {
        // Strictly scoped to applications on jobs owned by this recruiter.
        // Recruiters cannot access arbitrary registered CandidateProfiles or ExternalCandidates.
        const jobApplication = await prisma.application.findFirst({
            where: {
                job: { recruiterId: userId },
                OR: [
                    ...matchConditions,
                    {
                        candidate: {
                            candidateProfile: {
                                OR: matchConditions,
                            },
                        },
                    },
                ],
            },
            select: { id: true },
        })
        return { allowed: !!jobApplication, publicId, extension }
    }

    return { allowed: false, publicId, extension }
}
