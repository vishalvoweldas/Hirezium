import BulkEmailComposer from '@/components/shared/BulkEmailComposer'

export default function AdminBulkEmailPage() {
    return (
        <BulkEmailComposer
            role="ADMIN"
            backHref="/dashboard/admin"
            backLabel="Admin Dashboard"
            secondaryLinkHref="/dashboard/admin/email-logs"
            secondaryLinkLabel="Email Logs"
        />
    )
}
