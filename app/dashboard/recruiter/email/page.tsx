import BulkEmailComposer from '@/components/shared/BulkEmailComposer'

export default function RecruiterBulkEmailPage() {
    return (
        <BulkEmailComposer
            role="RECRUITER"
            backHref="/dashboard/recruiter"
            backLabel="Recruiter Dashboard"
        />
    )
}
