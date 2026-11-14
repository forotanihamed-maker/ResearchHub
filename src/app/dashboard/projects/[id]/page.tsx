/*src\app\dashboard\projects\[id]\page.tsx */
"use client";

import { useState, use } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { TopBar } from "@/components/layout/TopBar";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Avatar } from "@/components/ui/Avatar";
import { Modal } from "@/components/ui/Modal";
import { Textarea } from "@/components/ui/Input";
import { Card, CardBody } from "@/components/ui/Card";
import {
  statusColor,
  statusLabel,
  formatDate,
  formatTimeAgo,
} from "@/lib/utils";
import {
  Users,
  Calendar,
  MessageSquare,
  Building2,
  GraduationCap,
  CheckCircle2,
  XCircle,
  Clock,
  ArrowLeft,
  Send,
  UserCheck,
  CheckCircle,
} from "lucide-react";
import Link from "next/link";
import { ChatPanel } from "@/components/projects/ChatPanel";
import { ApplicationsPanel } from "@/components/projects/ApplicationsPanel";
import { ProjectFiles } from "@/components/projects/ProjectFiles";
import { TasksPanel } from "@/components/projects/TasksPanel";
import { MilestonesPanel } from "@/components/projects/MilestonesPanel";
import { RecentActivity } from "@/components/projects/RecentActivity";
import { ProjectOverviewCard } from "@/components/projects/ProjectOverviewCard";
import { messages } from "@/lib/messages.fa";
import { PROJECT_TYPE_LABELS } from "@/lib/validation";

interface ProjectDetail {
  id: number;
  title: string;
  description: string;
  status: string;
  type?: "thesis" | "internship" | "course" | "research";
  creatorId: number;
  creatorRole: "professor" | "student";
  visibility: "public" | "private";
  inviteToken?: string | null;
  inviteLink?: string | null;
  professorId?: number | null;
  professorName: string;
  professorDepartment?: string | null;
  professorUniversity?: string | null;
  professorAvatar?: string | null;
  members: {
    id: number;
    name: string;
    role: string;
    avatar?: string | null;
    department?: string | null;
    joinedAt: string;
  }[];
  memberCount: number;
  maxMembers: number;
  deadline?: string | null;
  createdAt: string;
  myApplication?: {
    id: number;
    status: string;
    message?: string | null;
    createdAt: string;
  } | null;
  isMember: boolean;
}

export default function ProjectDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [applyModal, setApplyModal] = useState(false);
  const [applyMessage, setApplyMessage] = useState("");
  const [activeTab, setActiveTab] = useState<
    "details" | "chat" | "applications" | "files" | "tasks" | "milestones"
  >("details");

  const { data, isLoading } = useQuery({
    queryKey: ["project", id],
    queryFn: async () => {
      const res = await fetch(`/api/projects/${id}`);
      if (!res.ok) throw new Error("Failed");
      return res.json() as Promise<{ project: ProjectDetail }>;
    },
  });

  const applyMutation = useMutation({
    mutationFn: async (message: string) => {
      const res = await fetch(`/api/projects/${id}/applications`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Submitted درخواست ناموفق بود");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["project", id] });
      queryClient.invalidateQueries({ queryKey: ["my-applications"] });
      setApplyModal(false);
      setApplyMessage("");
    },
  });

  const completeMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/projects/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "completed" }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => null);
        throw new Error(err?.error || "Failed to complete project");
      }

      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["project", id] });
      queryClient.invalidateQueries({ queryKey: ["projects"] });
      queryClient.invalidateQueries({ queryKey: ["my-projects"] });
    },
  });

  const closeApplicationsMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/projects/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "in_progress" }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => null);
        throw new Error(err?.error || "Close Applications ناموفق بود");
      }

      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["project", id] });
      queryClient.invalidateQueries({ queryKey: ["projects"] });
      queryClient.invalidateQueries({ queryKey: ["my-projects"] });
    },
  });

  const cancelMutation = useMutation({
    mutationFn: async (appId: number) => {
      const res = await fetch(`/api/projects/${id}/applications/${appId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "cancelled" }),
      });
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["project", id] });
      queryClient.invalidateQueries({ queryKey: ["my-applications"] });
    },
  });

  const [inviteUsername, setInviteUsername] = useState("");
  const inviteMutation = useMutation({
    mutationFn: async (username: string) => {
      const res = await fetch(`/api/projects/${id}/invite`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Invitation failed");
      return data;
    },
    onSuccess: () => {
      setInviteUsername("");
      queryClient.invalidateQueries({ queryKey: ["project", id] });
    },
  });

  const inviteLinkMutation = useMutation({
    mutationFn: async (action: "generate" | "revoke") => {
      const res = await fetch(`/api/projects/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          action === "generate"
            ? { regenerateInviteToken: true }
            : { revokeInviteToken: true }
        ),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "The operation failed");
      return data;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["project", id] }),
  });

  const removeMemberMutation = useMutation({
    mutationFn: async (memberId: number) => {
      const res = await fetch(`/api/projects/${id}/members/${memberId}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Delete Member ناموفق بود");
      return data;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["project", id] }),
  });

  const project = data?.project;

  if (isLoading) {
    return (
      <div>
        <TopBar title="Loading..." />
        <div className="p-6">
          <div className="animate-pulse space-y-4">
            <div className="h-8 bg-slate-200 rounded w-1/2" />
            <div className="h-4 bg-slate-200 rounded w-full" />
            <div className="h-4 bg-slate-200 rounded w-3/4" />
          </div>
        </div>
      </div>
    );
  }

  if (!project) {
    return (
      <div>
        <TopBar title="Project Not Found" />
        <div className="p-6">
          <p className="text-slate-500">This project could not be found.</p>
          <Link href="/dashboard/projects">
            <Button variant="outline" className="mt-4">
              <ArrowLeft size={16} className="rtl:rotate-180" /> Back به
              Projects
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  const isProfessor = user?.role === "professor";
  const isOwner = user?.id === project.creatorId;
  const myApp = project.myApplication;
  const canApply =
    user?.role === "student" &&
    project.status === "open" &&
    !myApp &&
    !project.isMember;

  const tabs = [
    { key: "details" as const, label: "Details" },
    ...(project.isMember ? [{ key: "tasks" as const, label: "Tasks" }] : []),
    ...(project.isMember
      ? [{ key: "milestones" as const, label: "Milestones" }]
      : []),
    ...(project.isMember
      ? [{ key: "chat" as const, label: "Team Chat" }]
      : []),
    ...(project.isMember
      ? [{ key: "files" as const, label: "Project Files" }]
      : []),
    ...(isOwner ? [{ key: "applications" as const, label: "Applications" }] : []),
  ];

  return (
    <div>
      <TopBar
        title={project.title}
        subtitle={`${
          project.creatorRole === "student" ? "Student Creator" : "Faculty Supervisor"
        }: ${project.professorName}`}
        actions={
          <Link href="/dashboard/projects">
            <Button variant="ghost" size="sm">
              <ArrowLeft size={16} className="rtl:rotate-180" /> Back
            </Button>
          </Link>
        }
      />

      <div className="p-6 max-w-5xl">
        {/* Tab Nav */}
        <div className="flex gap-1 bg-slate-100 p-1 rounded-lg w-fit mb-6">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all duration-150 ${
                activeTab === tab.key
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {activeTab === "details" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Main content */}
            <div className="lg:col-span-2 space-y-5">
              {project.isMember && (
                <ProjectOverviewCard
                  projectId={project.id}
                  deadline={project.deadline}
                />
              )}

              {/* Status + Actions */}
              <div className="flex items-center gap-3 flex-wrap">
                <Badge
                  className={`${statusColor(project.status)} text-sm px-3 py-1`}
                >
                  {statusLabel(project.status)}
                </Badge>
                <Badge
                  className={
                    project.visibility === "private"
                      ? "text-sm px-3 py-1 bg-amber-50 text-amber-700 border-amber-200"
                      : "text-sm px-3 py-1 bg-emerald-50 text-emerald-700 border-emerald-200"
                  }
                >
                  {project.visibility === "private"
                    ? "🔒 پروژه Private"
                    : "🌐 پروژه Public"}
                </Badge>
                {project.type && (
                  <Badge className="text-sm px-3 py-1 bg-indigo-50 text-indigo-700 border-indigo-200">
                    {PROJECT_TYPE_LABELS[project.type]}
                  </Badge>
                )}
                {canApply && (
                  <Button onClick={() => setApplyModal(true)}>
                    <Send size={16} /> Submitted درخواست
                  </Button>
                )}
                {isOwner && project.status === "open" && (
                  <Button
                    variant="outline"
                    onClick={() => {
                      if (
                        window.confirm(
                          "درخواست‌های این پروژه بسته شود؟ پروژه در حالت «In Progress» باقی می‌ماند و دیگر درخواست جدیدی پذیرفته نمی‌شود."
                        )
                      ) {
                        closeApplicationsMutation.mutate();
                      }
                    }}
                    loading={closeApplicationsMutation.isPending}
                    disabled={closeApplicationsMutation.isPending}
                  >
                    <Clock size={16} /> Close Applications
                  </Button>
                )}
                {closeApplicationsMutation.isError && (
                  <p className="w-full text-sm text-red-600">
                    {closeApplicationsMutation.error?.message}
                  </p>
                )}
                {isOwner && project.status !== "completed" && (
                  <Button
                    variant="outline"
                    onClick={() => {
                      if (
                        window.confirm(
                          "این پروژه به Title Completed علامت‌گذاری شود؟ دیگر درخواست جدیدی پذیرفته نمی‌شود."
                        )
                      ) {
                        completeMutation.mutate();
                      }
                    }}
                    loading={completeMutation.isPending}
                    disabled={completeMutation.isPending}
                  >
                    <CheckCircle size={16} /> علامت‌گذاری به‌Title Completed
                  </Button>
                )}
                {completeMutation.isError && (
                  <p className="w-full text-sm text-red-600">
                    {completeMutation.error?.message}
                  </p>
                )}
                {myApp && myApp.status === "pending" && (
                  <div className="flex items-center gap-2">
                    <Badge className="bg-amber-100 text-amber-700 border-amber-200 px-3 py-1">
                      <Clock size={12} className="me-1" /> درخواست Pending
                      بررسی
                    </Badge>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => cancelMutation.mutate(myApp.id)}
                      loading={cancelMutation.isPending}
                    >
                      Cancel
                    </Button>
                  </div>
                )}
                {myApp && myApp.status === "approved" && (
                  <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200 px-3 py-1">
                    <CheckCircle2 size={12} className="me-1" /> پذیرفته‌شده
                  </Badge>
                )}
                {myApp && myApp.status === "rejected" && (
                  <Badge className="bg-red-100 text-red-700 border-red-200 px-3 py-1">
                    <XCircle size={12} className="me-1" /> انتخاب نشده
                  </Badge>
                )}
                {project.isMember && !myApp && (
                  <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200 px-3 py-1">
                    <UserCheck size={12} className="me-1" /> شما Member این پروژه
                    هستید
                  </Badge>
                )}
              </div>

              {/* Description */}
              <Card>
                <CardBody>
                  <h3 className="font-semibold text-slate-900 mb-3">
                    درباره این پروژه
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                    {project.description}
                  </p>
                </CardBody>
              </Card>

              {/* Recent Activity — فاز ۳ */}
              {project.isMember && <RecentActivity projectId={project.id} />}

              {/* Team Members */}
              <Card>
                <CardBody>
                  <h3 className="font-semibold text-slate-900 mb-3">
                    اعضای تیم ({project.memberCount}/{project.maxMembers})
                  </h3>
                  <div className="space-y-3">
                    {project.members.map((member) => (
                      <div
                        key={member.id}
                        className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg"
                      >
                        <Avatar
                          name={member.name}
                          src={member.avatar}
                          size="sm"
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-slate-900">
                            {member.name}
                          </p>
                          <p className="text-xs text-slate-500">
                            {messages.roles[
                              member.role as "professor" | "student" | "admin"
                            ] ?? member.role}
                            {member.department && ` · ${member.department}`}
                          </p>
                        </div>
                        {member.id === project.creatorId ? (
                          <Badge className="bg-indigo-100 text-indigo-700 border-indigo-200">
                            Created by
                          </Badge>
                        ) : (
                          isOwner && (
                            <button
                              onClick={() =>
                                removeMemberMutation.mutate(member.id)
                              }
                              className="text-xs text-red-500 hover:text-red-700"
                            >
                              Delete
                            </button>
                          )
                        )}
                      </div>
                    ))}
                  </div>
                </CardBody>
              </Card>
            </div>

            {isOwner && (
              <Card>
                <CardBody>
                  <h3 className="font-semibold text-slate-900 mb-3 text-sm">
                    دعوت دوستان
                  </h3>
                  <div className="flex gap-2">
                    <input
                      value={inviteUsername}
                      onChange={(e) => setInviteUsername(e.target.value)}
                      placeholder="Username"
                      className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                    <Button
                      size="sm"
                      onClick={() =>
                        inviteMutation.mutate(inviteUsername.trim())
                      }
                      loading={inviteMutation.isPending}
                    >
                      دعوت
                    </Button>
                  </div>
                  {inviteMutation.isError && (
                    <p className="text-xs text-red-600 mt-2">
                      {inviteMutation.error?.message}
                    </p>
                  )}
                  {project.visibility === "private" && (
                    <div className="mt-4 pt-4 border-t border-slate-100">
                      <p className="text-xs text-slate-500 mb-2">
                        لینک دعوت Private
                      </p>
                      {project.inviteLink ? (
                        <div className="space-y-2">
                          <input
                            readOnly
                            value={`${window.location.origin}${project.inviteLink}`}
                            className="w-full rounded-lg border border-slate-200 px-2 py-2 text-xs"
                          />
                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                navigator.clipboard.writeText(
                                  `${window.location.origin}${project.inviteLink}`
                                )
                              }
                            >
                              کپی لینک
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                inviteLinkMutation.mutate("revoke")
                              }
                            >
                              غیرفعال کردن
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => inviteLinkMutation.mutate("generate")}
                          loading={inviteLinkMutation.isPending}
                        >
                          ساخت لینک دعوت
                        </Button>
                      )}
                    </div>
                  )}
                </CardBody>
              </Card>
            )}

            {/* Sidebar */}
            <div className="space-y-4">
              {/* Professor Card */}
              <Card>
                <CardBody>
                  <h3 className="font-semibold text-slate-900 mb-3 text-sm">
                    {project.creatorRole === "student"
                      ? "Created by پروژه"
                      : "Faculty Supervisor"}
                  </h3>
                  <div className="flex items-center gap-3 mb-3">
                    <Avatar
                      name={project.professorName}
                      src={project.professorAvatar}
                      size="md"
                    />
                    <div>
                      <p className="font-medium text-slate-900 text-sm">
                        {project.professorName}
                      </p>
                      <Badge className="bg-indigo-100 text-indigo-700 border-indigo-200 mt-0.5">
                        {project.creatorRole === "student" ? "Student" : "Faculty"}
                      </Badge>
                    </div>
                  </div>
                  {project.professorDepartment && (
                    <div className="flex items-center gap-2 text-xs text-slate-500 mb-1.5">
                      <GraduationCap size={12} />
                      {project.professorDepartment}
                    </div>
                  )}
                  {project.professorUniversity && (
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <Building2 size={12} />
                      {project.professorUniversity}
                    </div>
                  )}
                </CardBody>
              </Card>

              {/* Project Info */}
              <Card>
                <CardBody>
                  <h3 className="font-semibold text-slate-900 mb-3 text-sm">
                    Details پروژه
                  </h3>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-slate-500 flex items-center gap-2">
                        <Users size={14} /> اعضا
                      </span>
                      <span className="font-medium text-slate-900">
                        {project.memberCount}/{project.maxMembers}
                      </span>
                    </div>
                    {project.deadline && (
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-slate-500 flex items-center gap-2">
                          <Calendar size={14} /> Deadline
                        </span>
                        <span className="font-medium text-slate-900">
                          {formatDate(project.deadline)}
                        </span>
                      </div>
                    )}
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-slate-500">تاریخ Save</span>
                      <span className="font-medium text-slate-900">
                        {formatTimeAgo(project.createdAt)}
                      </span>
                    </div>
                    {isOwner && (
                      <div className="pt-3 border-t border-slate-100 flex gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={project.visibility === "public"}
                          onClick={() =>
                            fetch(`/api/projects/${id}`, {
                              method: "PATCH",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ visibility: "public" }),
                            }).then(() =>
                              queryClient.invalidateQueries({
                                queryKey: ["project", id],
                              })
                            )
                          }
                        >
                          🌐 Public
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={project.visibility === "private"}
                          onClick={() =>
                            fetch(`/api/projects/${id}`, {
                              method: "PATCH",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ visibility: "private" }),
                            }).then(() =>
                              queryClient.invalidateQueries({
                                queryKey: ["project", id],
                              })
                            )
                          }
                        >
                          🔒 Private
                        </Button>
                      </div>
                    )}
                  </div>
                </CardBody>
              </Card>

              {/* My Application Status */}
              {myApp && (
                <Card>
                  <CardBody>
                    <h3 className="font-semibold text-slate-900 mb-3 text-sm">
                      درخواست من
                    </h3>
                    <Badge className={`${statusColor(myApp.status)} mb-3`}>
                      {statusLabel(myApp.status)}
                    </Badge>
                    {myApp.message && (
                      <p className="text-xs text-slate-600 mt-2 bg-slate-50 p-3 rounded-lg">
                        &quot;{myApp.message}&quot;
                      </p>
                    )}
                    <p className="text-xs text-slate-400 mt-2">
                      Submitted {formatTimeAgo(myApp.createdAt)}
                    </p>
                  </CardBody>
                </Card>
              )}
            </div>
          </div>
        )}

        {activeTab === "tasks" && project.isMember && (
          <TasksPanel
            projectId={project.id}
            members={project.members}
            isOwner={isOwner}
            currentUserId={user?.id}
          />
        )}

        {activeTab === "milestones" && project.isMember && (
          <MilestonesPanel projectId={project.id} isOwner={isOwner} />
        )}

        {activeTab === "chat" && project.isMember && (
          <ChatPanel projectId={project.id} />
        )}

        {activeTab === "files" && project.isMember && (
          <div className="space-y-6 max-w-2xl">
            <ProjectFiles
              projectId={project.id}
              context="document"
              title="مستندات پروژه"
              description="فایل‌های مرجع، مقالات و مستنداتی که تیم به آن‌ها نیاز دارد."
              currentUserId={user?.id}
              isOwner={isOwner}
              canUpload={project.isMember}
            />
            {project.status === "completed" && (
              <ProjectFiles
                projectId={project.id}
                context="deliverable"
                title="تحویل نهایی پروژه"
                description="فایل نهایی که در پایان پروژه تحویل داده می‌شود."
                currentUserId={user?.id}
                isOwner={isOwner}
                canUpload={isOwner}
              />
            )}
          </div>
        )}

        {activeTab === "applications" && isOwner && (
          <ApplicationsPanel projectId={project.id} />
        )}
      </div>

      {/* Apply Modal */}
      <Modal
        isOpen={applyModal}
        onClose={() => setApplyModal(false)}
        title="Submitted درخواست همکاری"
      >
        <div className="space-y-4">
          <div>
            <p className="text-sm text-slate-600 mb-1 font-medium">
              {project.title}
            </p>
            <p className="text-xs text-slate-500">
              Faculty: {project.professorName}
            </p>
          </div>
          <Textarea
            label="پیام همراه (اختیاری)"
            placeholder="به Faculty بگویید چرا به این پروژه علاقه‌مندید و چه مهارتی به آن اضافه می‌کنید..."
            value={applyMessage}
            onChange={(e) => setApplyMessage(e.target.value)}
            rows={5}
          />
          <div className="flex gap-3 justify-end">
            <Button variant="outline" onClick={() => setApplyModal(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => applyMutation.mutate(applyMessage)}
              loading={applyMutation.isPending}
            >
              <Send size={16} /> Submitted درخواست
            </Button>
          </div>
          {applyMutation.isError && (
            <p className="text-sm text-red-600">
              {applyMutation.error?.message}
            </p>
          )}
        </div>
      </Modal>
    </div>
  );
}
