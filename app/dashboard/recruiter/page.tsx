"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Briefcase, Users, FileText, LogOut, BarChart } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";

export default function RecruiterDashboard() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [stats, setStats] = useState({
    totalJobs: 0,
    activeJobs: 0,
    totalApplicants: 0,
  });

  useEffect(() => {
    checkAuth();
    fetchStats();
  }, []);

  const checkAuth = async () => {
    const token = localStorage.getItem("token");
    if (!token) {
      router.push("/auth/login");
      return;
    }

    try {
      const res = await fetch("/api/auth/me", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error("Unauthorized");
      const data = await res.json();

      if (data.user.role !== "RECRUITER" && data.user.role !== "ADMIN") {
        router.push("/candidate/home");
        return;
      }

      setUser(data.user);
    } catch (error) {
      router.push("/auth/login");
    }
  };

  const fetchStats = async () => {
    const token = localStorage.getItem("token");
    try {
      const res = await fetch("/api/jobs?mine=true", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      const myJobs = data.jobs || [];

      const newStats = {
        totalJobs: myJobs.length,
        activeJobs: myJobs.filter((j: any) => j.isActive).length,
        totalApplicants: myJobs.reduce(
          (sum: number, j: any) => sum + (j.applicantCount || 0),
          0,
        ),
      };

      setStats(newStats);
    } catch (error) {
      console.error("Failed to fetch stats:", error);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    router.push("/");
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] font-sans">
      {/* Navbar */}
      <nav className="gradient-primary text-white border-b border-white/10 shadow-sm sticky top-0 z-50">
        <div className="container mx-auto px-4 py-3 flex items-center justify-between">
          <BrandLogo size="default" />
          <div className="flex items-center gap-3">
            <span className="text-xs text-[#F2F0E9]/75 font-medium border-l border-white/15 pl-3">
              {user?.profile?.companyName || "Recruiter Workspace"}
            </span>
            <Button
              variant="ghost"
              size="sm"
              className="text-[#F2F0E9] hover:bg-white/10 h-8 px-2.5 text-xs font-medium"
              onClick={handleLogout}
            >
              <LogOut className="w-3.5 h-3.5 mr-1" />
              Logout
            </Button>
          </div>
        </div>
      </nav>

      {/* Content */}
      <div className="container mx-auto px-4 py-8 max-w-6xl animate-fade-up">
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-heading font-extrabold text-[#0B3048]">
              Recruiter Workspace
            </h1>
            <p className="text-xs sm:text-sm text-[#4A463B] mt-0.5">
              Manage your advertised job openings and candidate applications
            </p>
          </div>
          <Link href="/dashboard/recruiter/jobs/new">
            <Button size="sm" className="bg-[#B9F12F] text-[#0B3048] hover:bg-[#CCFF33] font-bold h-9 px-4 text-xs shadow-xs transition-all hover:-translate-y-0.5">
              <Briefcase className="w-3.5 h-3.5 mr-1.5 text-[#0B3048]" />
              Post New Opening
            </Button>
          </Link>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
          <Card className="bg-white border-[#E6E2D6] shadow-xs card-hover">
            <CardContent className="p-5 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-[#4A463B] mb-1">Total Jobs</p>
                <div className="text-2xl font-bold font-mono text-[#0B3048]">{stats.totalJobs}</div>
              </div>
              <div className="w-10 h-10 rounded-lg bg-[#0B3048]/10 text-[#0B3048] flex items-center justify-center">
                <Briefcase className="w-5 h-5" />
              </div>
            </CardContent>
          </Card>

          <Card className="bg-white border-[#E6E2D6] shadow-xs card-hover">
            <CardContent className="p-5 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-[#4A463B] mb-1">Active Listings</p>
                <div className="text-2xl font-bold font-mono text-[#0B3048]">
                  {stats.activeJobs}
                </div>
              </div>
              <div className="w-10 h-10 rounded-lg bg-[#B9F12F]/30 text-[#0B3048] flex items-center justify-center">
                <FileText className="w-5 h-5" />
              </div>
            </CardContent>
          </Card>

          <Card className="bg-white border-[#E6E2D6] shadow-xs card-hover">
            <CardContent className="p-5 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-[#4A463B] mb-1">Total Applicants</p>
                <div className="text-2xl font-bold font-mono text-[#0B3048]">{stats.totalApplicants}</div>
              </div>
              <div className="w-10 h-10 rounded-lg bg-[#0B3048]/10 text-[#0B3048] flex items-center justify-center">
                <Users className="w-5 h-5" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Quick Actions Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
          <Card
            className="bg-white border-[#E6E2D6] hover:border-[#0B3048]/40 transition-all cursor-pointer shadow-xs p-5 card-hover"
            onClick={() => router.push("/dashboard/recruiter/jobs/new")}
          >
            <div className="flex items-center gap-2.5 mb-1.5">
              <div className="w-8 h-8 rounded-md bg-[#0B3048] text-[#B9F12F] flex items-center justify-center">
                <Briefcase className="w-4 h-4" />
              </div>
              <CardTitle className="text-sm font-bold text-[#0B3048]">Post New Job</CardTitle>
            </div>
            <p className="text-xs text-[#4A463B] leading-relaxed">
              Create a new job posting to receive candidate applications
            </p>
          </Card>

          <Card
            className="bg-white border-[#E6E2D6] hover:border-[#0B3048]/40 transition-all cursor-pointer shadow-xs p-5 card-hover"
            onClick={() => router.push("/dashboard/recruiter/jobs")}
          >
            <div className="flex items-center gap-2.5 mb-1.5">
              <div className="w-8 h-8 rounded-md bg-[#0B3048] text-[#B9F12F] flex items-center justify-center">
                <FileText className="w-4 h-4" />
              </div>
              <CardTitle className="text-sm font-bold text-[#0B3048]">Manage Jobs</CardTitle>
            </div>
            <p className="text-xs text-[#4A463B] leading-relaxed">View and edit your published job listings</p>
          </Card>

          <Card
            className="bg-white border-[#E6E2D6] hover:border-[#0B3048]/40 transition-all cursor-pointer shadow-xs p-5 card-hover"
            onClick={() => router.push("/dashboard/recruiter/applicants")}
          >
            <div className="flex items-center gap-2.5 mb-1.5">
              <div className="w-8 h-8 rounded-md bg-[#0B3048] text-[#B9F12F] flex items-center justify-center">
                <Users className="w-4 h-4" />
              </div>
              <CardTitle className="text-sm font-bold text-[#0B3048]">View Applicants</CardTitle>
            </div>
            <p className="text-xs text-[#4A463B] leading-relaxed">
              Track applicant pipeline stages and view resumes
            </p>
          </Card>

          <Card
            className="bg-white border-[#E6E2D6] hover:border-[#0B3048]/40 transition-all cursor-pointer shadow-xs p-5 card-hover"
            onClick={() => router.push("/dashboard/recruiter/analytics")}
          >
            <div className="flex items-center gap-2.5 mb-1.5">
              <div className="w-8 h-8 rounded-md bg-[#0B3048] text-[#B9F12F] flex items-center justify-center">
                <BarChart className="w-4 h-4" />
              </div>
              <CardTitle className="text-sm font-bold text-[#0B3048]">Analytics</CardTitle>
            </div>
            <p className="text-xs text-[#4A463B] leading-relaxed">
              Review hiring campaign metrics and candidate volume
            </p>
          </Card>

          <Card
            className="bg-white border-[#E6E2D6] hover:border-[#0B3048]/40 transition-all cursor-pointer shadow-xs p-5 card-hover"
            onClick={() => router.push("/dashboard/recruiter/email")}
          >
            <div className="flex items-center gap-2.5 mb-1.5">
              <div className="w-8 h-8 rounded-md bg-[#0B3048] text-[#B9F12F] flex items-center justify-center">
                <Users className="w-4 h-4" />
              </div>
              <CardTitle className="text-sm font-bold text-[#0B3048]">Email Candidates</CardTitle>
            </div>
            <p className="text-xs text-[#4A463B] leading-relaxed">
              Send updates to applicants via structured email batches
            </p>
          </Card>

          <Card
            className="bg-white border-[#E6E2D6] hover:border-[#0B3048]/40 transition-all cursor-pointer shadow-xs p-5 card-hover"
            onClick={() => router.push("/dashboard/recruiter/profile")}
          >
            <div className="flex items-center gap-2.5 mb-1.5">
              <div className="w-8 h-8 rounded-md bg-[#0B3048] text-[#B9F12F] flex items-center justify-center">
                <Users className="w-4 h-4" />
              </div>
              <CardTitle className="text-sm font-bold text-[#0B3048]">Profile Settings</CardTitle>
            </div>
            <p className="text-xs text-[#4A463B] leading-relaxed">
              Update organization profile and credentials
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}
