import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { sendContactEnquiryEmails } from '@/lib/email'
import { z } from 'zod'
import crypto from 'crypto'

const contactSchema = z.object({
    name: z.string().trim().min(1, 'Name is required'),
    email: z.string().trim().email('Valid email is required'),
    phone: z.string().optional().nullable(),
    companyName: z.string().optional().nullable(),
    category: z.string().trim().min(1, 'Category is required'),
    message: z.string().trim().min(1, 'Message is required'),
})

export async function POST(request: NextRequest) {
    try {
        const body = await request.json()
        const parsed = contactSchema.safeParse(body)
        if (!parsed.success) {
            return NextResponse.json(
                { error: parsed.error.issues[0]?.message || 'Name, email, category, and message are required.' },
                { status: 400 }
            )
        }

        const { name, email, phone, companyName, category, message } = parsed.data
        const normalizedEmail = email.toLowerCase()
        const year = new Date().getFullYear()
        const referenceId = `HZC-${year}-${crypto.randomInt(100000, 999999)}`

        const enquiry = await prisma.contactEnquiry.create({
            data: {
                referenceId,
                name,
                email: normalizedEmail,
                phone: phone?.trim() || null,
                companyName: companyName?.trim() || null,
                category,
                message,
            },
        })

        // Dispatch acknowledgement & admin alert via outbox (never fails DB storage)
        let ackEmailSent = false
        let adminEmailSent = false
        try {
            const { ackResult, adminResult } = await sendContactEnquiryEmails({
                contactEnquiryId: enquiry.id,
                referenceId,
                name,
                email: normalizedEmail,
                phone: enquiry.phone,
                companyName: enquiry.companyName,
                category,
                message,
            })
            ackEmailSent = ackResult.accepted
            adminEmailSent = adminResult.accepted
        } catch (mailErr) {
            console.error('Contact enquiry email dispatch error:', mailErr)
        }

        return NextResponse.json(
            {
                success: true,
                referenceId,
                enquiryId: enquiry.id,
                emailSent: ackEmailSent,
                adminNotified: adminEmailSent,
                message: ackEmailSent
                    ? `Thank you for reaching out. Your enquiry [${referenceId}] has been received and a confirmation email has been sent.`
                    : `Thank you for reaching out. Your enquiry [${referenceId}] has been saved and our team will respond promptly.`,
            },
            { status: 201 }
        )
    } catch (error: any) {
        console.error('Contact form error:', error)
        return NextResponse.json(
            { error: 'Failed to submit contact enquiry.' },
            { status: 500 }
        )
    }
}
