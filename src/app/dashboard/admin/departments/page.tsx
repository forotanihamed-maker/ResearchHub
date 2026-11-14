/*src/app/dashboard/admin/depatments/page.tsx */
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { TopBar } from "@/components/layout/TopBar";
import { ArrowLeft, Building2 } from "lucide-react";
import { getDepartmentLabel } from "@/lib/validation";

export default function AdminDepartmentsPage() {
  const [selected, setSelected] = useState<string[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    fetch("/api/admin/departments")
      .then((r) => r.json())
      .then((data) => setSelected(data.selected ?? []))
      .catch(() => setMessage("Failed to load departments"))
      .finally(() => setLoaded(true));
  }, []);

  return (
    <div>
      <TopBar
        title="Departments"
        subtitle="Departments managed by this administrator"
      />
      <main className="p-6 lg:p-8">
        <div className="mx-auto max-w-3xl space-y-6">
          <Link
            href="/dashboard/admin"
            className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-slate-900"
          >
            <ArrowLeft size={16} /> Back to Admin Panel
          </Link>
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-start gap-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <Building2 size={20} />
              </div>
              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  Managed Departments
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Students, faculty, and projects outside this scope will not appear in this administrator’s dashboard.
                  
                </p>
              </div>
            </div>
            {loaded && selected.length === 0 && !message ? (
              <p className="mt-6 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
                No department has been assigned to you. Please contact the system owner.
                 
              </p>
            ) : (
              <div className="mt-6 flex flex-wrap gap-3">
                {selected.map((department) => (
                  <span
                    key={department}
                    className="rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2 text-sm font-medium text-indigo-800"
                  >
                    {getDepartmentLabel(department)}
                  </span>
                ))}
              </div>
            )}
            <p className="mt-6 border-t border-slate-100 pt-5 text-sm text-slate-500">
              Contact the system owner to change your departments.
            </p>
            {message && (
              <p className="mt-4 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600">
                {message}
              </p>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
