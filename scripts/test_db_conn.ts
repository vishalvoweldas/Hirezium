import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function testConnection() {
  try {
    const userCount = await prisma.user.count()
    const jobCount = await prisma.job.count()
    const appCount = await prisma.application.count()
    const contactCount = await prisma.contactEnquiry.count()
    const clientEnquiryCount = await prisma.clientEnquiry.count()
    const campaignCount = await prisma.advertisingCampaign.count()
    const placementCount = await prisma.placementStats.count()
    console.log(JSON.stringify({
      status: 'SUCCESS',
      counts: {
        users: userCount,
        jobs: jobCount,
        applications: appCount,
        contactEnquiries: contactCount,
        clientEnquiries: clientEnquiryCount,
        advertisingCampaigns: campaignCount,
        placementStats: placementCount
      }
    }, null, 2))
  } catch (err: any) {
    console.error(JSON.stringify({ status: 'ERROR', message: err.message }))
    process.exit(1)
  } finally {
    await prisma.$disconnect()
  }
}

testConnection()
