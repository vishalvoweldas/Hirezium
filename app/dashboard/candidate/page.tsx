import { redirect } from 'next/navigation'

export default function DashboardCandidateRedirect() {
    redirect('/candidate/home')
}
