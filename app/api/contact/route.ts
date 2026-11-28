import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export async function POST(request: NextRequest) {
    try {
        const body = await request.json()
        const { name, email, phone, companyName, category, message } = body

        if (!name || !email || !category || !message) {
            return NextResponse.json(
                { error: 'Name, email, category, and message are required.' },
                { status: 400 }
            )
        }

        const enquiry = await prisma.contactEnquiry.create({
            data: {
                name: name.trim(),
                email: email.trim().toLowerCase(),
                phone: phone?.trim() || null,
                companyName: companyName?.trim() || null,
                category,
                message: message.trim(),
            },
        })

        return NextResponse.json(
            {
                success: true,
                message: 'Thank you for reaching out. We have received your message and will respond promptly.',
                enquiryId: enquiry.id,
            },
            { status: 201 }
        )
    } catch (error: any) {
        console.error('Contact form error:', error)
        return NextResponse.json(
            { error: error.message || 'Failed to submit contact enquiry.' },
            { status: 500 }
        )
    }
}
