"use client";

import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Eye, EyeOff, CheckCircle2, Lock, AlertCircle, ArrowLeft, ArrowRight } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";

function ResetPasswordContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token");

  const [passwords, setPasswords] = useState({
    password: "",
    confirmPassword: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!token) {
      setError("Missing reset token. Please request a new password reset link.");
    }
  }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setMessage("");

    if (passwords.password !== passwords.confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    if (passwords.password.length < 8) {
      setError("Password must be at least 8 characters long");
      return;
    }

    setLoading(true);

    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          password: passwords.password,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Failed to reset password");
      }

      setMessage(data.message);
      setPasswords({ password: "", confirmPassword: "" });
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#061D29] flex flex-col justify-between relative overflow-hidden font-sans">
      {/* Top Light Ribbons / Ambient Glow */}
      <div className="absolute -top-32 -left-32 w-96 h-96 bg-[#247B83]/20 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-32 -right-32 w-96 h-96 bg-[#B9F12F]/10 rounded-full blur-3xl pointer-events-none" />

      {/* Top Header */}
      <header className="relative z-10 w-full max-w-7xl mx-auto px-6 py-6 flex items-center justify-between">
        <BrandLogo taglineOnMobile={true} />

        <div className="flex items-center gap-3">
          <Link
            href="/auth/login"
            className="px-4 py-2 rounded-full text-xs font-semibold text-white/90 hover:text-white border border-white/15 hover:border-white/30 bg-white/5 transition-all"
          >
            Sign In
          </Link>
        </div>
      </header>

      {/* Main Auth Split Card Container */}
      <main className="relative z-10 w-full max-w-4xl mx-auto px-4 py-8 flex items-center justify-center">
        <div className="w-full bg-[#0B3048]/80 backdrop-blur-xl border border-white/15 rounded-3xl p-3 sm:p-4 shadow-2xl shadow-black/40 grid grid-cols-1 md:grid-cols-2 overflow-hidden gap-3">
          {/* Left Column: Dark Glass Illustration Panel */}
          <div className="relative rounded-2xl bg-gradient-to-br from-[#082733]/90 via-[#0B3048]/80 to-[#061D29]/90 border border-white/10 p-8 flex flex-col justify-between overflow-hidden min-h-[360px] md:min-h-[440px]">
            <div className="absolute -top-16 -right-16 w-48 h-48 bg-[#B9F12F]/15 rounded-full blur-2xl pointer-events-none" />
            <div className="absolute -bottom-16 -left-16 w-48 h-48 bg-[#247B83]/30 rounded-full blur-2xl pointer-events-none" />

            <div className="relative z-10 space-y-2">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold tracking-widest text-[#B9F12F] uppercase">Account Security</span>
                <div className="h-0.5 w-6 bg-[#B9F12F]" />
              </div>
              <h2 className="text-2xl sm:text-3xl font-heading font-extrabold text-white tracking-tight leading-snug">
                Set a New <br />
                <span className="text-[#B9F12F]">Secure Password</span>
              </h2>
              <p className="text-xs text-[#A9BEC7] max-w-xs leading-relaxed pt-1">
                Choose a strong combination of letters, numbers, and symbols to protect your account.
              </p>
            </div>

            {/* 3D Envelope Artwork */}
            <div className="relative z-10 my-4 flex items-center justify-center">
              <div className="relative w-44 h-40 sm:w-52 sm:h-44 transition-transform duration-500 hover:scale-105">
                <Image
                  src="/assets/login/Login-hero.png"
                  alt="3D Security Verification"
                  fill
                  className="object-contain drop-shadow-2xl"
                  priority
                />
              </div>
            </div>

            <div className="relative z-10 pt-2 border-t border-white/10 flex items-center justify-between text-[11px] text-[#A9BEC7]">
              <span>Protected by Hirezium Security</span>
              <span className="text-[#B9F12F]">256-bit SSL</span>
            </div>
          </div>

          {/* Right Column: Soft Pearl Form Panel */}
          <div className="bg-[#FAF9F6] rounded-2xl p-6 sm:p-8 flex flex-col justify-center">
            <div className="space-y-1 mb-6">
              <div className="flex items-center gap-2 mb-3">
                <img
                  src="/icon-transparent.png"
                  alt="Hirezium"
                  className="w-7 h-7 object-contain"
                />
                <span className="text-sm font-heading font-bold text-[#0B2536]">
                  Hirezium
                </span>
              </div>
              <h1 className="text-2xl font-heading font-extrabold text-[#0B2536] tracking-tight">
                Reset Password
              </h1>
              <p className="text-xs text-[#536775]">
                Enter a new secure password for your account.
              </p>
            </div>

            {!token && !message ? (
              <div className="space-y-4">
                <div className="bg-red-50 border border-red-200 text-red-700 px-3 py-2.5 rounded-xl text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>Missing or invalid reset token. Please request a new link.</span>
                </div>
                <Button
                  asChild
                  className="w-full h-11 rounded-xl bg-[#0B3048] hover:bg-[#061D29] text-white font-semibold text-xs shadow-md transition-all"
                >
                  <Link href="/auth/forgot-password" className="flex items-center justify-center gap-1.5">
                    <span>Request New Reset Link</span>
                  </Link>
                </Button>
              </div>
            ) : message ? (
              <div className="space-y-5">
                <div className="bg-[#EBF7EE] border border-[#A3E0B5] rounded-xl p-4 flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-[#16855B] shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="text-xs font-bold text-[#16855B]">Password Updated</p>
                    <p className="text-xs text-[#2E6B47] leading-relaxed">{message}</p>
                  </div>
                </div>
                <Button
                  asChild
                  className="w-full h-11 rounded-xl bg-[#B9F12F] hover:bg-[#a8df24] text-[#0B3048] font-bold text-xs shadow-md hover:shadow-lg transition-all"
                >
                  <Link href="/auth/login" className="flex items-center justify-center gap-1.5">
                    <span>Sign In Now</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                {error && (
                  <div className="bg-red-50 border border-red-200 text-red-700 px-3 py-2.5 rounded-xl text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label htmlFor="password" className="text-xs font-bold text-[#0B2536]">
                    New Password <span className="text-red-500">*</span>
                  </Label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#8C877A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      placeholder="••••••••"
                      value={passwords.password}
                      onChange={(e) =>
                        setPasswords({ ...passwords, password: e.target.value })
                      }
                      className="h-11 pl-10 pr-10 bg-white border-[#DDDCD5] focus:border-[#0B3048] rounded-xl text-xs text-[#0B2536]"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8C877A] hover:text-[#0B2536] transition-colors"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                  <p className="text-[11px] text-[#8C877A]">Minimum 8 characters</p>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="confirmPassword" className="text-xs font-bold text-[#0B2536]">
                    Confirm New Password <span className="text-red-500">*</span>
                  </Label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#8C877A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <Input
                      id="confirmPassword"
                      type="password"
                      placeholder="••••••••"
                      value={passwords.confirmPassword}
                      onChange={(e) =>
                        setPasswords({
                          ...passwords,
                          confirmPassword: e.target.value,
                        })
                      }
                      className="h-11 pl-10 bg-white border-[#DDDCD5] focus:border-[#0B3048] rounded-xl text-xs text-[#0B2536]"
                      required
                    />
                  </div>
                </div>

                <Button
                  type="submit"
                  disabled={loading}
                  className="w-full h-11 rounded-xl bg-[#B9F12F] hover:bg-[#a8df24] text-[#0B3048] font-bold text-xs shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 mt-2"
                >
                  {loading ? (
                    <span>Resetting Password...</span>
                  ) : (
                    <>
                      <span>Reset Password</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </>
                  )}
                </Button>

                <div className="pt-2 text-center">
                  <Link
                    href="/auth/login"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#536775] hover:text-[#0B3048] transition-colors"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Back to Sign In</span>
                  </Link>
                </div>
              </form>
            )}
          </div>
        </div>
      </main>

      {/* Bottom Footer Note */}
      <footer className="relative z-10 w-full max-w-7xl mx-auto px-6 py-4 text-center">
        <p className="text-[11px] text-[#A9BEC7]">
          &copy; {new Date().getFullYear()} Hirezium. All rights reserved. Where Talent Meets Opportunity.
        </p>
      </footer>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#061D29] flex items-center justify-center p-4 text-white">
          Loading...
        </div>
      }
    >
      <ResetPasswordContent />
    </Suspense>
  );
}
