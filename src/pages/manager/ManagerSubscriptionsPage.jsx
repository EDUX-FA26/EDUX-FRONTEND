import React, { useEffect, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import {
  FileText,
  Search,
  RefreshCw,
  Bell,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Calendar,
  Building2,
  Info,
  RotateCcw,
} from "lucide-react";
import ManagerLayout from "../../components/platform/ManagerLayout";
import EduxAlert from "../../components/common/EduxAlert";
import { getSubscriptions, remindSubscriptionRenewal } from "../../services/platformApi";
import { useLanguage } from "../../contexts/LanguageContext";

export default function ManagerSubscriptionsPage() {
  const { key } = useLocation();
  const [params] = useSearchParams();
  const keyword = params.get("search")?.trim().slice(0, 100) || "";
  return <ManagerSubscriptions key={key} initialSearch={keyword} />;
}

function ManagerSubscriptions({ initialSearch }) {
  const { lang, t } = useLanguage();
  const p = t.manager.subscriptionPage;
  const common = t.superadmin.refunds;
  const [contracts, setContracts] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [search, setSearch] = useState(initialSearch);
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [remindingId, setRemindingId] = useState(null);

  const loadContracts = async (page = 1, currentSearch = search, currentStatus = statusFilter) => {
    setLoading(true);
    setError("");
    try {
      const res = await getSubscriptions({
        page,
        limit: pagination.limit,
        search: currentSearch.trim() || undefined,
        status: currentStatus || undefined,
      });
      setContracts(res.data.items || []);
      setPagination(res.data.pagination || { page: 1, limit: 10, total: 0, totalPages: 1 });
    } catch (err) {
      setError(err.response?.data?.message || p.loadError);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadContracts(1, search, statusFilter);
  }, [statusFilter]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    loadContracts(1, search, statusFilter);
  };

  const handleClearFilter = () => {
    if (search || statusFilter) {
      setSearch("");
      setStatusFilter("");
      loadContracts(1, "", "");
    }
  };

  const handleRemind = async (subId, schoolName) => {
    setRemindingId(subId);
    setError("");
    setSuccessMsg("");
    try {
      const res = await remindSubscriptionRenewal(subId);
      if (res?.data?.success === false) {
        setError(res.data.message || p.remindError);
        return;
      }
      setSuccessMsg(p.reminded(schoolName || res?.data?.school_name || ""));
    } catch (err) {
      setError(err.response?.data?.message || p.remindError);
    } finally {
      setRemindingId(null);
    }
  };

  const calculateDaysRemaining = (endDateStr) => {
    if (!endDateStr) return { days: null, label: p.noEnd, color: "text-[#8c7166]" };
    const now = new Date();
    const end = new Date(endDateStr);
    const diffTime = end.getTime() - now.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays < 0) {
      return { days: diffDays, label: p.overdue(Math.abs(diffDays)), color: "text-rose-600 font-semibold" };
    }
    if (diffDays <= 30) {
      return { days: diffDays, label: p.soon(diffDays), color: "text-[#f27024] font-semibold" };
    }
    return { days: diffDays, label: p.days(diffDays), color: "text-emerald-600 font-semibold" };
  };

  return (
    <ManagerLayout>
      <div className="w-full max-w-[1600px] mx-auto min-w-0 h-full overflow-y-auto overflow-x-hidden flex flex-col px-3 sm:px-5 lg:px-6 xl:px-8 pt-4 pb-4 box-border animate-fade-in">
        {/* Header */}
        <div className="shrink-0 bg-gradient-to-r from-[#FFEDD5] via-[#FED7AA]/90 to-[#FDBA74]/85 border border-orange-300/80 rounded-2xl px-5 py-4 shadow-xs mb-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 m-0">
              {p.title}
            </h1>
            <p className="text-sm text-slate-700 font-medium mt-1 m-0">
              {p.subtitle}
            </p>
          </div>

          <button
            type="button"
            onClick={() => loadContracts(pagination.page, search, statusFilter)}
            disabled={loading}
            className="h-10 px-3.5 rounded-xl bg-white/95 hover:bg-white border border-orange-200/80 text-xs sm:text-sm font-semibold text-slate-800 hover:text-[#EA580C] shadow-2xs transition inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin text-[#EA580C]" : ""}`} />
            <span>{common.refresh}</span>
          </button>
        </div>

        {/* Notifications */}
        {successMsg && (
          <div className="shrink-0 mb-3">
            <EduxAlert
              type="success"
              message={successMsg}
              onClose={() => setSuccessMsg("")}
            />
          </div>
        )}

        {error && (
          <div className="shrink-0 mb-3">
            <EduxAlert
              type="error"
              message={error}
              onClose={() => setError("")}
            />
          </div>
        )}

        {/* Card Container: Filter + Table */}
        <div className="flex-1 min-h-[260px] bg-white rounded-2xl border border-slate-200 flex flex-col overflow-hidden shadow-xs">
          {/* Filter and Search Bar */}
          <div className="shrink-0 p-3.5 border-b border-slate-100 flex flex-wrap items-center gap-2.5">
            <form onSubmit={handleSearchSubmit} className="relative flex-1 min-w-[180px] sm:min-w-[200px]">
              <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                placeholder={p.search}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-9 pr-3 text-xs shadow-xs focus:border-[#f27024] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#f27024] text-slate-800 placeholder-slate-400"
              />
            </form>

            <div className="relative">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-9 w-48 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 shadow-xs focus:border-[#f27024] focus:outline-none"
              >
                <option value="">{p.all}</option>
                <option value="active">{p.active}</option>
                <option value="expired">{p.expired}</option>
                <option value="cancelled">{p.cancelled}</option>
              </select>
            </div>

            <button
              type="button"
              onClick={handleClearFilter}
              className="h-9 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-600 shrink-0 inline-flex items-center gap-1.5 transition cursor-pointer"
              title={common.clear}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {common.clear}
            </button>
          </div>

          {/* Contracts Table: Scrollable independently */}
          <div className="flex-1 min-h-0 overflow-y-auto overflow-x-auto">
            <table className="w-full min-w-[1000px] text-left text-sm">
              <thead className="sticky top-0 bg-[#fff8f5] z-10 text-xs font-bold text-[#8c7166] uppercase tracking-wider border-b border-[#f5ebe1]">
                <tr>
                  <th className="py-3 px-4">{common.txSchool}</th>
                  <th className="py-3 px-4 whitespace-nowrap">{common.txPlan}</th>
                  <th className="py-3 px-4 whitespace-nowrap">{p.usage}</th>
                  <th className="py-3 px-4 whitespace-nowrap">{p.cycle}</th>
                  <th className="py-3 px-4 whitespace-nowrap">{p.price}</th>
                  <th className="py-3 px-4 whitespace-nowrap">{p.term}</th>
                  <th className="py-3 px-4 whitespace-nowrap">{p.remaining}</th>
                  <th className="py-3 px-4 whitespace-nowrap">{common.status}</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">{common.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f5ebe1] text-[#1f1b17]">
                {loading ? (
                  <tr>
                    <td colSpan={9} className="py-10 text-center text-[#8c7166]">
                      {p.load}
                    </td>
                  </tr>
                ) : contracts.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-10 text-center text-[#8c7166]">
                      {p.empty}
                    </td>
                  </tr>
                ) : (
                  contracts.map((sub) => {
                    const remaining = calculateDaysRemaining(sub.end_date);
                    const activeStudents = Number(sub.active_students || 0);
                    const studentLimit = sub.student_limit !== null && sub.student_limit !== undefined ? Number(sub.student_limit) : null;
                    const usagePct = studentLimit && studentLimit > 0 ? Math.min(100, Math.round((activeStudents / studentLimit) * 100)) : 0;
                    const isAtLimit = studentLimit !== null && activeStudents >= studentLimit;
                    const barColor = isAtLimit ? "bg-rose-500" : usagePct >= 80 ? "bg-amber-500" : "bg-emerald-500";
                    return (
                      <tr key={sub.id} className="hover:bg-[#fff8f5] transition-colors">
                        {/* School */}
                        <td className="py-3.5 px-4 min-w-0">
                          <div>
                            <p className="font-semibold text-[#1f1b17] leading-tight truncate max-w-[200px]">
                              {sub.school_name || "—"}
                            </p>
                            <span className="font-mono text-xs text-[#8c7166]">
                              {sub.school_code}
                            </span>
                          </div>
                        </td>

                        {/* Plan */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className="inline-flex items-center rounded-md bg-[#fff8f5] border border-[#ffdbcc] px-2 py-1 text-xs font-semibold text-[#f27024]">
                            {sub.plan_name || "—"}
                          </span>
                        </td>

                        {/* Student Quota Usage */}
                        <td className="py-3.5 px-4 whitespace-nowrap min-w-[155px]">
                          <div className="space-y-1">
                            <div className="flex items-center justify-between text-xs gap-2">
                              <span className={`font-bold ${isAtLimit ? "text-rose-600" : "text-[#1f1b17]"}`}>
                                {activeStudents.toLocaleString(lang === "en" ? "en-US" : "vi-VN")} / {studentLimit !== null ? studentLimit.toLocaleString(lang === "en" ? "en-US" : "vi-VN") : "∞"} {lang === "en" ? "students" : "SV"}
                              </span>
                              {studentLimit !== null && (
                                <span className={`text-[11px] font-semibold ${isAtLimit ? "text-rose-600" : "text-[#8c7166]"}`}>
                                  {usagePct}%
                                </span>
                              )}
                            </div>
                            {studentLimit !== null && (
                              <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
                                <div className={`h-full rounded-full transition-all ${barColor}`} style={{ width: `${usagePct}%` }} />
                              </div>
                            )}
                          </div>
                        </td>

                        {/* Cycle */}
                        <td className="py-3.5 px-4 text-xs font-medium text-[#545f73] whitespace-nowrap">
                          {sub.billing_cycle === "yearly" ? p.yearly : p.monthly}
                        </td>

                        {/* Price */}
                        <td className="py-3.5 px-4 font-semibold text-[#1f1b17] whitespace-nowrap">
                          {Number(sub.price_snapshot || 0).toLocaleString(lang === "en" ? "en-US" : "vi-VN")} đ
                        </td>

                        {/* Dates */}
                        <td className="py-3.5 px-4 text-xs text-[#545f73] whitespace-nowrap">
                          <div className="flex items-center gap-1">
                            <Calendar className="h-3.5 w-3.5 text-[#8c7166]" />
                            <span>
                              {sub.start_date ? new Date(sub.start_date).toLocaleDateString(lang === "en" ? "en-US" : "vi-VN") : "—"} {p.to}{" "}
                              {sub.end_date ? new Date(sub.end_date).toLocaleDateString(lang === "en" ? "en-US" : "vi-VN") : p.noEnd}
                            </span>
                          </div>
                        </td>

                        {/* Remaining */}
                        <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                          <span className={remaining.color}>{remaining.label}</span>
                        </td>

                        {/* Status */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span
                            className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              sub.status === "active"
                                ? "bg-emerald-100 text-emerald-800"
                                : sub.status === "expired"
                                ? "bg-rose-100 text-rose-800"
                                : "bg-[#fcf2eb] text-[#8c7166]"
                            }`}
                          >
                            {({ active: p.active, expired: p.expired, cancelled: p.cancelled })[sub.status] || sub.status}
                          </span>
                        </td>

                        {/* Remind Renewal */}
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <button
                            onClick={() => handleRemind(sub.id, sub.school_name)}
                            disabled={remindingId === sub.id}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[#f5ebe1] bg-white px-3 py-1.5 text-xs font-medium text-[#545f73] shadow-xs hover:bg-[#fff8f5] hover:text-[#f27024] hover:border-[#ffdbcc] transition disabled:opacity-50 cursor-pointer"
                            title={p.remindTitle}
                          >
                            <Bell className={`h-3.5 w-3.5 ${remindingId === sub.id ? "animate-spin" : "text-[#f27024]"}`} />
                            {p.remind}
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {pagination.totalPages > 1 && (
            <div className="shrink-0 flex items-center justify-between border-t border-[#f5ebe1] bg-[#fff8f5] px-4 py-2.5">
              <span className="text-xs text-[#545f73]">
                {common.page} {pagination.page} / {pagination.totalPages} ({common.total} {pagination.total} {p.contracts})
              </span>
              <div className="flex items-center gap-1">
                <button
                  disabled={pagination.page <= 1}
                  onClick={() => loadContracts(pagination.page - 1, search, statusFilter)}
                  className="rounded-lg border border-[#f5ebe1] bg-white px-3 py-1.5 text-xs font-semibold text-[#545f73] hover:bg-[#fff8f5] disabled:opacity-40 cursor-pointer"
                >
                  {t.manager.paymentPage.previous}
                </button>
                <button
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => loadContracts(pagination.page + 1, search, statusFilter)}
                  className="rounded-lg border border-[#f5ebe1] bg-white px-3 py-1.5 text-xs font-semibold text-[#545f73] hover:bg-[#fff8f5] disabled:opacity-40 cursor-pointer"
                >
                  {t.manager.paymentPage.next}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </ManagerLayout>
  );
}
