'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
    Sparkles,
    Megaphone,
    FileSpreadsheet,
    BarChart3,
    ArrowLeft,
    CheckCircle2,
    Clock,
    Plus,
    ExternalLink,
    Download,
    DollarSign,
    Briefcase,
    Users,
    Share2,
    RefreshCw,
    Building2,
    Eye,
    FileText,
    TrendingUp
} from 'lucide-react'

export default function AdminCampaignsPage() {
    const [activeTab, setActiveTab] = useState('enquiries')
    const [loading, setLoading] = useState(true)

    // Data states
    const [enquiries, setEnquiries] = useState<any[]>([])
    const [campaigns, setCampaigns] = useState<any[]>([])
    const [availableJobs, setAvailableJobs] = useState<any[]>([])
    const [analytics, setAnalytics] = useState<any>({
        totalCampaigns: 0,
        activeCampaigns: 0,
        completedCampaigns: 0,
        totalAdvertisedJobs: 0,
        totalApplicationsAll: 0,
        totalRevenue: 0,
        pendingPaymentAmount: 0,
        reportsDelivered: 0,
        trafficSources: { instagram: 0, youtube: 0, linkedin: 0, direct_portal: 0, other: 0 },
    })

    // Filter states
    const [enquiryStatusFilter, setEnquiryStatusFilter] = useState('ALL')

    // Create Campaign Form State
    const [showCreateCampaign, setShowCreateCampaign] = useState(false)
    const [campaignForm, setCampaignForm] = useState({
        campaignName: '',
        clientEnquiryId: '',
        clientName: '',
        clientEmail: '',
        companyName: '',
        channels: ['Hirezium Job Portal', 'Instagram Reels'],
        startDate: '',
        endDate: '',
        agreedCharges: 0,
        paymentStatus: 'PENDING',
        paymentReference: '',
        instagramReelUrl: '',
        youtubeVideoUrl: '',
        linkedInPostUrl: '',
        jobIds: [] as string[],
        status: 'ACTIVE',
    })
    const [creatingCampaign, setCreatingCampaign] = useState(false)

    // Report Export & Preview State
    const [selectedReportCampaign, setSelectedReportCampaign] = useState<string>('')
    const [selectedReportJob, setSelectedReportJob] = useState<string>('')
    const [reportStartDate, setReportStartDate] = useState<string>('')
    const [reportEndDate, setReportEndDate] = useState<string>('')
    const [previewApplicants, setPreviewApplicants] = useState<any[]>([])
    const [loadingPreview, setLoadingPreview] = useState(false)
    const [downloadingReport, setDownloadingReport] = useState(false)

    useEffect(() => {
        fetchDashboardData()
    }, [])

    const fetchDashboardData = async () => {
        setLoading(true)
        const token = localStorage.getItem('token')
        try {
            const [enquiriesRes, campaignsRes] = await Promise.all([
                fetch('/api/admin/enquiries', {
                    headers: { Authorization: `Bearer ${token}` },
                }),
                fetch('/api/admin/campaigns', {
                    headers: { Authorization: `Bearer ${token}` },
                }),
            ])

            const enqData = await enquiriesRes.json()
            const campData = await campaignsRes.json()

            setEnquiries(enqData.enquiries || [])
            setCampaigns(campData.campaigns || [])
            setAvailableJobs(campData.availableJobs || [])
            if (campData.analytics) setAnalytics(campData.analytics)
        } catch (error) {
            console.error('Failed to fetch campaign data:', error)
        } finally {
            setLoading(false)
        }
    }

    const handleUpdateEnquiryStatus = async (id: string, newStatus: string) => {
        const token = localStorage.getItem('token')
        try {
            const res = await fetch('/api/admin/enquiries', {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({ id, status: newStatus }),
            })
            if (res.ok) {
                fetchDashboardData()
            }
        } catch (error) {
            alert('Failed to update enquiry status')
        }
    }

    const handleCreateCampaignSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setCreatingCampaign(true)
        const token = localStorage.getItem('token')

        try {
            const res = await fetch('/api/admin/campaigns', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify(campaignForm),
            })
            const data = await res.json()

            if (!res.ok) {
                throw new Error(data.error || 'Failed to create campaign')
            }

            alert('Advertising Campaign created successfully!')
            setShowCreateCampaign(false)
            fetchDashboardData()
        } catch (err: any) {
            alert(err.message || 'Error creating campaign')
        } finally {
            setCreatingCampaign(false)
        }
    }

    const handlePopulateFromEnquiry = (enquiry: any) => {
        setCampaignForm({
            campaignName: `${enquiry.companyName} Campaign (${enquiry.referenceId})`,
            clientEnquiryId: enquiry.id,
            clientName: enquiry.contactPerson,
            clientEmail: enquiry.email,
            companyName: enquiry.companyName,
            channels: enquiry.preferredChannels || ['Hirezium Job Portal', 'Instagram Reels'],
            startDate: enquiry.campaignStartDate ? enquiry.campaignStartDate.split('T')[0] : '',
            endDate: '',
            agreedCharges: enquiry.quotationAmount || 0,
            paymentStatus: 'PENDING',
            paymentReference: '',
            instagramReelUrl: '',
            youtubeVideoUrl: '',
            linkedInPostUrl: '',
            jobIds: [],
            status: 'ACTIVE',
        })
        setShowCreateCampaign(true)
    }

    const handlePreviewApplicants = async () => {
        setLoadingPreview(true)
        const token = localStorage.getItem('token')
        const params = new URLSearchParams()
        if (selectedReportCampaign) params.append('campaignId', selectedReportCampaign)
        if (selectedReportJob) params.append('jobId', selectedReportJob)
        if (reportStartDate) params.append('startDate', reportStartDate)
        if (reportEndDate) params.append('endDate', reportEndDate)

        try {
            const res = await fetch(`/api/admin/reports/preview?${params.toString()}`, {
                headers: { Authorization: `Bearer ${token}` },
            })
            const data = await res.json()
            setPreviewApplicants(data.applicants || [])
        } catch (error) {
            alert('Failed to preview applicants')
        } finally {
            setLoadingPreview(false)
        }
    }

    const handleDownloadExcelReport = async () => {
        setDownloadingReport(true)
        const token = localStorage.getItem('token')

        try {
            const res = await fetch('/api/admin/reports/export', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({
                    campaignId: selectedReportCampaign || undefined,
                    jobId: selectedReportJob || undefined,
                    startDate: reportStartDate || undefined,
                    endDate: reportEndDate || undefined,
                }),
            })

            if (!res.ok) {
                const errData = await res.json()
                throw new Error(errData.error || 'Failed to export report')
            }

            const blob = await res.blob()
            const url = window.URL.createObjectURL(blob)
            const a = document.createElement('a')
            a.href = url
            a.download = `Hirezium_Applicant_Report_${new Date().toISOString().split('T')[0]}.xlsx`
            document.body.appendChild(a)
            a.click()
            a.remove()
            window.URL.revokeObjectURL(url)
        } catch (err: any) {
            alert(err.message || 'Error exporting Excel report')
        } finally {
            setDownloadingReport(false)
        }
    }

    const handleToggleReportDelivered = async (campaignId: string, currentStatus: boolean) => {
        const token = localStorage.getItem('token')
        try {
            await fetch('/api/admin/campaigns', {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({
                    id: campaignId,
                    reportDelivered: !currentStatus,
                }),
            })
            fetchDashboardData()
        } catch (error) {
            alert('Failed to update report delivery status')
        }
    }

    const filteredEnquiries = enquiries.filter((e) => {
        if (enquiryStatusFilter === 'ALL') return true
        return e.status === enquiryStatusFilter
    })

    return (
        <div className="min-h-screen bg-slate-50 font-sans">
            {/* Navbar */}
            <nav className="gradient-primary text-white">
                <div className="container mx-auto px-4 py-4 flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <Link href="/dashboard/admin" className="flex items-center gap-1.5 hover:opacity-80 transition-opacity text-sm font-medium">
                            <ArrowLeft className="w-4 h-4" />
                            <span>Dashboard</span>
                        </Link>
                        <span className="text-white/40">|</span>
                        <div className="flex items-center gap-2">
                            <Megaphone className="w-5 h-5 text-amber-300" />
                            <h1 className="text-lg md:text-xl font-heading font-bold">Campaign &amp; Client Management</h1>
                        </div>
                    </div>
                    <Button
                        size="sm"
                        onClick={() => {
                            setCampaignForm({
                                campaignName: '',
                                clientEnquiryId: '',
                                clientName: '',
                                clientEmail: '',
                                companyName: '',
                                channels: ['Hirezium Job Portal', 'Instagram Reels'],
                                startDate: '',
                                endDate: '',
                                agreedCharges: 0,
                                paymentStatus: 'PENDING',
                                paymentReference: '',
                                instagramReelUrl: '',
                                youtubeVideoUrl: '',
                                linkedInPostUrl: '',
                                jobIds: [],
                                status: 'ACTIVE',
                            })
                            setShowCreateCampaign(true)
                        }}
                        className="bg-amber-400 text-slate-950 hover:bg-amber-300 font-bold text-xs"
                    >
                        <Plus className="w-3.5 h-3.5 mr-1" />
                        New Campaign
                    </Button>
                </div>
            </nav>

            <div className="container mx-auto px-4 py-8 max-w-7xl">
                {/* Metric Cards Row */}
                <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-4 mb-8">
                    <Card className="bg-white border-gray-200 shadow-sm p-4">
                        <span className="text-[11px] text-gray-500 font-medium block">Total Campaigns</span>
                        <span className="text-2xl font-heading font-bold text-gray-900 mt-1 block">{analytics.totalCampaigns}</span>
                    </Card>

                    <Card className="bg-white border-gray-200 shadow-sm p-4">
                        <span className="text-[11px] text-gray-500 font-medium block">Active Campaigns</span>
                        <span className="text-2xl font-heading font-bold text-teal-700 mt-1 block">{analytics.activeCampaigns}</span>
                    </Card>

                    <Card className="bg-white border-gray-200 shadow-sm p-4">
                        <span className="text-[11px] text-gray-500 font-medium block">Total Applications</span>
                        <span className="text-2xl font-heading font-bold text-primary-dark mt-1 block">{analytics.totalApplicationsAll}</span>
                    </Card>

                    <Card className="bg-white border-gray-200 shadow-sm p-4">
                        <span className="text-[11px] text-gray-500 font-medium block">Advertised Jobs</span>
                        <span className="text-2xl font-heading font-bold text-gray-900 mt-1 block">{analytics.totalAdvertisedJobs}</span>
                    </Card>

                    <Card className="bg-white border-gray-200 shadow-sm p-4">
                        <span className="text-[11px] text-gray-500 font-medium block">Campaign Revenue</span>
                        <span className="text-2xl font-heading font-bold text-green-700 mt-1 block">₹{analytics.totalRevenue.toLocaleString()}</span>
                    </Card>

                    <Card className="bg-white border-gray-200 shadow-sm p-4">
                        <span className="text-[11px] text-gray-500 font-medium block">Pending Payments</span>
                        <span className="text-2xl font-heading font-bold text-amber-700 mt-1 block">₹{analytics.pendingPaymentAmount.toLocaleString()}</span>
                    </Card>

                    <Card className="bg-white border-gray-200 shadow-sm p-4">
                        <span className="text-[11px] text-gray-500 font-medium block">Reports Delivered</span>
                        <span className="text-2xl font-heading font-bold text-blue-700 mt-1 block">{analytics.reportsDelivered}</span>
                    </Card>
                </div>

                {/* Create Campaign Modal / Card */}
                {showCreateCampaign && (
                    <Card className="border-teal-300 bg-teal-50/20 mb-8 shadow-md">
                        <CardHeader className="bg-white border-b border-gray-100 flex flex-row items-center justify-between">
                            <div>
                                <CardTitle className="text-lg">Create New Advertising Campaign</CardTitle>
                                <CardDescription className="text-xs">
                                    Set up campaign details, promotional channels, agreed charges and link published jobs.
                                </CardDescription>
                            </div>
                            <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setShowCreateCampaign(false)}
                                className="text-xs text-gray-500 hover:text-gray-800"
                            >
                                Cancel
                            </Button>
                        </CardHeader>
                        <CardContent className="p-6 bg-white">
                            <form onSubmit={handleCreateCampaignSubmit} className="space-y-4">
                                <div className="grid md:grid-cols-2 gap-4">
                                    <div className="space-y-1.5">
                                        <Label className="text-xs font-semibold">Campaign Name *</Label>
                                        <Input
                                            placeholder="e.g. Q4 Tech Hiring Campaign"
                                            value={campaignForm.campaignName}
                                            onChange={(e) => setCampaignForm({ ...campaignForm, campaignName: e.target.value })}
                                            required
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label className="text-xs font-semibold">Company Name *</Label>
                                        <Input
                                            placeholder="e.g. TechCorp Solutions"
                                            value={campaignForm.companyName}
                                            onChange={(e) => setCampaignForm({ ...campaignForm, companyName: e.target.value })}
                                            required
                                        />
                                    </div>
                                </div>

                                <div className="grid md:grid-cols-2 gap-4">
                                    <div className="space-y-1.5">
                                        <Label className="text-xs font-semibold">Client Name *</Label>
                                        <Input
                                            placeholder="Contact Person"
                                            value={campaignForm.clientName}
                                            onChange={(e) => setCampaignForm({ ...campaignForm, clientName: e.target.value })}
                                            required
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label className="text-xs font-semibold">Client Email *</Label>
                                        <Input
                                            type="email"
                                            placeholder="client@company.com"
                                            value={campaignForm.clientEmail}
                                            onChange={(e) => setCampaignForm({ ...campaignForm, clientEmail: e.target.value })}
                                            required
                                        />
                                    </div>
                                </div>

                                <div className="grid md:grid-cols-3 gap-4">
                                    <div className="space-y-1.5">
                                        <Label className="text-xs font-semibold">Agreed Charges (₹)</Label>
                                        <Input
                                            type="number"
                                            placeholder="e.g. 15000"
                                            value={campaignForm.agreedCharges}
                                            onChange={(e) => setCampaignForm({ ...campaignForm, agreedCharges: parseFloat(e.target.value) || 0 })}
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label className="text-xs font-semibold">Payment Status</Label>
                                        <select
                                            value={campaignForm.paymentStatus}
                                            onChange={(e) => setCampaignForm({ ...campaignForm, paymentStatus: e.target.value })}
                                            className="w-full h-10 px-3 rounded-md border border-input text-xs"
                                        >
                                            <option value="PENDING">Pending</option>
                                            <option value="PARTIAL">Partial</option>
                                            <option value="PAID">Paid</option>
                                            <option value="REFUNDED">Refunded</option>
                                        </select>
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label className="text-xs font-semibold">Campaign Status</Label>
                                        <select
                                            value={campaignForm.status}
                                            onChange={(e) => setCampaignForm({ ...campaignForm, status: e.target.value })}
                                            className="w-full h-10 px-3 rounded-md border border-input text-xs"
                                        >
                                            <option value="ACTIVE">Active</option>
                                            <option value="SCHEDULED">Scheduled</option>
                                            <option value="COMPLETED">Completed</option>
                                            <option value="PAUSED">Paused</option>
                                        </select>
                                    </div>
                                </div>

                                <div className="grid md:grid-cols-3 gap-4">
                                    <div className="space-y-1.5">
                                        <Label className="text-xs font-semibold">Instagram Reel URL</Label>
                                        <Input
                                            placeholder="https://instagram.com/reel/..."
                                            value={campaignForm.instagramReelUrl}
                                            onChange={(e) => setCampaignForm({ ...campaignForm, instagramReelUrl: e.target.value })}
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label className="text-xs font-semibold">YouTube Video URL</Label>
                                        <Input
                                            placeholder="https://youtube.com/watch?v=..."
                                            value={campaignForm.youtubeVideoUrl}
                                            onChange={(e) => setCampaignForm({ ...campaignForm, youtubeVideoUrl: e.target.value })}
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label className="text-xs font-semibold">LinkedIn Post URL</Label>
                                        <Input
                                            placeholder="https://linkedin.com/posts/..."
                                            value={campaignForm.linkedInPostUrl}
                                            onChange={(e) => setCampaignForm({ ...campaignForm, linkedInPostUrl: e.target.value })}
                                        />
                                    </div>
                                </div>

                                {/* Associate Jobs */}
                                <div className="space-y-2 pt-2">
                                    <Label className="text-xs font-semibold">Link Published Jobs to this Campaign</Label>
                                    <div className="max-h-36 overflow-y-auto border rounded-lg p-2.5 space-y-2 bg-slate-50">
                                        {availableJobs.length === 0 ? (
                                            <p className="text-xs text-gray-500">No jobs published on the portal yet.</p>
                                        ) : (
                                            availableJobs.map((job) => {
                                                const checked = campaignForm.jobIds.includes(job.id)
                                                return (
                                                    <label key={job.id} className="flex items-center gap-2 text-xs text-gray-700 cursor-pointer">
                                                        <input
                                                            type="checkbox"
                                                            checked={checked}
                                                            onChange={(e) => {
                                                                if (e.target.checked) {
                                                                    setCampaignForm({ ...campaignForm, jobIds: [...campaignForm.jobIds, job.id] })
                                                                } else {
                                                                    setCampaignForm({ ...campaignForm, jobIds: campaignForm.jobIds.filter((id) => id !== job.id) })
                                                                }
                                                            }}
                                                            className="rounded border-gray-300"
                                                        />
                                                        <span className="font-medium text-gray-900">{job.title}</span>
                                                        <span className="text-gray-400">({job.applications} applicants)</span>
                                                    </label>
                                                )
                                            })
                                        )}
                                    </div>
                                </div>

                                <div className="flex justify-end gap-2 pt-3">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={() => setShowCreateCampaign(false)}
                                    >
                                        Cancel
                                    </Button>
                                    <Button
                                        type="submit"
                                        size="sm"
                                        disabled={creatingCampaign}
                                        className="btn-primary"
                                    >
                                        {creatingCampaign ? 'Creating...' : 'Save & Launch Campaign'}
                                    </Button>
                                </div>
                            </form>
                        </CardContent>
                    </Card>
                )}

                {/* Main Tabs */}
                <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
                    <TabsList className="bg-white border p-1 shadow-sm">
                        <TabsTrigger value="enquiries" className="data-[state=active]:bg-primary-dark data-[state=active]:text-white">
                            <FileText className="w-4 h-4 mr-2" />
                            Client Enquiries ({enquiries.length})
                        </TabsTrigger>
                        <TabsTrigger value="campaigns" className="data-[state=active]:bg-primary-dark data-[state=active]:text-white">
                            <Megaphone className="w-4 h-4 mr-2" />
                            Advertising Campaigns ({campaigns.length})
                        </TabsTrigger>
                        <TabsTrigger value="reports" className="data-[state=active]:bg-primary-dark data-[state=active]:text-white">
                            <FileSpreadsheet className="w-4 h-4 mr-2" />
                            Applicant Reports (Excel Export)
                        </TabsTrigger>
                        <TabsTrigger value="analytics" className="data-[state=active]:bg-primary-dark data-[state=active]:text-white">
                            <BarChart3 className="w-4 h-4 mr-2" />
                            Campaign Analytics &amp; UTM
                        </TabsTrigger>
                    </TabsList>

                    {/* Tab 1: Client Enquiries */}
                    <TabsContent value="enquiries">
                        <Card>
                            <CardHeader className="flex flex-row items-center justify-between">
                                <div>
                                    <CardTitle className="text-lg">Client Hiring Requirements &amp; Enquiries</CardTitle>
                                    <CardDescription className="text-xs">
                                        Submitted requests from the /hire-talent public form awaiting review and quotation.
                                    </CardDescription>
                                </div>
                                <div className="flex items-center gap-2">
                                    <Label className="text-xs text-gray-500">Status:</Label>
                                    <select
                                        value={enquiryStatusFilter}
                                        onChange={(e) => setEnquiryStatusFilter(e.target.value)}
                                        className="h-8 px-2 border rounded text-xs bg-white"
                                    >
                                        <option value="ALL">All Statuses</option>
                                        <option value="NEW_ENQUIRY">New Enquiry</option>
                                        <option value="UNDER_REVIEW">Under Review</option>
                                        <option value="CLIENT_CONTACTED">Client Contacted</option>
                                        <option value="QUOTATION_SHARED">Quotation Shared</option>
                                        <option value="CONFIRMED">Confirmed</option>
                                        <option value="JOB_PUBLISHED">Job Published</option>
                                        <option value="PROMOTION_IN_PROGRESS">Promotion In Progress</option>
                                        <option value="COMPLETED">Completed</option>
                                        <option value="CANCELLED">Cancelled</option>
                                    </select>
                                </div>
                            </CardHeader>
                            <CardContent>
                                {loading ? (
                                    <div className="py-12 text-center text-gray-500">Loading client enquiries...</div>
                                ) : filteredEnquiries.length === 0 ? (
                                    <div className="py-12 text-center text-gray-500">
                                        <FileText className="w-12 h-12 mx-auto text-gray-300 mb-2" />
                                        <p className="text-sm font-medium">No enquiries match the selected filter</p>
                                    </div>
                                ) : (
                                    <div className="space-y-4">
                                        {filteredEnquiries.map((enq) => (
                                            <div key={enq.id} className="p-5 border rounded-xl bg-white shadow-sm hover:border-gray-300 transition-all space-y-3">
                                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-gray-100">
                                                    <div>
                                                        <div className="flex items-center gap-2.5">
                                                            <span className="font-mono text-xs font-bold text-primary-dark bg-teal-50 px-2.5 py-0.5 rounded border border-teal-200">
                                                                {enq.referenceId}
                                                            </span>
                                                            <h3 className="font-heading font-bold text-base text-gray-900">{enq.companyName}</h3>
                                                            {enq.isConfidential && (
                                                                <Badge variant="outline" className="text-[10px] text-amber-700 border-amber-300 bg-amber-50">
                                                                    Confidential
                                                                </Badge>
                                                            )}
                                                        </div>
                                                        <p className="text-xs text-gray-500 mt-1">
                                                            Contact: <strong>{enq.contactPerson}</strong> ({enq.designation}) • Email: {enq.email} • Phone: {enq.phone}
                                                        </p>
                                                    </div>

                                                    <div className="flex items-center gap-2 shrink-0">
                                                        <select
                                                            value={enq.status}
                                                            onChange={(e) => handleUpdateEnquiryStatus(enq.id, e.target.value)}
                                                            className="h-8 px-2 rounded border border-gray-200 text-xs font-medium bg-slate-50"
                                                        >
                                                            <option value="NEW_ENQUIRY">New Enquiry</option>
                                                            <option value="UNDER_REVIEW">Under Review</option>
                                                            <option value="CLIENT_CONTACTED">Client Contacted</option>
                                                            <option value="QUOTATION_SHARED">Quotation Shared</option>
                                                            <option value="AWAITING_CONFIRMATION">Awaiting Confirmation</option>
                                                            <option value="CONFIRMED">Confirmed</option>
                                                            <option value="AWAITING_PAYMENT">Awaiting Payment</option>
                                                            <option value="PAYMENT_RECEIVED">Payment Received</option>
                                                            <option value="CAMPAIGN_SCHEDULED">Campaign Scheduled</option>
                                                            <option value="JOB_PUBLISHED">Job Published</option>
                                                            <option value="PROMOTION_IN_PROGRESS">Promotion In Progress</option>
                                                            <option value="COLLECTING_APPLICATIONS">Collecting Applications</option>
                                                            <option value="REPORT_PREPARED">Report Prepared</option>
                                                            <option value="REPORT_DELIVERED">Report Delivered</option>
                                                            <option value="COMPLETED">Completed</option>
                                                            <option value="CANCELLED">Cancelled</option>
                                                        </select>

                                                        <Button
                                                            size="sm"
                                                            variant="outline"
                                                            onClick={() => handlePopulateFromEnquiry(enq)}
                                                            className="text-xs h-8 text-primary-dark"
                                                        >
                                                            <Plus className="w-3.5 h-3.5 mr-1" />
                                                            Create Campaign
                                                        </Button>
                                                    </div>
                                                </div>

                                                {/* Preferred Channels & Urgency */}
                                                <div className="flex flex-wrap gap-2 text-xs">
                                                    <span className="text-gray-500 font-medium">Channels:</span>
                                                    {enq.preferredChannels?.map((ch: string) => (
                                                        <Badge key={ch} variant="secondary" className="text-[10px] bg-slate-100 text-slate-700">
                                                            {ch}
                                                        </Badge>
                                                    ))}
                                                    {enq.hiringUrgency && (
                                                        <span className="text-gray-400 ml-2">Urgency: {enq.hiringUrgency}</span>
                                                    )}
                                                </div>

                                                {/* Requested Job Roles */}
                                                <div className="pt-2 border-t border-gray-50 space-y-2">
                                                    <span className="text-xs font-semibold text-gray-800 block">
                                                        Requested Job Roles ({enq.jobRoles?.length || 0}):
                                                    </span>
                                                    <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-2">
                                                        {enq.jobRoles?.map((role: any) => (
                                                            <div key={role.id} className="p-2.5 rounded-lg border border-gray-100 bg-slate-50 text-xs">
                                                                <div className="font-semibold text-gray-900">{role.jobTitle}</div>
                                                                <div className="text-gray-500 text-[11px] mt-0.5">
                                                                    Vacancies: {role.vacancies} • {role.workMode || 'On-site'} • {role.salaryRange || 'Salary N/D'}
                                                                </div>
                                                                <div className="text-gray-600 text-[11px] line-clamp-2 mt-1">
                                                                    {role.description}
                                                                </div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </TabsContent>

                    {/* Tab 2: Advertising Campaigns */}
                    <TabsContent value="campaigns">
                        <Card>
                            <CardHeader className="flex flex-row items-center justify-between">
                                <div>
                                    <CardTitle className="text-lg">Active &amp; Scheduled Advertising Campaigns</CardTitle>
                                    <CardDescription className="text-xs">
                                        Track client promotional campaigns across Instagram Reels, YouTube, LinkedIn and the Job Portal.
                                    </CardDescription>
                                </div>
                            </CardHeader>
                            <CardContent>
                                {loading ? (
                                    <div className="py-12 text-center text-gray-500">Loading campaigns...</div>
                                ) : campaigns.length === 0 ? (
                                    <div className="py-12 text-center text-gray-500">
                                        <Megaphone className="w-12 h-12 mx-auto text-gray-300 mb-2" />
                                        <p className="text-sm font-medium">No advertising campaigns launched yet</p>
                                        <p className="text-xs text-gray-400 mt-1">Click &quot;New Campaign&quot; above to launch your first promotional campaign.</p>
                                    </div>
                                ) : (
                                    <div className="space-y-4">
                                        {campaigns.map((camp) => (
                                            <div key={camp.id} className="p-5 border rounded-xl bg-white shadow-sm space-y-4">
                                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                                    <div>
                                                        <div className="flex items-center gap-2">
                                                            <h3 className="font-heading font-bold text-base text-gray-900">{camp.campaignName}</h3>
                                                            <Badge className={
                                                                camp.status === 'ACTIVE'
                                                                    ? 'bg-teal-100 text-teal-800 border-teal-200'
                                                                    : camp.status === 'COMPLETED'
                                                                    ? 'bg-blue-100 text-blue-800 border-blue-200'
                                                                    : 'bg-amber-100 text-amber-800 border-amber-200'
                                                            }>
                                                                {camp.status}
                                                            </Badge>
                                                            <Badge variant="outline" className={
                                                                camp.paymentStatus === 'PAID'
                                                                    ? 'text-green-700 border-green-200 bg-green-50'
                                                                    : 'text-amber-700 border-amber-200 bg-amber-50'
                                                            }>
                                                                {camp.paymentStatus} (₹{camp.agreedCharges.toLocaleString()})
                                                            </Badge>
                                                        </div>
                                                        <p className="text-xs text-gray-500 mt-1">
                                                            Client: <strong>{camp.companyName}</strong> ({camp.clientName} - {camp.clientEmail})
                                                        </p>
                                                    </div>

                                                    <div className="flex items-center gap-2 shrink-0">
                                                        <Button
                                                            size="sm"
                                                            variant="outline"
                                                            className={`text-xs h-8 ${camp.reportDelivered ? 'text-green-700 bg-green-50' : 'text-gray-700'}`}
                                                            onClick={() => handleToggleReportDelivered(camp.id, camp.reportDelivered)}
                                                        >
                                                            {camp.reportDelivered ? '✓ Report Delivered' : 'Mark Report Delivered'}
                                                        </Button>

                                                        <Button
                                                            size="sm"
                                                            className="btn-primary text-xs h-8"
                                                            onClick={() => {
                                                                setSelectedReportCampaign(camp.id)
                                                                setActiveTab('reports')
                                                            }}
                                                        >
                                                            <FileSpreadsheet className="w-3.5 h-3.5 mr-1" />
                                                            Export Applicants ({camp.totalApplications})
                                                        </Button>
                                                    </div>
                                                </div>

                                                {/* Promotion Links */}
                                                <div className="flex flex-wrap items-center gap-4 text-xs pt-2 border-t border-gray-100">
                                                    <span className="font-medium text-gray-500">Promotions:</span>
                                                    {camp.instagramReelUrl && (
                                                        <a
                                                            href={camp.instagramReelUrl}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            className="inline-flex items-center gap-1 text-pink-600 hover:underline font-medium"
                                                        >
                                                            Instagram Reel <ExternalLink className="w-3 h-3" />
                                                        </a>
                                                    )}
                                                    {camp.youtubeVideoUrl && (
                                                        <a
                                                            href={camp.youtubeVideoUrl}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            className="inline-flex items-center gap-1 text-red-600 hover:underline font-medium"
                                                        >
                                                            YouTube Video <ExternalLink className="w-3 h-3" />
                                                        </a>
                                                    )}
                                                    {camp.linkedInPostUrl && (
                                                        <a
                                                            href={camp.linkedInPostUrl}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            className="inline-flex items-center gap-1 text-blue-600 hover:underline font-medium"
                                                        >
                                                            LinkedIn Post <ExternalLink className="w-3 h-3" />
                                                        </a>
                                                    )}
                                                    {!camp.instagramReelUrl && !camp.youtubeVideoUrl && !camp.linkedInPostUrl && (
                                                        <span className="text-gray-400">No social URLs recorded yet</span>
                                                    )}
                                                </div>

                                                {/* Linked Jobs */}
                                                <div className="text-xs text-gray-600">
                                                    <span className="font-semibold text-gray-800">Linked Jobs ({camp.linkedJobs?.length || 0}): </span>
                                                    {camp.linkedJobs?.length === 0 ? (
                                                        <span className="text-gray-400">None linked</span>
                                                    ) : (
                                                        camp.linkedJobs.map((j: any) => (
                                                            <span key={j.id} className="inline-block mr-3 font-medium text-primary-dark">
                                                                • {j.title} ({j._count?.applications || 0} applicants)
                                                            </span>
                                                        ))
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </TabsContent>

                    {/* Tab 3: Applicant Reports (Excel Export) */}
                    <TabsContent value="reports">
                        <Card>
                            <CardHeader>
                                <CardTitle className="text-lg">Generate Structured Excel Applicant Report</CardTitle>
                                <CardDescription className="text-xs">
                                    Filter and export candidate application records into a structured .xlsx report for delivery to clients.
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-6">
                                {/* Filter bar */}
                                <div className="grid md:grid-cols-4 gap-4 p-4 rounded-xl bg-slate-50 border border-gray-200">
                                    <div className="space-y-1.5">
                                        <Label className="text-xs font-semibold">Filter by Campaign</Label>
                                        <select
                                            value={selectedReportCampaign}
                                            onChange={(e) => {
                                                setSelectedReportCampaign(e.target.value)
                                                setSelectedReportJob('')
                                            }}
                                            className="w-full h-9 px-2.5 rounded border border-input text-xs bg-white"
                                        >
                                            <option value="">All Campaigns / No Filter</option>
                                            {campaigns.map((c) => (
                                                <option key={c.id} value={c.id}>
                                                    {c.campaignName} ({c.companyName})
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    <div className="space-y-1.5">
                                        <Label className="text-xs font-semibold">Or Filter by Single Job</Label>
                                        <select
                                            value={selectedReportJob}
                                            onChange={(e) => {
                                                setSelectedReportJob(e.target.value)
                                                setSelectedReportCampaign('')
                                            }}
                                            className="w-full h-9 px-2.5 rounded border border-input text-xs bg-white"
                                        >
                                            <option value="">All Published Jobs</option>
                                            {availableJobs.map((j) => (
                                                <option key={j.id} value={j.id}>
                                                    {j.title}
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    <div className="space-y-1.5">
                                        <Label className="text-xs font-semibold">Start Date (Optional)</Label>
                                        <Input
                                            type="date"
                                            value={reportStartDate}
                                            onChange={(e) => setReportStartDate(e.target.value)}
                                            className="h-9 text-xs"
                                        />
                                    </div>

                                    <div className="space-y-1.5">
                                        <Label className="text-xs font-semibold">End Date (Optional)</Label>
                                        <Input
                                            type="date"
                                            value={reportEndDate}
                                            onChange={(e) => setReportEndDate(e.target.value)}
                                            className="h-9 text-xs"
                                        />
                                    </div>
                                </div>

                                <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={handlePreviewApplicants}
                                        disabled={loadingPreview}
                                        className="text-xs"
                                    >
                                        <Eye className="w-3.5 h-3.5 mr-1" />
                                        {loadingPreview ? 'Loading Preview...' : 'Preview Matching Applicants'}
                                    </Button>

                                    <Button
                                        size="sm"
                                        onClick={handleDownloadExcelReport}
                                        disabled={downloadingReport}
                                        className="bg-green-700 hover:bg-green-800 text-white font-semibold text-xs"
                                    >
                                        <Download className="w-3.5 h-3.5 mr-1" />
                                        {downloadingReport ? 'Generating Excel...' : 'Download Structured Excel Report (.xlsx)'}
                                    </Button>
                                </div>

                                {/* Preview Table */}
                                <div className="border rounded-xl overflow-hidden mt-6">
                                    <div className="bg-gray-50 px-4 py-3 border-b text-xs font-semibold text-gray-700 flex items-center justify-between">
                                        <span>Applicant Preview ({previewApplicants.length} records loaded)</span>
                                        <span className="text-gray-400 font-normal">Click &quot;Preview Matching Applicants&quot; above to refresh list</span>
                                    </div>
                                    {previewApplicants.length === 0 ? (
                                        <div className="py-12 text-center text-xs text-gray-400">
                                            No preview data. Click &quot;Preview Matching Applicants&quot; to review records before exporting.
                                        </div>
                                    ) : (
                                        <div className="max-h-96 overflow-auto">
                                            <table className="w-full text-xs text-left border-collapse">
                                                <thead className="bg-gray-100/70 text-gray-600 sticky top-0">
                                                    <tr>
                                                        <th className="py-2.5 px-3">#</th>
                                                        <th className="py-2.5 px-3">Name</th>
                                                        <th className="py-2.5 px-3">Email</th>
                                                        <th className="py-2.5 px-3">Phone</th>
                                                        <th className="py-2.5 px-3">Location</th>
                                                        <th className="py-2.5 px-3">Experience</th>
                                                        <th className="py-2.5 px-3">Company</th>
                                                        <th className="py-2.5 px-3">Job Applied</th>
                                                        <th className="py-2.5 px-3">Source (UTM)</th>
                                                        <th className="py-2.5 px-3">Resume</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-gray-100">
                                                    {previewApplicants.map((a) => (
                                                        <tr key={a.applicationId} className="hover:bg-slate-50">
                                                            <td className="py-2 px-3 text-gray-400">{a.sNo}</td>
                                                            <td className="py-2 px-3 font-medium text-gray-900">{a.fullName}</td>
                                                            <td className="py-2 px-3 text-gray-600">{a.email}</td>
                                                            <td className="py-2 px-3 text-gray-600">{a.phone}</td>
                                                            <td className="py-2 px-3 text-gray-600">{a.location}</td>
                                                            <td className="py-2 px-3 text-gray-600">{a.experience}</td>
                                                            <td className="py-2 px-3 text-gray-600">{a.currentCompany}</td>
                                                            <td className="py-2 px-3 font-medium text-teal-800">{a.appliedJobTitle}</td>
                                                            <td className="py-2 px-3">
                                                                <Badge variant="secondary" className="text-[10px]">
                                                                    {a.source}
                                                                </Badge>
                                                            </td>
                                                            <td className="py-2 px-3">
                                                                {a.resumeUrl !== 'N/A' ? (
                                                                    <a
                                                                        href={`/api/resume/view?url=${encodeURIComponent(a.resumeUrl)}`}
                                                                        target="_blank"
                                                                        rel="noopener noreferrer"
                                                                        className="text-primary-dark hover:underline font-semibold"
                                                                    >
                                                                        View Resume
                                                                    </a>
                                                                ) : (
                                                                    <span className="text-gray-400">None</span>
                                                                )}
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    )}
                                </div>
                            </CardContent>
                        </Card>
                    </TabsContent>

                    {/* Tab 4: Analytics & UTM Tracking */}
                    <TabsContent value="analytics">
                        <div className="grid md:grid-cols-2 gap-6">
                            {/* Candidate Sources / UTM Tracking */}
                            <Card>
                                <CardHeader>
                                    <CardTitle className="text-lg">Application Traffic by Marketing Channel</CardTitle>
                                    <CardDescription className="text-xs">
                                        Identified candidate sources through campaign UTM parameters and tracking links.
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    <div className="space-y-3 text-xs">
                                        <div>
                                            <div className="flex justify-between font-semibold mb-1">
                                                <span className="text-pink-600">Instagram Reels &amp; Posts</span>
                                                <span>{analytics.trafficSources?.instagram || 0} applicants</span>
                                            </div>
                                            <div className="w-full bg-gray-100 rounded-full h-2">
                                                <div
                                                    className="bg-pink-500 h-2 rounded-full"
                                                    style={{
                                                        width: `${Math.min(100, ((analytics.trafficSources?.instagram || 0) / Math.max(1, analytics.totalApplicationsAll)) * 100)}%`,
                                                    }}
                                                />
                                            </div>
                                        </div>

                                        <div>
                                            <div className="flex justify-between font-semibold mb-1">
                                                <span className="text-red-600">YouTube Shorts &amp; Videos</span>
                                                <span>{analytics.trafficSources?.youtube || 0} applicants</span>
                                            </div>
                                            <div className="w-full bg-gray-100 rounded-full h-2">
                                                <div
                                                    className="bg-red-500 h-2 rounded-full"
                                                    style={{
                                                        width: `${Math.min(100, ((analytics.trafficSources?.youtube || 0) / Math.max(1, analytics.totalApplicationsAll)) * 100)}%`,
                                                    }}
                                                />
                                            </div>
                                        </div>

                                        <div>
                                            <div className="flex justify-between font-semibold mb-1">
                                                <span className="text-blue-600">LinkedIn Promotions</span>
                                                <span>{analytics.trafficSources?.linkedin || 0} applicants</span>
                                            </div>
                                            <div className="w-full bg-gray-100 rounded-full h-2">
                                                <div
                                                    className="bg-blue-600 h-2 rounded-full"
                                                    style={{
                                                        width: `${Math.min(100, ((analytics.trafficSources?.linkedin || 0) / Math.max(1, analytics.totalApplicationsAll)) * 100)}%`,
                                                    }}
                                                />
                                            </div>
                                        </div>

                                        <div>
                                            <div className="flex justify-between font-semibold mb-1">
                                                <span className="text-teal-700">Hirezium Portal / Direct Search</span>
                                                <span>{analytics.trafficSources?.direct_portal || 0} applicants</span>
                                            </div>
                                            <div className="w-full bg-gray-100 rounded-full h-2">
                                                <div
                                                    className="bg-teal-600 h-2 rounded-full"
                                                    style={{
                                                        width: `${Math.min(100, ((analytics.trafficSources?.direct_portal || 0) / Math.max(1, analytics.totalApplicationsAll)) * 100)}%`,
                                                    }}
                                                />
                                            </div>
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>

                            {/* Revenue & Delivery Overview */}
                            <Card>
                                <CardHeader>
                                    <CardTitle className="text-lg">Commercial &amp; Fulfillment Overview</CardTitle>
                                    <CardDescription className="text-xs">
                                        Summary of campaign billings, payment collection, and report deliveries.
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-4 text-xs">
                                    <div className="p-4 rounded-xl border bg-slate-50 space-y-2">
                                        <div className="flex justify-between">
                                            <span className="text-gray-500">Collected Revenue (Paid Campaigns):</span>
                                            <span className="font-bold text-green-700">₹{analytics.totalRevenue?.toLocaleString()}</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-gray-500">Pending Receivables:</span>
                                            <span className="font-bold text-amber-700">₹{analytics.pendingPaymentAmount?.toLocaleString()}</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-gray-500">Applicant Reports Delivered:</span>
                                            <span className="font-bold text-gray-900">{analytics.reportsDelivered} clients</span>
                                        </div>
                                    </div>

                                    <div className="p-4 rounded-xl border border-teal-100 bg-teal-50/50">
                                        <h5 className="font-semibold text-primary-dark mb-1">Business Model Reminder:</h5>
                                        <p className="text-gray-600 text-[11px] leading-relaxed">
                                            Revenue is generated from paid digital advertising and recruitment marketing campaigns. All applicant reports delivered are strictly for the client&apos;s own hiring review.
                                        </p>
                                    </div>
                                </CardContent>
                            </Card>
                        </div>
                    </TabsContent>
                </Tabs>
            </div>
        </div>
    )
}
