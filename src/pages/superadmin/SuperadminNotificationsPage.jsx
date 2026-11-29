import React, { useState } from "react";
import { createPortal } from "react-dom";
import {
  Bell,
  Send,
  Users,
  CheckCircle2,
  AlertTriangle,
  Info,
  Radio,
  Sparkles,
} from "lucide-react";
import SuperadminLayout from "../../components/platform/SuperadminLayout";
import { broadcastNotification } from "../../services/platformApi";
import EduxAlert from "../../components/common/EduxAlert";
import { useLanguage } from "../../contexts/LanguageContext";

export default function SuperadminNotificationsPage() {
  const { lang, t } = useLanguage();
  const tr = { ...t.manager.notificationPage, ...t.superadmin.notifications, templates: t.superadmin.notifications.templates || t.manager.notificationPage.templates, rules: t.superadmin.notifications.rules || t.manager.notificationPage.rules };
  const managerTarget = lang === "en" ? ["Managers", "Active platform managers"] : ["Manager", "Các Manager đang hoạt động"];
  const [form, setForm] = useState({
    target: "all",
    title: "",
    message: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");
  const [error, setError] = useState("");
  const [sentHistory, setSentHistory] = useState([]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.message.trim()) return;

    setSubmitting(true);
    setError("");
    setSuccessMsg("");
    try {
      const res = await broadcastNotification({
        target: form.target,
        title: form.title.trim(),
        message: form.message.trim(),
      });
      const count = res.data?.count ?? 0;
      const emailsQueued = res.data?.recipient_emails_count ?? count;
      const successText = tr.sent(count, emailsQueued, getTargetLabel(form.target));
      setSuccessMsg(successText);

      setSentHistory((prev) => [
        {
          id: Date.now(),
          target: form.target,
          title: form.title.trim(),
          message: form.message.trim(),
          recipientCount: count,
          sentAt: new Date().toISOString(),
        },
        ...prev,
      ]);

      setForm({ target: "all", title: "", message: "" });
    } catch (err) {
      setError(err.response?.data?.message || tr.errorDefault);
    } finally {
      setSubmitting(false);
    }
  };

  const getTargetLabel = (target) => {
    return target === "manager" ? managerTarget[0] : tr.targets[target]?.[0] || target;
  };

  const templates = [
    {
      title: tr.templates[0][0],
      message: tr.templates[0][1],
      target: "all",
    },
    {
      title: tr.templates[1][0],
      message: tr.templates[1][1],
      target: "school_admin",
    },
    {
      title: tr.templates[2][0],
      message: tr.templates[2][1],
      target: "all",
    },
  ];

  return (
    <SuperadminLayout>
      <div className="w-full max-w-[1600px] mx-auto min-w-0 h-[calc(100vh-var(--dashboard-header-height,64px))] overflow-hidden flex flex-col px-4 sm:px-5 lg:px-6 xl:px-8 pt-4 pb-4 box-border animate-fade-in">
        {/* Header */}
        <div className="shrink-0 bg-gradient-to-r from-[#FFEDD5] via-[#FED7AA]/90 to-[#FDBA74]/85 border border-orange-300/80 rounded-2xl px-5 py-4 shadow-xs mb-5">
          <h1 className="text-xl font-bold tracking-tight text-slate-900 m-0">
            {tr.title}
          </h1>
          <p className="text-sm text-slate-700 font-medium mt-1 m-0">
            {tr.subtitleFull}
          </p>
        </div>

        {/* Success / Error Messages */}
        {successMsg && (
          <div className="shrink-0 mb-3">
            <EduxAlert
              type="success"
              message={successMsg}
              title={tr.successTitle}
              onClose={() => setSuccessMsg("")}
            />
          </div>
        )}

        {error && (
          <div className="shrink-0 mb-3">
            <EduxAlert
              type="error"
              message={error}
              title={tr.errorTitle}
              onClose={() => setError("")}
            />
          </div>
        )}

        {/* 2-Column Responsive Layout */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5">
          {/* Main Broadcast Form (7 Cols) */}
          <div className="lg:col-span-7 h-full min-h-0 min-w-0 bg-white rounded-2xl border border-slate-200 flex flex-col overflow-hidden shadow-xs">
            {/* Card Header (Fixed) */}
            <div className="shrink-0 px-5 pt-3.5 pb-2.5 border-b border-slate-100 flex items-center gap-2">
              <Radio className="h-4 w-4 text-[#f27024]" />
              <div>
                <h2 className="text-sm font-bold text-slate-900">{tr.formTitle}</h2>
                <p className="text-[11px] text-slate-500">
                  {tr.formDescription}
                </p>
              </div>
            </div>

            {/* Form with inner scrollable fields and pinned bottom submit */}
            <form onSubmit={handleSubmit} className="flex-1 min-h-0 flex flex-col">
              <div className="flex-1 min-h-0 overflow-y-auto px-5 py-3.5 space-y-3.5">
                {/* Target Selection */}
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-2">
                    {tr.stepTarget}
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {[
                      ...Object.entries(tr.targets).map(([id, [label, desc]]) => ({ id, label, desc })),
                      { id: "manager", label: managerTarget[0], desc: managerTarget[1] },
                    ].map((item) => (
                      <label
                        key={item.id}
                        className={`flex items-start gap-2.5 rounded-xl border p-2.5 cursor-pointer transition ${
                          form.target === item.id
                            ? "border-[#f27024] bg-[#fff8f5] ring-1 ring-[#f27024]"
                            : "border-slate-200 hover:border-[#ffdbcc]"
                        }`}
                      >
                        <input
                          type="radio"
                          name="target"
                          value={item.id}
                          checked={form.target === item.id}
                          onChange={(e) => setForm({ ...form, target: e.target.value })}
                          className="mt-0.5 h-3.5 w-3.5 accent-[#f27024]"
                        />
                        <div>
                          <p className="text-xs font-bold text-slate-900">{item.label}</p>
                          <p className="text-[11px] text-slate-500 mt-0.5">{item.desc}</p>
                        </div>
                      </label>
                    ))}
                  </div>
                </div>

                {/* Title */}
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                    {tr.stepTitle}
                  </label>
                  <input
                    type="text"
                    required
                    placeholder={tr.titlePlaceholder}
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    className="w-full h-9 rounded-xl border border-slate-200 bg-white px-3.5 text-xs text-slate-900 focus:border-[#f27024] focus:outline-none focus:ring-1 focus:ring-[#f27024]"
                  />
                </div>

                {/* Message */}
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                    {tr.stepMessage}
                  </label>
                  <textarea
                    required
                    rows={4}
                    placeholder={tr.messagePlaceholder}
                    value={form.message}
                    onChange={(e) => setForm({ ...form, message: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-900 focus:border-[#f27024] focus:outline-none focus:ring-1 focus:ring-[#f27024]"
                  />
                </div>
              </div>

              {/* Card Footer: Pinned at bottom */}
              <div className="shrink-0 px-5 py-3 border-t border-slate-100 bg-white flex items-center justify-between">
                <span className="text-xs text-slate-500">
                  {tr.privilege}
                </span>
                <button
                  type="submit"
                  disabled={submitting || !form.title.trim() || !form.message.trim()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#f27024] px-4 h-9 text-xs sm:text-sm font-semibold text-white shadow-xs hover:bg-[#d95c14] disabled:opacity-50 transition cursor-pointer"
                >
                  <Send className="h-3.5 w-3.5" />
                  {submitting ? tr.sending : tr.btnSend}
                </button>
              </div>
            </form>
          </div>

          {/* Quick Templates & Guidelines Sidebar (5 Cols) */}
          <div className="lg:col-span-5 h-full min-h-0 min-w-0 overflow-y-auto pr-1 space-y-3.5">
            {/* Quick Templates */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
                <Sparkles className="h-4 w-4 text-amber-500" />
                <h3 className="text-xs font-bold text-slate-900">{tr.templatesTitle}</h3>
              </div>

              <div className="mt-3 space-y-2.5">
                {templates.map((tmpl, idx) => (
                  <div
                    key={idx}
                    onClick={() => setForm({ target: tmpl.target, title: tmpl.title, message: tmpl.message })}
                    className="group rounded-xl border border-slate-100 bg-slate-50/50 p-2.5 hover:border-[#f27024] hover:bg-[#fff8f5] cursor-pointer transition"
                  >
                    <p className="text-xs font-semibold text-slate-900 group-hover:text-[#f27024]">
                      {tmpl.title}
                    </p>
                    <p className="text-[11px] text-slate-500 line-clamp-2 mt-0.5">{tmpl.message}</p>
                    <span className="inline-block mt-1.5 text-[10px] font-medium text-slate-400 group-hover:text-[#f27024]">
                      {tr.applyTemplate}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Note & Guidelines */}
            <div className="rounded-2xl border border-orange-200 bg-orange-50/40 p-4 shadow-xs">
              <div className="flex items-center gap-2 mb-2">
                <Info className="h-4 w-4 text-[#f27024]" />
                <h4 className="text-xs font-bold text-slate-900">{tr.guidelines}</h4>
              </div>
              <ul className="space-y-1.5 text-xs text-slate-600 list-disc list-inside">
                {tr.rules.map((rule) => <li key={rule}>{rule}</li>)}
              </ul>
            </div>

            {/* Sent History in Current Session */}
            {sentHistory.length > 0 && (
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                <h3 className="text-xs font-bold text-slate-900 border-b border-slate-100 pb-2">
                  {tr.sessionHistory} ({sentHistory.length})
                </h3>
                <div className="mt-2 divide-y divide-slate-100">
                  {sentHistory.map((item) => (
                    <div key={item.id} className="py-2.5 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-xs text-slate-900 truncate">{item.title}</span>
                          <span className="rounded bg-orange-50 border border-orange-200 px-1.5 py-0.5 text-[10px] font-semibold text-[#f27024]">
                            {getTargetLabel(item.target)}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">{item.message}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="text-[11px] font-semibold text-emerald-600 block">
                          {item.recipientCount} {tr.recipients}
                        </span>
                        <p className="text-[10px] text-slate-400 mt-0.5">
                          {new Date(item.sentAt).toLocaleTimeString(lang === "en" ? "en-US" : "vi-VN")}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </SuperadminLayout>
  );
}
