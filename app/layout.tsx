import type { Metadata } from "next"
import "./globals.css"
import { ToastProvider } from "@/components/shared/ToastProvider"
import { MotionProvider } from "@/components/motion/MotionProvider"
import { SessionAuthProvider } from "@/components/SessionAuthProvider"

const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://hirezium.com'

export const metadata: Metadata = {
    metadataBase: new URL(baseUrl),
    title: {
        default: "Hirezium — Where Talent Meets Opportunity",
        template: "%s | Hirezium"
    },
    description: "Hirezium is a modern digital recruitment platform connecting aspiring professionals with employers. We simplify job discovery, candidate applications, and talent outreach through technology and digital innovation.",
    icons: {
        icon: '/icon-transparent.png',
        apple: '/icon-transparent.png',
    },
    openGraph: {
        title: "Hirezium — Where Talent Meets Opportunity",
        description: "Modern digital recruitment platform connecting aspiring professionals with employers. Discover jobs, hire talent, and simplify your hiring process.",
        url: baseUrl,
        siteName: "Hirezium",
        images: [
            {
                url: '/icon-transparent.png',
                width: 512,
                height: 512,
                alt: 'Hirezium Logo',
            },
        ],
        locale: 'en_US',
        type: 'website',
    },
    twitter: {
        card: 'summary_large_image',
        title: "Hirezium — Where Talent Meets Opportunity",
        description: "Digital recruitment and job discovery platform connecting talent with opportunities.",
        images: ['/icon-transparent.png'],
    },
}

export default function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode
}>) {
    return (
        <html lang="en">
            <body className="font-sans antialiased bg-[#FAF9F6] text-[#0B2536] overflow-x-hidden">
                <SessionAuthProvider>
                    <MotionProvider>
                        <ToastProvider>{children}</ToastProvider>
                    </MotionProvider>
                </SessionAuthProvider>
            </body>
        </html>
    )
}
