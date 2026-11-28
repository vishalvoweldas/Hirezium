import nodemailer from 'nodemailer'

const transporter = nodemailer.createTransport({
    host: process.env.EMAIL_HOST,
    port: parseInt(process.env.EMAIL_PORT || '587'),
    secure: process.env.EMAIL_PORT === '465',
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASSWORD,
    },
})

const from = process.env.EMAIL_FROM || '"Hirezium" <noreply@hirezium.com>'
const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'

export async function sendApplicationReceivedEmail(to: string, name: string, jobTitle: string, companyName: string) {
    const html = `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
            <h2 style="color: #124A59;">Application Received!</h2>
            <p>Hi ${name},</p>
            <p>Thanks for applying for the <strong>${jobTitle}</strong> position at <strong>${companyName}</strong> through Hirezium.</p>
            <p>The recruitment team has received your application and will review it soon. You can track your application status on your dashboard.</p>
            <a href="${appUrl}/dashboard/candidate" style="display: inline-block; padding: 10px 20px; background-color: #124A59; color: white; text-decoration: none; border-radius: 5px;">View Dashboard</a>
            <p style="margin-top: 20px; font-size: 0.8em; color: #666;">Best regards,<br>The Hirezium Team</p>
        </div>
    `

    return transporter.sendMail({
        from,
        to,
        subject: `Application Received: ${jobTitle} at ${companyName}`,
        html,
    })
}

export async function sendStageProgressionEmail(to: string, name: string, jobTitle: string, currentStage: number, totalStages: number) {
    const html = `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
            <h2 style="color: #124A59;">Great News! You've moved to the next stage</h2>
            <p>Hi ${name},</p>
            <p>We're excited to inform you that you've progressed to <strong>Stage ${currentStage}</strong> for the <strong>${jobTitle}</strong> position.</p>
            <p>There are ${totalStages} stages in total. Good luck with the next step!</p>
            <a href="${appUrl}/dashboard/candidate" style="display: inline-block; padding: 10px 20px; background-color: #124A59; color: white; text-decoration: none; border-radius: 5px;">Track Progress</a>
            <p style="margin-top: 20px; font-size: 0.8em; color: #666;">Best regards,<br>The Hirezium Team</p>
        </div>
    `

    return transporter.sendMail({
        from,
        to,
        subject: `Stage Update: ${jobTitle}`,
        html,
    })
}

export async function sendRejectionEmail(to: string, name: string, jobTitle: string, stage: number) {
    const html = `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
            <h2 style="color: #333 text-align: center;">Application Update</h2>
            <p>Hi ${name},</p>
            <p>Thank you for your interest in the <strong>${jobTitle}</strong> position and for the time you invested in the recruitment process.</p>
            <p>After careful consideration of your profile after Stage ${stage}, we regret to inform you that we won't be moving forward with your application at this time.</p>
            <p>We'll keep your profile in our database for future opportunities that match your skills.</p>
            <p>We wish you the best of luck in your job search.</p>
            <p style="margin-top: 20px; font-size: 0.8em; color: #666;">Best regards,<br>The Recruitment Team</p>
        </div>
    `

    return transporter.sendMail({
        from,
        to,
        subject: `Update regarding your application for ${jobTitle}`,
        html,
    })
}

export async function sendSelectionEmail(to: string, name: string, jobTitle: string) {
    const html = `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; border: 2px solid #124A59; padding: 20px; border-radius: 10px;">
            <h1 style="color: #124A59; text-align: center;">Congratulations! 🎉</h1>
            <p>Hi ${name},</p>
            <p>We are thrilled to inform you that you have been <strong>SELECTED</strong> for the <strong>${jobTitle}</strong> position!</p>
            <p>The recruitment team will reach out to you shortly with the next steps and offer details.</p>
            <p>We're excited to have you on board!</p>
            <p style="margin-top: 20px; font-size: 0.8em; color: #666;">Best regards,<br>The Recruitment Team</p>
        </div>
    `

    return transporter.sendMail({
        from,
        to,
        subject: `Congratulations! You're Hired for ${jobTitle}`,
        html,
    })
}

export async function sendPasswordResetEmail(to: string, resetLink: string) {
    const html = `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; padding: 24px; border-radius: 12px; background-color: #ffffff;">
            <h2 style="color: #124A59; text-align: center; margin-bottom: 24px;">Password Reset Request</h2>
            <p style="color: #475569; font-size: 16px; line-height: 1.5;">Hi,</p>
            <p style="color: #475569; font-size: 16px; line-height: 1.5;">We received a request to reset the password for your Hirezium account. Click the button below to choose a new password:</p>
            <div style="text-align: center; margin: 32px 0;">
                <a href="${resetLink}" style="background-color: #124A59; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: 600; display: inline-block;">Reset Password</a>
            </div>
            <p style="color: #475569; font-size: 14px; line-height: 1.5;">This link will expire in 30 minutes. If you didn't request a password reset, you can safely ignore this email.</p>
            <hr style="border: 0; border-top: 1px solid #e2e8f0; margin: 32px 0;">
            <p style="color: #94A3B8; font-size: 12px; text-align: center;">Best regards,<br>The Hirezium Team</p>
        </div>
    `

    return transporter.sendMail({
        from,
        to,
        subject: 'Reset your Hirezium password',
        html,
    })
}

export async function sendRecruiterInvitationEmail(to: string, invitationLink: string, companyName?: string) {
    const html = `
        <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; background-color: #ffffff;">
            <div style="background: linear-gradient(135deg, #124A59 0%, #08262C 100%); padding: 32px 24px; text-align: center;">
                <h1 style="color: #ffffff; margin: 0; font-size: 26px; font-weight: 700; letter-spacing: -0.5px;">Hirezium</h1>
                <p style="color: #cbd5e1; margin: 8px 0 0 0; font-size: 14px;">Recruiter Platform Invitation</p>
            </div>
            <div style="padding: 32px 24px;">
                <h2 style="color: #124A59; margin-top: 0; font-size: 20px;">You've Been Invited to Join Hirezium!</h2>
                <p style="color: #475569; font-size: 15px; line-height: 1.6;">Hello,</p>
                <p style="color: #475569; font-size: 15px; line-height: 1.6;">
                    The Hirezium administrator has invited you${companyName ? ` (representing <strong>${companyName}</strong>)` : ''} to join Hirezium as an approved recruiter.
                </p>
                <p style="color: #475569; font-size: 15px; line-height: 1.6;">
                    With your recruiter account, you can post jobs, manage applicants through hiring stages, and connect with top candidates.
                </p>
                <div style="text-align: center; margin: 36px 0;">
                    <a href="${invitationLink}" style="background-color: #124A59; color: #ffffff; padding: 14px 28px; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 16px; display: inline-block;">
                        Accept Invitation & Set Up Account
                    </a>
                </div>
                <p style="color: #64748b; font-size: 13px; line-height: 1.5;">
                    Or copy and paste this link into your browser:
                    <br>
                    <a href="${invitationLink}" style="color: #124A59; word-break: break-all;">${invitationLink}</a>
                </p>
                <p style="color: #94a3b8; font-size: 13px; line-height: 1.5; margin-top: 24px; border-top: 1px solid #f1f5f9; padding-top: 16px;">
                    This invitation link is valid for 7 days. If you were not expecting this invitation, please ignore this email.
                </p>
            </div>
            <div style="background-color: #f8fafc; padding: 16px 24px; text-align: center; border-top: 1px solid #e2e8f0;">
                <p style="color: #94a3b8; font-size: 12px; margin: 0;">© 2024 Hirezium. All rights reserved.</p>
            </div>
        </div>
    `

    return transporter.sendMail({
        from,
        to,
        subject: `You're invited to join Hirezium as a Recruiter`,
        html,
    })
}

export async function sendClientEnquiryConfirmationEmail(to: string, contactPerson: string, referenceId: string, companyName: string, roleCount: number) {
    const html = `
        <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; background-color: #ffffff;">
            <div style="background: linear-gradient(135deg, #124A59 0%, #08262C 100%); padding: 32px 24px; text-align: center;">
                <h1 style="color: #ffffff; margin: 0; font-size: 26px; font-weight: 700;">Hirezium</h1>
                <p style="color: #cbd5e1; margin: 8px 0 0 0; font-size: 14px;">Where Talent Meets Opportunity.</p>
            </div>
            <div style="padding: 32px 24px;">
                <h2 style="color: #124A59; margin-top: 0; font-size: 20px;">Hiring Requirements Received!</h2>
                <p style="color: #475569; font-size: 15px; line-height: 1.6;">Dear ${contactPerson},</p>
                <p style="color: #475569; font-size: 15px; line-height: 1.6;">
                    Thank you for submitting your job advertising requirements for <strong>${companyName}</strong>. We have successfully received details for <strong>${roleCount} job role(s)</strong>.
                </p>
                <div style="background-color: #f8fafc; border: 1px dashed #cbd5e1; border-radius: 8px; padding: 16px; margin: 24px 0; text-align: center;">
                    <p style="color: #64748b; font-size: 12px; margin: 0 0 4px 0; text-transform: uppercase; font-weight: 600;">Enquiry Reference ID</p>
                    <p style="color: #124A59; font-size: 22px; font-weight: 700; margin: 0; font-family: monospace;">${referenceId}</p>
                </div>
                <p style="color: #475569; font-size: 15px; line-height: 1.6;">
                    <strong>Next Steps:</strong> Our recruitment marketing team is reviewing your requirements and will connect with you via email/phone shortly with promotional channel recommendations and quotation details.
                </p>
                <p style="color: #94a3b8; font-size: 13px; line-height: 1.5; margin-top: 24px; border-top: 1px solid #f1f5f9; padding-top: 16px;">
                    Have questions? Reply directly to this email or reach us at ${process.env.EMAIL_USER || 'support@hirezium.com'}.
                </p>
            </div>
            <div style="background-color: #f8fafc; padding: 16px 24px; text-align: center; border-top: 1px solid #e2e8f0;">
                <p style="color: #94a3b8; font-size: 12px; margin: 0;">© ${new Date().getFullYear()} Hirezium. All rights reserved.</p>
            </div>
        </div>
    `

    return transporter.sendMail({
        from,
        to,
        subject: `Hirezium: We Received Your Hiring Requirements [${referenceId}]`,
        html,
    })
}

export async function sendAdminNewEnquiryAlertEmail(referenceId: string, companyName: string, contactPerson: string, email: string, phone: string, roles: string[], channels: string[]) {
    const adminEmail = process.env.EMAIL_USER || 'noreply.hirezium@gmail.com'
    const html = `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; padding: 24px; border-radius: 8px;">
            <h2 style="color: #124A59; margin-top: 0;">New Client Hiring Enquiry!</h2>
            <p>A new client advertising enquiry has just been submitted on Hirezium.</p>
            <table style="width: 100%; border-collapse: collapse; font-size: 14px; margin: 16px 0;">
                <tr><td style="padding: 6px 0; color: #666;">Reference ID:</td><td style="font-weight: bold; color: #124A59;">${referenceId}</td></tr>
                <tr><td style="padding: 6px 0; color: #666;">Company:</td><td style="font-weight: bold;">${companyName}</td></tr>
                <tr><td style="padding: 6px 0; color: #666;">Contact Person:</td><td>${contactPerson}</td></tr>
                <tr><td style="padding: 6px 0; color: #666;">Email:</td><td>${email}</td></tr>
                <tr><td style="padding: 6px 0; color: #666;">Phone:</td><td>${phone}</td></tr>
                <tr><td style="padding: 6px 0; color: #666;">Job Roles:</td><td>${roles.join(', ')}</td></tr>
                <tr><td style="padding: 6px 0; color: #666;">Channels:</td><td>${channels.join(', ')}</td></tr>
            </table>
            <div style="text-align: center; margin: 24px 0;">
                <a href="${appUrl}/dashboard/admin/campaigns" style="background-color: #124A59; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: 600; display: inline-block;">
                    View in Admin Dashboard
                </a>
            </div>
        </div>
    `

    return transporter.sendMail({
        from,
        to: adminEmail,
        subject: `[New Enquiry] ${companyName} - Ref: ${referenceId}`,
        html,
    })
}

