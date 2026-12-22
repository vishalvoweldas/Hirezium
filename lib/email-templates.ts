import { getAppUrl } from './email-config'

export interface EmailTemplateOutput {
    subject: string
    html: string
    text: string
    templateId: string
}

export function escapeHtml(input: string | number | null | undefined): string {
    if (input === null || input === undefined) return ''
    return String(input)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;')
}

export function getEmailLogoUrl(): string {
    const appUrl = getAppUrl()
    const base =
        appUrl.startsWith('https://') && !appUrl.includes('localhost')
            ? appUrl
            : 'https://www.hirezium.com'
    return `${base}/icon-transparent.png`
}

/**
 * Reusable, email-client-compatible (Gmail, Outlook, mobile) branded header.
 * Places the official Hirezium logo icon immediately to the left of the "Hirezium" wordmark,
 * centered horizontally and vertically, with an optional subtitle underneath.
 */
export function renderBrandedEmailHeader(subtitle?: string): string {
    const logoUrl = getEmailLogoUrl()
    return `
    <div style="background-color: #061D29; background: linear-gradient(135deg, #061D29 0%, #0B3048 100%); padding: 28px 24px; text-align: center; border-bottom: 3px solid #B9F12F;">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin: 0 auto; border-collapse: collapse;">
        <tr>
          <td style="vertical-align: middle; padding-right: 10px; line-height: 0;">
            <img src="${escapeHtml(logoUrl)}" width="34" height="34" alt="Hirezium Logo" style="display: block; width: 34px; height: 34px; border: 0; outline: none; text-decoration: none;" />
          </td>
          <td style="vertical-align: middle; line-height: 1;">
            <h1 style="color: #FAF9F6; margin: 0; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; font-size: 24px; font-weight: 700; letter-spacing: -0.4px; line-height: 1;">Hirezium</h1>
          </td>
        </tr>
      </table>
      ${subtitle ? `<p style="color: #cbd5e1; margin: 8px 0 0 0; font-size: 13px; text-align: center;">${escapeHtml(subtitle)}</p>` : ''}
    </div>`
}

function wrapBrandedLayout(params: {
    title: string
    subtitle?: string
    bodyHtml: string
    ctaLabel?: string
    ctaUrl?: string
    footerNote?: string
    unsubscribeUrl?: string
}): string {
    const year = new Date().getFullYear()
    const ctaBlock = params.ctaLabel && params.ctaUrl
        ? `
        <div style="text-align: center; margin: 28px 0;">
            <a href="${escapeHtml(params.ctaUrl)}" style="background-color: #0B3048; color: #FAF9F6; padding: 13px 26px; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 15px; display: inline-block; border: 1px solid #061D29;">
                ${escapeHtml(params.ctaLabel)}
            </a>
        </div>`
        : ''

    const unsubscribeBlock = params.unsubscribeUrl
        ? `<p style="color: #64748b; font-size: 12px; margin: 8px 0 0 0;">
             Don't want promotional emails? <a href="${escapeHtml(params.unsubscribeUrl)}" style="color: #0B3048; text-decoration: underline;">Unsubscribe</a>
           </p>`
        : ''

    return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="margin: 0; padding: 16px; background-color: #FAF9F6; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; color: #061D29;">
  <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
    ${renderBrandedEmailHeader(params.subtitle)}
    <div style="padding: 28px 24px; line-height: 1.6; font-size: 15px; color: #1e293b;">
      <h2 style="color: #0B3048; margin: 0 0 16px 0; font-size: 20px;">${escapeHtml(params.title)}</h2>
      ${params.bodyHtml}
      ${ctaBlock}
      ${params.footerNote ? `<p style="color: #64748b; font-size: 13px; margin-top: 24px; border-top: 1px solid #f1f5f9; padding-top: 16px;">${escapeHtml(params.footerNote)}</p>` : ''}
    </div>
    <div style="background-color: #f8fafc; padding: 16px 24px; text-align: center; border-top: 1px solid #e2e8f0;">
      <p style="color: #64748b; font-size: 12px; margin: 0;">&copy; ${year} Hirezium. Where Talent Meets Opportunity.</p>
      ${unsubscribeBlock}
    </div>
  </div>
</body>
</html>`
}

export function buildAdminTestEmailTemplate(params: {
    appUrl: string
    timestamp: string
}): EmailTemplateOutput {
    const subject = 'Hirezium SMTP Health Check Test Email'
    const html = wrapBrandedLayout({
        title: 'Hirezium Email Delivery Test',
        subtitle: 'SMTP Health Check',
        bodyHtml: `
            <p>This is a controlled test email triggered by an administrator to verify SMTP configuration.</p>
            <p><strong>App URL:</strong> ${escapeHtml(params.appUrl)}</p>
            <p><strong>Timestamp:</strong> ${escapeHtml(params.timestamp)}</p>
        `,
    })
    const text = `Hirezium Email Delivery Test\nApp URL: ${params.appUrl}\nTimestamp: ${params.timestamp}`
    return { subject, html, text, templateId: 'admin_test_email' }
}

export function buildApplicationReceivedTemplate(params: {
    candidateName: string
    jobTitle: string
    companyName: string
}): EmailTemplateOutput {
    const appUrl = getAppUrl()
    const dashboardUrl = `${appUrl}/candidate/applied`
    const subject = `Application Received: ${params.jobTitle} at ${params.companyName}`
    const html = wrapBrandedLayout({
        title: 'Application Received!',
        subtitle: 'Candidate Application Confirmation',
        bodyHtml: `
            <p>Hi ${escapeHtml(params.candidateName)},</p>
            <p>Thank you for applying for the <strong>${escapeHtml(params.jobTitle)}</strong> position at <strong>${escapeHtml(params.companyName)}</strong> through Hirezium.</p>
            <p>The recruitment team has received your application and will review it soon. You can track your real-time application status from your candidate dashboard.</p>
        `,
        ctaLabel: 'Track Application',
        ctaUrl: dashboardUrl,
    })
    const text = `Hi ${params.candidateName},\n\nThank you for applying for the ${params.jobTitle} position at ${params.companyName} through Hirezium.\n\nThe recruitment team has received your application and will review it soon.\nTrack your application: ${dashboardUrl}\n\nBest regards,\nThe Hirezium Team`
    return { subject, html, text, templateId: 'application_received' }
}

export function buildApplicationStatusTemplate(params: {
    candidateName: string
    jobTitle: string
    companyName: string
    status: string
    currentStage?: number
    totalStages?: number
    notes?: string | null
}): EmailTemplateOutput {
    const appUrl = getAppUrl()
    const dashboardUrl = `${appUrl}/candidate/applied`
    const notesBlock = params.notes
        ? `<div style="background-color: #f8fafc; border-left: 4px solid #0B3048; padding: 12px 16px; margin: 16px 0; border-radius: 4px;">
             <p style="margin: 0 0 4px 0; font-size: 12px; font-weight: 600; color: #64748b; text-transform: uppercase;">Recruiter Note</p>
             <p style="margin: 0; color: #061D29;">${escapeHtml(params.notes)}</p>
           </div>`
        : ''
    const notesText = params.notes ? `\n\nRecruiter Note:\n${params.notes}` : ''

    if (params.status === 'REVIEWED') {
        const subject = `Application Under Review: ${params.jobTitle} at ${params.companyName}`
        const html = wrapBrandedLayout({
            title: 'Your Application is Under Review',
            subtitle: `${params.companyName}`,
            bodyHtml: `
                <p>Hi ${escapeHtml(params.candidateName)},</p>
                <p>Your application for <strong>${escapeHtml(params.jobTitle)}</strong> at <strong>${escapeHtml(params.companyName)}</strong> is currently being reviewed by the recruitment team.</p>
                ${notesBlock}
                <p>We will notify you as soon as there is an update on the next step.</p>
            `,
            ctaLabel: 'View Application Status',
            ctaUrl: dashboardUrl,
        })
        const text = `Hi ${params.candidateName},\n\nYour application for ${params.jobTitle} at ${params.companyName} is currently under review.${notesText}\n\nView status: ${dashboardUrl}`
        return { subject, html, text, templateId: 'application_under_review' }
    }

    if (params.status === 'SHORTLISTED') {
        const subject = `Good News! You've Been Shortlisted for ${params.jobTitle}`
        const html = wrapBrandedLayout({
            title: "You've Been Shortlisted!",
            subtitle: `${params.companyName}`,
            bodyHtml: `
                <p>Hi ${escapeHtml(params.candidateName)},</p>
                <p>Great news! Your application for <strong>${escapeHtml(params.jobTitle)}</strong> at <strong>${escapeHtml(params.companyName)}</strong> has been <strong>shortlisted</strong> by the hiring team.</p>
                ${notesBlock}
                <p>Please keep an eye on your email and dashboard for upcoming interview or stage details.</p>
            `,
            ctaLabel: 'View Application',
            ctaUrl: dashboardUrl,
        })
        const text = `Hi ${params.candidateName},\n\nGreat news! You have been shortlisted for ${params.jobTitle} at ${params.companyName}.${notesText}\n\nView application: ${dashboardUrl}`
        return { subject, html, text, templateId: 'application_shortlisted' }
    }

    if (params.status === 'SELECTED') {
        const subject = `Congratulations! Selected for ${params.jobTitle} at ${params.companyName}`
        const html = wrapBrandedLayout({
            title: 'Congratulations! You Have Been Selected',
            subtitle: `${params.companyName}`,
            bodyHtml: `
                <p>Hi ${escapeHtml(params.candidateName)},</p>
                <p>We are thrilled to inform you that you have been <strong>SELECTED</strong> for the <strong>${escapeHtml(params.jobTitle)}</strong> position at <strong>${escapeHtml(params.companyName)}</strong>!</p>
                ${notesBlock}
                <p>The recruitment team will reach out to you shortly with the next steps and offer details.</p>
            `,
            ctaLabel: 'View Details',
            ctaUrl: dashboardUrl,
        })
        const text = `Hi ${params.candidateName},\n\nCongratulations! You have been SELECTED for ${params.jobTitle} at ${params.companyName}.${notesText}\n\nView details: ${dashboardUrl}`
        return { subject, html, text, templateId: 'application_selected' }
    }

    if (params.status === 'REJECTED') {
        const subject = `Application Update: ${params.jobTitle} at ${params.companyName}`
        const html = wrapBrandedLayout({
            title: 'Application Status Update',
            subtitle: `${params.companyName}`,
            bodyHtml: `
                <p>Hi ${escapeHtml(params.candidateName)},</p>
                <p>Thank you for your interest in the <strong>${escapeHtml(params.jobTitle)}</strong> position at <strong>${escapeHtml(params.companyName)}</strong> and for the time you invested in the process.</p>
                <p>After careful consideration, we regret to inform you that we won't be moving forward with your application at this time.</p>
                ${notesBlock}
                <p>We encourage you to explore other open roles on Hirezium that match your skills.</p>
            `,
            ctaLabel: 'Browse More Jobs',
            ctaUrl: `${appUrl}/candidate/jobs`,
        })
        const text = `Hi ${params.candidateName},\n\nThank you for applying to ${params.jobTitle} at ${params.companyName}. After careful consideration, we will not be moving forward with your application at this time.${notesText}\n\nExplore more jobs: ${appUrl}/candidate/jobs`
        return { subject, html, text, templateId: 'application_rejected' }
    }

    if (params.status.startsWith('STAGE_')) {
        const stageNum = params.currentStage || parseInt(params.status.replace('STAGE_', ''), 10) || 1
        const total = params.totalStages || stageNum
        const subject = `Stage ${stageNum} Update: ${params.jobTitle} at ${params.companyName}`
        const html = wrapBrandedLayout({
            title: `Progressed to Stage ${stageNum}`,
            subtitle: `${params.companyName}`,
            bodyHtml: `
                <p>Hi ${escapeHtml(params.candidateName)},</p>
                <p>We're pleased to inform you that your application for <strong>${escapeHtml(params.jobTitle)}</strong> at <strong>${escapeHtml(params.companyName)}</strong> has progressed to <strong>Stage ${stageNum} of ${total}</strong>.</p>
                ${notesBlock}
                <p>Good luck with the next step!</p>
            `,
            ctaLabel: 'Track Progress',
            ctaUrl: dashboardUrl,
        })
        const text = `Hi ${params.candidateName},\n\nYour application for ${params.jobTitle} at ${params.companyName} has progressed to Stage ${stageNum} of ${total}.${notesText}\n\nTrack progress: ${dashboardUrl}`
        return { subject, html, text, templateId: 'stage_progression' }
    }

    // Generic / Recruiter message / Interview fallback
    const subject = `Update on your application for ${params.jobTitle} at ${params.companyName}`
    const html = wrapBrandedLayout({
        title: 'Application Update',
        subtitle: `${params.companyName}`,
        bodyHtml: `
            <p>Hi ${escapeHtml(params.candidateName)},</p>
            <p>There is an update on your application for <strong>${escapeHtml(params.jobTitle)}</strong> at <strong>${escapeHtml(params.companyName)}</strong>.</p>
            ${notesBlock}
        `,
        ctaLabel: 'View Application',
        ctaUrl: dashboardUrl,
    })
    const text = `Hi ${params.candidateName},\n\nThere is an update on your application for ${params.jobTitle} at ${params.companyName}.${notesText}\n\nView application: ${dashboardUrl}`
    return { subject, html, text, templateId: 'application_update' }
}

export function buildInterviewTemplate(params: {
    action: 'SCHEDULED' | 'RESCHEDULED' | 'CANCELLED'
    candidateName: string
    jobTitle: string
    companyName: string
    roundName: string
    interviewDate: string
    startTime: string
    endTime: string
    timeZone: string
    mode: string
    meetingLinkOrLocation?: string | null
    instructions?: string | null
    cancellationReason?: string | null
}): EmailTemplateOutput {
    const appUrl = getAppUrl()
    const dashboardUrl = `${appUrl}/candidate/applied`
    const actionLabel =
        params.action === 'SCHEDULED'
            ? 'Interview Scheduled'
            : params.action === 'RESCHEDULED'
                ? 'Interview Rescheduled'
                : 'Interview Cancelled'

    const subject = `${actionLabel}: ${params.jobTitle} (${params.roundName}) at ${params.companyName}`
    const detailsHtml = `
        <table style="width: 100%; border-collapse: collapse; margin: 16px 0; background-color: #f8fafc; border-radius: 8px; overflow: hidden;">
            <tr><td style="padding: 10px 14px; color: #64748b; font-size: 13px; width: 35%;">Round</td><td style="padding: 10px 14px; font-weight: 600;">${escapeHtml(params.roundName)}</td></tr>
            <tr><td style="padding: 10px 14px; color: #64748b; font-size: 13px;">Date</td><td style="padding: 10px 14px; font-weight: 600;">${escapeHtml(params.interviewDate)}</td></tr>
            <tr><td style="padding: 10px 14px; color: #64748b; font-size: 13px;">Time</td><td style="padding: 10px 14px; font-weight: 600;">${escapeHtml(params.startTime)} – ${escapeHtml(params.endTime)} (${escapeHtml(params.timeZone)})</td></tr>
            <tr><td style="padding: 10px 14px; color: #64748b; font-size: 13px;">Mode</td><td style="padding: 10px 14px; font-weight: 600;">${escapeHtml(params.mode)}</td></tr>
            ${params.meetingLinkOrLocation ? `<tr><td style="padding: 10px 14px; color: #64748b; font-size: 13px;">Location / Link</td><td style="padding: 10px 14px;">${escapeHtml(params.meetingLinkOrLocation)}</td></tr>` : ''}
        </table>
        ${params.instructions ? `<p><strong>Instructions:</strong> ${escapeHtml(params.instructions)}</p>` : ''}
        ${params.cancellationReason ? `<p><strong>Cancellation Reason:</strong> ${escapeHtml(params.cancellationReason)}</p>` : ''}
    `

    const html = wrapBrandedLayout({
        title: actionLabel,
        subtitle: `${params.companyName} — ${params.jobTitle}`,
        bodyHtml: `
            <p>Hi ${escapeHtml(params.candidateName)},</p>
            <p>Your interview for <strong>${escapeHtml(params.jobTitle)}</strong> at <strong>${escapeHtml(params.companyName)}</strong> has been <strong>${escapeHtml(params.action.toLowerCase())}</strong>.</p>
            ${detailsHtml}
        `,
        ctaLabel: 'View Interview Details',
        ctaUrl: dashboardUrl,
    })

    const text = `Hi ${params.candidateName},\n\n${actionLabel} for ${params.jobTitle} at ${params.companyName}.\nRound: ${params.roundName}\nDate: ${params.interviewDate}\nTime: ${params.startTime} - ${params.endTime} (${params.timeZone})\nMode: ${params.mode}${params.meetingLinkOrLocation ? `\nLocation/Link: ${params.meetingLinkOrLocation}` : ''}${params.instructions ? `\nInstructions: ${params.instructions}` : ''}${params.cancellationReason ? `\nReason: ${params.cancellationReason}` : ''}\n\nView details: ${dashboardUrl}`

    return {
        subject,
        html,
        text,
        templateId: `interview_${params.action.toLowerCase()}`,
    }
}

export function buildPasswordResetTemplate(resetLink: string): EmailTemplateOutput {
    const subject = 'Reset your Hirezium password'
    const html = wrapBrandedLayout({
        title: 'Password Reset Request',
        subtitle: 'Account Security',
        bodyHtml: `
            <p>Hello,</p>
            <p>We received a request to reset the password for your Hirezium account. Click the button below to choose a new password:</p>
        `,
        ctaLabel: 'Reset Password',
        ctaUrl: resetLink,
        footerNote: 'This link will expire in 30 minutes and can only be used once. If you did not request a password reset, you can safely ignore this email.',
    })
    const text = `Hello,\n\nWe received a request to reset the password for your Hirezium account.\nOpen the link below to set a new password (expires in 30 minutes):\n${resetLink}\n\nIf you did not request this, you can safely ignore this email.\n\nThe Hirezium Team`
    return { subject, html, text, templateId: 'password_reset' }
}

export function buildRecruiterInvitationTemplate(params: {
    invitationLink: string
    companyName?: string | null
}): EmailTemplateOutput {
    const subject = "You're invited to join Hirezium as a Recruiter"
    const companyText = params.companyName ? ` (representing ${params.companyName})` : ''
    const html = wrapBrandedLayout({
        title: "You've Been Invited to Join Hirezium!",
        subtitle: 'Recruiter Platform Invitation',
        bodyHtml: `
            <p>Hello,</p>
            <p>The Hirezium administrator has invited you${params.companyName ? ` (representing <strong>${escapeHtml(params.companyName)}</strong>)` : ''} to join Hirezium as an approved recruiter.</p>
            <p>With your recruiter account, you can post jobs, manage applicants through hiring stages, schedule interviews, and connect with top candidates.</p>
            <p style="font-size: 13px; color: #64748b;">Or copy and paste this link into your browser:<br><a href="${escapeHtml(params.invitationLink)}" style="color: #0B3048; word-break: break-all;">${escapeHtml(params.invitationLink)}</a></p>
        `,
        ctaLabel: 'Accept Invitation & Set Up Account',
        ctaUrl: params.invitationLink,
        footerNote: 'This invitation link is valid for 7 days and can only be used once. If you were not expecting this invitation, please ignore this email.',
    })
    const text = `Hello,\n\nThe Hirezium administrator has invited you${companyText} to join Hirezium as an approved recruiter.\nAccept your invitation and set up your account:\n${params.invitationLink}\n\nThis link is valid for 7 days.\n\nThe Hirezium Team`
    return { subject, html, text, templateId: 'recruiter_invitation' }
}

export function buildRecruiterApprovalTemplate(params: {
    companyName?: string | null
    status: 'APPROVED' | 'REJECTED'
}): EmailTemplateOutput {
    const appUrl = getAppUrl()
    const isApproved = params.status === 'APPROVED'
    const subject = isApproved
        ? 'Your Hirezium Recruiter Account is Approved!'
        : 'Update on Your Hirezium Recruiter Account'
    const html = wrapBrandedLayout({
        title: isApproved ? 'Recruiter Account Approved' : 'Recruiter Account Status Update',
        subtitle: params.companyName || 'Hirezium Recruiter Portal',
        bodyHtml: isApproved
            ? `<p>Hello,</p><p>Your Hirezium recruiter account${params.companyName ? ` for <strong>${escapeHtml(params.companyName)}</strong>` : ''} has been <strong>approved</strong>.</p><p>You can now log in to post jobs, review candidates, and manage your hiring pipeline.</p>`
            : `<p>Hello,</p><p>Your Hirezium recruiter account${params.companyName ? ` for <strong>${escapeHtml(params.companyName)}</strong>` : ''} was not approved at this time.</p><p>If you believe this is an error, please reply to this email or contact Hirezium support.</p>`,
        ctaLabel: isApproved ? 'Log In to Recruiter Dashboard' : 'Contact Support',
        ctaUrl: isApproved ? `${appUrl}/auth/login` : `${appUrl}/contact-us`,
    })
    const text = isApproved
        ? `Your Hirezium recruiter account has been approved. Log in at ${appUrl}/auth/login`
        : `Your Hirezium recruiter account was not approved at this time. Contact support at ${appUrl}/contact-us`
    return { subject, html, text, templateId: isApproved ? 'recruiter_approved' : 'recruiter_rejected' }
}

export function buildClientEnquiryConfirmationTemplate(params: {
    contactPerson: string
    referenceId: string
    companyName: string
    roleCount: number
    supportEmail: string
}): EmailTemplateOutput {
    const subject = `Hirezium: We Received Your Hiring Requirements [${params.referenceId}]`
    const html = wrapBrandedLayout({
        title: 'Hiring Requirements Received!',
        subtitle: 'Employer Enquiry Confirmation',
        bodyHtml: `
            <p>Dear ${escapeHtml(params.contactPerson)},</p>
            <p>Thank you for submitting your job advertising requirements for <strong>${escapeHtml(params.companyName)}</strong>. We have received details for <strong>${params.roleCount} job role(s)</strong>.</p>
            <div style="background-color: #f8fafc; border: 1px dashed #cbd5e1; border-radius: 8px; padding: 16px; margin: 20px 0; text-align: center;">
                <p style="color: #64748b; font-size: 12px; margin: 0 0 4px 0; text-transform: uppercase; font-weight: 600;">Enquiry Reference ID</p>
                <p style="color: #0B3048; font-size: 22px; font-weight: 700; margin: 0; font-family: monospace;">${escapeHtml(params.referenceId)}</p>
            </div>
            <p><strong>Next Steps:</strong> Our recruitment marketing team is reviewing your requirements and will connect with you shortly with promotional channel recommendations and quotation details.</p>
        `,
        footerNote: `Questions? Reply to this email or contact us at ${params.supportEmail}.`,
    })
    const text = `Dear ${params.contactPerson},\n\nThank you for submitting your hiring requirements for ${params.companyName} (${params.roleCount} role(s)).\nReference ID: ${params.referenceId}\n\nOur team will connect with you shortly.\nSupport: ${params.supportEmail}`
    return { subject, html, text, templateId: 'client_enquiry_confirmation' }
}

export function buildClientEnquiryAdminAlertTemplate(params: {
    referenceId: string
    companyName: string
    contactPerson: string
    email: string
    phone: string
    roles: string[]
    channels: string[]
}): EmailTemplateOutput {
    const appUrl = getAppUrl()
    const subject = `[New Hiring Enquiry] ${params.companyName} - Ref: ${params.referenceId}`
    const html = wrapBrandedLayout({
        title: 'New Client Hiring Enquiry',
        subtitle: `Reference: ${params.referenceId}`,
        bodyHtml: `
            <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
                <tr><td style="padding: 6px 0; color: #64748b;">Reference ID:</td><td style="font-weight: bold; color: #0B3048;">${escapeHtml(params.referenceId)}</td></tr>
                <tr><td style="padding: 6px 0; color: #64748b;">Company:</td><td style="font-weight: bold;">${escapeHtml(params.companyName)}</td></tr>
                <tr><td style="padding: 6px 0; color: #64748b;">Contact Person:</td><td>${escapeHtml(params.contactPerson)}</td></tr>
                <tr><td style="padding: 6px 0; color: #64748b;">Email:</td><td>${escapeHtml(params.email)}</td></tr>
                <tr><td style="padding: 6px 0; color: #64748b;">Phone:</td><td>${escapeHtml(params.phone)}</td></tr>
                <tr><td style="padding: 6px 0; color: #64748b;">Job Roles:</td><td>${escapeHtml(params.roles.join(', '))}</td></tr>
                <tr><td style="padding: 6px 0; color: #64748b;">Channels:</td><td>${escapeHtml(params.channels.join(', ') || 'Not specified')}</td></tr>
            </table>
        `,
        ctaLabel: 'View in Admin Dashboard',
        ctaUrl: `${appUrl}/dashboard/admin/campaigns`,
    })
    const text = `New Client Hiring Enquiry\nReference: ${params.referenceId}\nCompany: ${params.companyName}\nContact: ${params.contactPerson} (${params.email}, ${params.phone})\nRoles: ${params.roles.join(', ')}\nChannels: ${params.channels.join(', ')}\nDashboard: ${appUrl}/dashboard/admin/campaigns`
    return { subject, html, text, templateId: 'client_enquiry_admin_alert' }
}

export function buildContactEnquiryAckTemplate(params: {
    name: string
    referenceId: string
    category: string
    supportEmail: string
}): EmailTemplateOutput {
    const subject = `Hirezium: We Received Your Message [${params.referenceId}]`
    const html = wrapBrandedLayout({
        title: 'Thank You for Contacting Hirezium',
        subtitle: `Reference: ${params.referenceId}`,
        bodyHtml: `
            <p>Hi ${escapeHtml(params.name)},</p>
            <p>We have received your <strong>${escapeHtml(params.category)}</strong> enquiry and our team will respond promptly.</p>
            <div style="background-color: #f8fafc; border: 1px dashed #cbd5e1; border-radius: 8px; padding: 14px; margin: 18px 0; text-align: center;">
                <p style="color: #64748b; font-size: 12px; margin: 0 0 4px 0; text-transform: uppercase; font-weight: 600;">Reference ID</p>
                <p style="color: #0B3048; font-size: 20px; font-weight: 700; margin: 0; font-family: monospace;">${escapeHtml(params.referenceId)}</p>
            </div>
        `,
        footerNote: `You can reply directly to this email or write to ${params.supportEmail}.`,
    })
    const text = `Hi ${params.name},\n\nWe received your ${params.category} enquiry (Reference: ${params.referenceId}). Our team will respond promptly.\nSupport: ${params.supportEmail}`
    return { subject, html, text, templateId: 'contact_enquiry_ack' }
}

export function buildContactEnquiryAdminAlertTemplate(params: {
    referenceId: string
    name: string
    email: string
    phone?: string | null
    companyName?: string | null
    category: string
    message: string
}): EmailTemplateOutput {
    const appUrl = getAppUrl()
    const subject = `[Contact Enquiry] ${params.category} - ${params.name} [${params.referenceId}]`
    const html = wrapBrandedLayout({
        title: 'New Contact Enquiry',
        subtitle: `Reference: ${params.referenceId}`,
        bodyHtml: `
            <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
                <tr><td style="padding: 6px 0; color: #64748b;">Reference:</td><td style="font-weight: bold;">${escapeHtml(params.referenceId)}</td></tr>
                <tr><td style="padding: 6px 0; color: #64748b;">Name:</td><td>${escapeHtml(params.name)}</td></tr>
                <tr><td style="padding: 6px 0; color: #64748b;">Email:</td><td>${escapeHtml(params.email)}</td></tr>
                ${params.phone ? `<tr><td style="padding: 6px 0; color: #64748b;">Phone:</td><td>${escapeHtml(params.phone)}</td></tr>` : ''}
                ${params.companyName ? `<tr><td style="padding: 6px 0; color: #64748b;">Company:</td><td>${escapeHtml(params.companyName)}</td></tr>` : ''}
                <tr><td style="padding: 6px 0; color: #64748b;">Category:</td><td>${escapeHtml(params.category)}</td></tr>
            </table>
            <div style="background-color: #f8fafc; border-left: 4px solid #0B3048; padding: 12px 16px; margin: 16px 0;">
                <p style="margin: 0; white-space: pre-wrap;">${escapeHtml(params.message)}</p>
            </div>
        `,
        ctaLabel: 'Open Admin Dashboard',
        ctaUrl: `${appUrl}/dashboard/admin`,
    })
    const text = `New Contact Enquiry [${params.referenceId}]\nName: ${params.name}\nEmail: ${params.email}\nCategory: ${params.category}\n\nMessage:\n${params.message}`
    return { subject, html, text, templateId: 'contact_enquiry_admin_alert' }
}

export function extractPlaceholders(template: string): string[] {
    const matches = new Set<string>()
    const regex = /\{\{\s*([a-zA-Z0-9_ ]+?)\s*\}\}/g
    let match: RegExpExecArray | null
    while ((match = regex.exec(template || '')) !== null) {
        matches.add(match[1].trim())
    }
    return Array.from(matches)
}

export function findUnsupportedPlaceholders(
    template: string,
    extraAllowedKeys: string[] = []
): string[] {
    const allowed = new Set(
        [
            'name',
            'firstname',
            'lastname',
            'middlename',
            'email',
            'candidatename',
            'candidateemail',
            ...extraAllowedKeys,
        ].map((k) => k.toLowerCase().replace(/\s+/g, ''))
    )

    return extractPlaceholders(template).filter(
        (key) => !allowed.has(key.toLowerCase().replace(/\s+/g, ''))
    )
}

export function renderPersonalizedText(
    template: string,
    recipient: {
        name?: string
        firstName?: string
        middleName?: string
        lastName?: string
        email?: string
        extra?: Record<string, string>
        [key: string]: any
    },
    options: { allowGenericGreeting?: boolean } = {}
): string {
    const cleanName = (recipient.name || '').trim()
    const cleanEmail = (recipient.email || '').trim()
    const cleanFirst =
        (recipient.firstName || '').trim() ||
        (cleanName ? cleanName.split(/\s+/)[0] : '')
    const cleanLast =
        (recipient.lastName || '').trim() ||
        (cleanName && cleanName.split(/\s+/).length > 1
            ? cleanName.split(/\s+/).slice(1).join(' ')
            : '')
    const cleanMiddle = (recipient.middleName || '').trim()

    const fallbackName = options.allowGenericGreeting ? 'Candidate' : ''
    const resolvedName = cleanName || fallbackName
    const resolvedFirst = cleanFirst || fallbackName

    // Build case-insensitive lookup map (ignoring spaces)
    const map = new Map<string, string>()
    map.set('name', resolvedName)
    map.set('candidatename', resolvedName)
    map.set('firstname', resolvedFirst)
    map.set('middlename', cleanMiddle)
    map.set('lastname', cleanLast)
    map.set('email', cleanEmail)
    map.set('candidateemail', cleanEmail)

    const sources = [recipient.extra || {}, recipient]
    for (const src of sources) {
        for (const [k, v] of Object.entries(src)) {
            if (typeof v === 'string' || typeof v === 'number') {
                const normKey = k.toLowerCase().replace(/\s+/g, '')
                if (!map.has(normKey)) {
                    map.set(normKey, String(v).trim())
                }
            }
        }
    }

    return (template || '').replace(/\{\{\s*([a-zA-Z0-9_ ]+?)\s*\}\}/g, (full, rawKey) => {
        const normKey = String(rawKey).trim().toLowerCase().replace(/\s+/g, '')
        if (map.has(normKey)) {
            return map.get(normKey) ?? ''
        }
        return full
    })
}

/**
 * Safely converts plain text / lightweight Markdown into responsive email HTML.
 * Escapes ALL raw HTML first to prevent XSS and HTML injection.
 * Supports: paragraphs, line breaks, **bold**, *italic*, bullet lists, numbered lists, and safe http(s)/mailto links.
 */
export function renderBulkMessageHtml(rawText: string): string {
    const escaped = escapeHtml(rawText || '')

    const formatInline = (line: string): string => {
        // Safe Markdown links: [label](https://...)
        let out = line.replace(
            /\[([^\]]+)\]\((https?:\/\/[^\s)]+|mailto:[^\s)]+)\)/gi,
            (_m, label, url) =>
                `<a href="${url}" style="color: #0B3048; text-decoration: underline; font-weight: 500;" target="_blank" rel="noopener noreferrer">${label}</a>`
        )
        // Bold **text**
        out = out.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
        // Italic *text*
        out = out.replace(/\*([^*\n]+)\*/g, '<em>$1</em>')
        return out
    }

    const lines = escaped.replace(/\r\n/g, '\n').split('\n')
    const blocks: string[] = []
    let i = 0

    while (i < lines.length) {
        const trimmed = lines[i].trim()
        if (!trimmed) {
            i++
            continue
        }

        // Unordered list (- or * )
        if (/^[-*]\s+/.test(trimmed)) {
            const items: string[] = []
            while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
                items.push(`<li style="margin: 4px 0;">${formatInline(lines[i].trim().replace(/^[-*]\s+/, ''))}</li>`)
                i++
            }
            blocks.push(`<ul style="margin: 12px 0; padding-left: 20px;">${items.join('')}</ul>`)
            continue
        }

        // Ordered list (1. )
        if (/^\d+\.\s+/.test(trimmed)) {
            const items: string[] = []
            while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
                items.push(`<li style="margin: 4px 0;">${formatInline(lines[i].trim().replace(/^\d+\.\s+/, ''))}</li>`)
                i++
            }
            blocks.push(`<ol style="margin: 12px 0; padding-left: 20px;">${items.join('')}</ol>`)
            continue
        }

        // Paragraph (collect consecutive non-blank, non-list lines)
        const pLines: string[] = []
        while (
            i < lines.length &&
            lines[i].trim() !== '' &&
            !/^[-*]\s+/.test(lines[i].trim()) &&
            !/^\d+\.\s+/.test(lines[i].trim())
        ) {
            pLines.push(formatInline(lines[i]))
            i++
        }
        blocks.push(`<p style="margin: 0 0 14px 0; line-height: 1.6;">${pLines.join('<br>')}</p>`)
    }

    return blocks.join('')
}

export function buildBulkEmailTemplate(params: {
    subject: string
    bodyText: string
    unsubscribeUrl?: string
}): EmailTemplateOutput {
    const htmlBody = renderBulkMessageHtml(params.bodyText)
    const html = wrapBrandedLayout({
        title: params.subject,
        bodyHtml: htmlBody,
        unsubscribeUrl: params.unsubscribeUrl,
    })
    const text = params.unsubscribeUrl
        ? `${params.bodyText}\n\n---\nUnsubscribe from promotional emails: ${params.unsubscribeUrl}`
        : params.bodyText
    return {
        subject: params.subject,
        html,
        text,
        templateId: 'bulk_campaign',
    }
}
