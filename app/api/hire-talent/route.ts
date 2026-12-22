import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { sendClientEnquiryConfirmationEmail, sendAdminNewEnquiryAlertEmail } from '@/lib/email'
import crypto from 'crypto'

export async function POST(request: NextRequest) {
    try {
        const body = await request.json()

        const {
            contactPerson,
            companyName,
            designation,
            email,
            phone,
            whatsapp,
            companyWebsite,
            location,
            organizationType,
            preferredChannels = [],
            campaignStartDate,
            campaignDuration,
            budget,
            hiringUrgency,
            campaignType,
            additionalRequirements,
            isConfidential = false,
            privacyConsent = true,
            jobRoles = [],
        } = body

        // Basic validation
        if (!contactPerson || !companyName || !email || !phone || !organizationType) {
            return NextResponse.json(
                { error: 'Contact person, company name, email, phone, and organization type are required.' },
                { status: 400 }
            )
        }

        if (!privacyConsent) {
            return NextResponse.json(
                { error: 'You must agree to the privacy policy to submit hiring requirements.' },
                { status: 400 }
            )
        }

        if (!Array.isArray(jobRoles) || jobRoles.length === 0) {
            return NextResponse.json(
                { error: 'Please provide at least one job role requirement.' },
                { status: 400 }
            )
        }

        // Generate unique collision-free reference ID
        const year = new Date().getFullYear()
        const randomNum = crypto.randomInt(100000, 999999)
        const referenceId = `HZ-${year}-${randomNum}`

        // Create ClientEnquiry and nested EnquiryJobRole items in database
        const enquiry = await prisma.clientEnquiry.create({
            data: {
                referenceId,
                contactPerson: contactPerson.trim(),
                companyName: companyName.trim(),
                designation: designation?.trim() || '',
                email: email.trim().toLowerCase(),
                phone: phone.trim(),
                whatsapp: whatsapp?.trim() || null,
                companyWebsite: companyWebsite?.trim() || null,
                location: location?.trim() || null,
                organizationType,
                preferredChannels,
                campaignStartDate: campaignStartDate ? new Date(campaignStartDate) : null,
                campaignDuration: campaignDuration || null,
                budget: budget || null,
                hiringUrgency: hiringUrgency || null,
                campaignType: campaignType || (jobRoles.length > 1 ? 'Multiple Job Campaign' : 'Single Job Campaign'),
                additionalRequirements: additionalRequirements || null,
                isConfidential: Boolean(isConfidential),
                privacyConsent: Boolean(privacyConsent),
                jobRoles: {
                    create: jobRoles.map((role: any) => ({
                        jobTitle: role.jobTitle?.trim() || 'Untitled Role',
                        vacancies: Number(role.vacancies) || 1,
                        industry: role.industry || null,
                        location: role.location || null,
                        employmentType: role.employmentType || 'FULL_TIME',
                        workMode: role.workMode || 'ON_SITE',
                        minExperience: role.minExperience !== undefined && role.minExperience !== '' ? Number(role.minExperience) : null,
                        maxExperience: role.maxExperience !== undefined && role.maxExperience !== '' ? Number(role.maxExperience) : null,
                        qualification: role.qualification || null,
                        skills: Array.isArray(role.skills)
                            ? role.skills
                            : (role.skills ? role.skills.split(',').map((s: string) => s.trim()).filter(Boolean) : []),
                        salaryRange: role.salaryRange || null,
                        eligibility: role.eligibility || null,
                        description: role.description || '',
                        deadline: role.deadline ? new Date(role.deadline) : null,
                        expectedJoiningDate: role.expectedJoiningDate ? new Date(role.expectedJoiningDate) : null,
                        additionalRequirements: role.additionalRequirements || null,
                        jdFileUrl: role.jdFileUrl || null,
                    })),
                },
            },
            include: {
                jobRoles: true,
            },
        })

        // Send notifications via centralized outbox (never fails DB storage)
        const roleTitles = enquiry.jobRoles.map((r) => r.jobTitle)
        let clientEmailSent = false
        let adminEmailSent = false

        try {
            const clientRes = await sendClientEnquiryConfirmationEmail(
                enquiry.email,
                enquiry.contactPerson,
                enquiry.referenceId,
                enquiry.companyName,
                enquiry.jobRoles.length,
                enquiry.id
            )
            clientEmailSent = clientRes.accepted
        } catch (emailErr) {
            console.error('Failed to send confirmation email to client:', emailErr)
        }

        try {
            const adminRes = await sendAdminNewEnquiryAlertEmail(
                enquiry.referenceId,
                enquiry.companyName,
                enquiry.contactPerson,
                enquiry.email,
                enquiry.phone,
                roleTitles,
                preferredChannels,
                enquiry.id
            )
            adminEmailSent = adminRes.accepted
        } catch (adminEmailErr) {
            console.error('Failed to send alert email to admin:', adminEmailErr)
        }

        return NextResponse.json(
            {
                success: true,
                referenceId: enquiry.referenceId,
                emailSent: clientEmailSent,
                adminNotified: adminEmailSent,
                message: 'Thank you for your interest in Hirezium. Your job advertising requirements have been received. Our team will review your requirements and contact you to discuss campaign options and pricing.',
            },
            { status: 201 }
        )
    } catch (error: any) {
        console.error('Submit hiring requirements error:', error)
        return NextResponse.json(
            { error: error.message || 'Failed to submit requirements. Please try again.' },
            { status: 500 }
        )
    }
}
