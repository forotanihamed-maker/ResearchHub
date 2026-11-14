/* src/app/page.tsx */
"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { FlaskConical, ArrowLeft, CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";

export default function HomePage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && user) {
      router.push("/dashboard");
    }
  }, [user, loading, router]);

  if (loading) {
    return (
      <div
        dir="ltr"
        className="min-h-screen bg-slate-900 flex items-center justify-center"
      >
        <div className="text-center">
          <div className="h-12 w-12 rounded-2xl bg-indigo-600 flex items-center justify-center mx-auto mb-4 animate-pulse">
            <FlaskConical size={24} className="text-white" />
          </div>
          <p className="text-slate-400 text-sm">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div
      dir="ltr"
      className="min-h-screen bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900"
    >
      {/* Background */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-0 start-0 w-[800px] h-[800px] bg-indigo-500/10 rounded-full blur-3xl -translate-y-1/2 -translate-x-1/3" />
        <div className="absolute bottom-0 end-0 w-[600px] h-[600px] bg-purple-500/10 rounded-full blur-3xl translate-y-1/3 translate-x-1/3" />
      </div>

      <div className="relative">
        {/* Navigation */}
        <nav className="flex items-center justify-between px-6 sm:px-8 py-5 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-indigo-600 flex items-center justify-center">
              <FlaskConical size={18} className="text-white" />
            </div>

            <span className="font-bold text-white text-lg">ResearchHub</span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <Link href="/auth/login">
              <Button
                variant="ghost"
                className="text-slate-300 hover:text-white hover:bg-white/10"
              >
                Sign in
              </Button>
            </Link>

            <Link href="/auth/register">
              <Button>Sign up</Button>
            </Link>
          </div>
        </nav>

        {/* Hero */}
        <main>
          <section className="max-w-5xl mx-auto px-6 sm:px-8 py-20 sm:py-24 text-center">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-indigo-500/20 border border-indigo-500/30 text-indigo-300 text-sm font-medium mb-8">
              <FlaskConical size={14} />
              University Research Project Management Platform
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-6xl font-bold text-white mb-6 leading-tight">
              Make academic research
              <span className="text-indigo-400"> more organized </span> and
              <span className="text-purple-400"> more accessible </span>
              
            </h1>

            <p className="text-lg sm:text-xl text-slate-400 max-w-3xl mx-auto mb-10 leading-8">
              ResearchHub provides a unified space for faculty and student collaboration,
              research project discovery, application management, and team collaboration.
              designed for team members.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link href="/auth/register">
                <Button size="lg" className="px-8">
                  Get started with ResearchHub
                  <ArrowLeft size={17} className="me-2" />
                </Button>
              </Link>

              <Link href="/auth/login">
                <Button
                  size="lg"
                  variant="outline"
                  className="px-8 border-white/20 text-white hover:bg-white/10"
                >
                  Open demo
                </Button>
              </Link>
            </div>
          </section>

          {/* Problem */}
          <section className="max-w-6xl mx-auto px-6 sm:px-8 pb-20">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="rounded-2xl border border-white/10 bg-white/5 p-7 sm:p-8">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-red-300 mb-3">
                  The Challenge
                </p>

                <h2 className="text-2xl sm:text-3xl font-bold text-white mb-5">
                  Research workflows can be fragmented and difficult to track
                </h2>

                <div className="space-y-4 text-sm sm:text-base text-slate-400 leading-7">
                  <p>
                    In many universities, introducing research projects, finding suitable students,
                    and tracking applications happen across multiple tools.
                     
                  </p>

                  <p>
                    Students may not know about available research opportunities, while
                    faculty may struggle to find interested students and manage
                    applications through fragmented workflows.
                  </p>

                  <p>
                    After a team is formed, project information and communication can become scattered across
                    messaging apps, email, and other tools.
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-indigo-400/20 bg-indigo-500/10 p-7 sm:p-8">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-indigo-300 mb-3">
                  The ResearchHub Solution
                </p>

                <h2 className="text-2xl sm:text-3xl font-bold text-white mb-5">
                  One centralized workspace to manage the entire process
                </h2>

                <div className="space-y-4">
                  {[
                    "A faculty member creates a research project.",
                    "Students discover projects that match their interests and fields.",
                    "A student submits an application to participate.",
                    "The faculty member reviews applications and selects suitable participants.",
                    "Approved members collaborate in the project workspace.",
                  ].map((item) => (
                    <div key={item} className="flex items-start gap-3">
                      <CheckCircle2
                        size={18}
                        className="text-indigo-400 mt-1 shrink-0"
                      />
                      <p className="text-sm sm:text-base text-slate-300 leading-6">
                        {item}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* How it works */}
          <section className="max-w-6xl mx-auto px-6 sm:px-8 pb-20">
            <div className="text-center mb-10">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-indigo-300 mb-3">
                How It Works
              </p>

              <h2 className="text-2xl sm:text-3xl font-bold text-white">
                The research workflow in ResearchHub
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {[
                {
                  number: "1",
                  title: "Project Listing",
                  description:
                    "The faculty member adds the project topic, description, team capacity, and required information.",
                },
                {
                  number: "2",
                  title: "Discover Opportunities",
                  description:
                    "Students browse available projects and find opportunities that fit their interests.",
                },
                {
                  number: "3",
                  title: "Team Formation & Collaboration",
                  description:
                    "Once applications are approved, project members work and communicate in a shared workspace.",
                },
              ].map((item) => (
                <div
                  key={item.number}
                  className="rounded-2xl border border-white/10 bg-white/5 p-6"
                >
                  <div className="h-10 w-10 rounded-xl bg-indigo-600/20 border border-indigo-500/20 flex items-center justify-center text-indigo-300 font-bold mb-5">
                    {item.number}
                  </div>

                  <h3 className="text-lg font-semibold text-white mb-3">
                    {item.title}
                  </h3>

                  <p className="text-sm text-slate-400 leading-7">
                    {item.description}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* Main capabilities */}
          <section className="max-w-6xl mx-auto px-6 sm:px-8 pb-24">
            <div className="rounded-3xl border border-white/10 bg-slate-950/30 p-7 sm:p-10">
              <div className="max-w-2xl mb-10">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-indigo-300 mb-3">
                  Core Features
                </p>

                <h2 className="text-2xl sm:text-3xl font-bold text-white mb-4">
                  Tools that make research project management easier
                </h2>

                <p className="text-slate-400 leading-7">
                  The platform supports different university roles, and each user
                  has access to features relevant to their role.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {[
                  {
                    icon: "🔬",
                    title: "Project Management",
                    description:
                      "Create, browse, and manage research projects in one centralized workspace.",
                  },
                  {
                    icon: "🎯",
                    title: "Find Research Opportunities",
                    description:
                      "Students can discover suitable projects and apply to participate.",
                  },
                  {
                    icon: "👥",
                    title: "Team Management",
                    description:
                      "Manage project members and provide a dedicated space for research teamwork.",
                  },
                  {
                    icon: "💬",
                    title: "Team Communication",
                    description:
                      "Approved project members can communicate in a shared team space.",
                  },
                  {
                    icon: "👤",
                    title: "Research Profiles",
                    description:
                      "Showcase users’ information, interests, and research-related skills.",
                  },
                  {
                    icon: "🛡️",
                    title: "Administration & Oversight",
                    description:
                      "Administrators can view information about users, faculty, and projects within their management scope.",
                  },
                ].map((feature) => (
                  <div
                    key={feature.title}
                    className="rounded-2xl border border-white/10 bg-white/5 p-6 hover:bg-white/10 transition-colors"
                  >
                    <div className="text-3xl mb-4">{feature.icon}</div>

                    <h3 className="font-semibold text-white mb-2">
                      {feature.title}
                    </h3>

                    <p className="text-sm text-slate-400 leading-6">
                      {feature.description}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* CTA */}
          <section className="max-w-4xl mx-auto px-6 sm:px-8 pb-24 text-center">
            <div className="rounded-3xl border border-indigo-400/20 bg-indigo-500/10 p-8 sm:p-12">
              <FlaskConical
                size={32}
                className="text-indigo-400 mx-auto mb-5"
              />

              <h2 className="text-2xl sm:text-3xl font-bold text-white mb-4">
                A More Structured Research Experience
              </h2>

              <p className="text-slate-400 leading-7 max-w-2xl mx-auto mb-7">
                ResearchHub is evolving to better support the real needs of faculty and
                students. The demo is available for evaluation and feedback.
                 
              </p>

              <Link href="/auth/login">
                <Button size="lg" className="px-8">
                  View the Demo
                  <ArrowLeft size={17} className="me-2" />
                </Button>
              </Link>
            </div>
          </section>
        </main>

        {/* Footer */}
        <footer className="border-t border-white/10 px-6 sm:px-8 py-6">
          <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm text-slate-400">
              <FlaskConical size={16} className="text-indigo-400" />
              ResearchHub
            </div>

            <div className="text-center sm:text-right">
              <p className="text-xs text-slate-500">
                University Research Project Management Platform
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Created by <a href="mailto:forotanihamed@gmail.com" className="text-indigo-300 hover:text-white underline underline-offset-2">forotanihamed@gmail.com</a>
              </p>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
