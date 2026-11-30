import React, { useEffect, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { createPortal } from "react-dom";
import {
  Building2,
  PlusCircle,
  Search,
  Filter,
  Lock,
  Unlock,
  AlertTriangle,
  Play,
  Trash2,
  Mail,
  Copy,
  CheckCircle2,
  RefreshCw,
  Eye,
  RotateCcw,
} from "lucide-react";
import ManagerLayout from "../../components/platform/ManagerLayout";
import EduxAlert from "../../components/common/EduxAlert";
import { useLanguage } from "../../contexts/LanguageContext";
import {
  getSchools,
  createSchool,
  inviteSchoolAdmin,
  lockSchool,
  unlockSchool,
  suspendSchool,
  unsuspendSchool,
  deleteSchool,
} from "../../services/platformApi";

export default function ManagerSchoolsPage() {
  const { key } = useLocation();
  const [params] = useSearchParams();
  const keyword = params.get("search")?.trim().slice(0, 100) || "";
  return <ManagerSchools key={key} initialSearch={keyword} />;
}

function ManagerSchools({ initialSearch }) {
  const { lang, t } = useLanguage();
  const p = t.manager.schoolPage;
  const common = t.superadmin.refunds;
  const [schools, setSchools] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [search, setSearch] = useState(initialSearch);
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Modals state
  const [inviteModal, setInviteModal] = useState({ open: false, schoolId: null, schoolName: "", schoolCode: "" });
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteResult, setInviteResult] = useState(null);
  const [inviting, setInviting] = useState(false);

  const [statusModal, setStatusModal] = useState({ open: false, schoolId: null, action: null, schoolName: "", reason: "" });
  const [processingStatus, setProcessingStatus] = useState(false);

  const loadSchools = async (page = 1, currentSearch = search, currentStatus = statusFilter) => {
    setLoading(true);
    setError("");
    try {
      const res = await getSchools({
        page,
        limit: pagination.limit,
        search: currentSearch.trim() || undefined,
        status: currentStatus || undefined,
      });
      setSchools(res.data.items || []);
      setPagination(res.data.pagination || { page: 1, limit: 10, total: 0, totalPages: 1 });
    } catch (err) {
      setError(err.response?.data?.message || p.loadError);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSchools(1, search, statusFilter);
  }, [statusFilter]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    loadSchools(1, search, statusFilter);
  };

  const handleClearFilter = () => {
    if (search || statusFilter) {
      setSearch("");
      setStatusFilter("");
      loadSchools(1, "", "");
    }
  };

  const handleCreateTenant = async () => {
    try {
      const res = await createSchool();
      const school = res.data;
      setSuccessMsg(p.created(school.code || school.id));
      loadSchools(1, search, statusFilter);
      // Automatically open invite modal for the new tenant
      setInviteModal({
        open: true,
        schoolId: school.id,
        schoolName: school.name || p.newTenant,
        schoolCode: school.code,
      });
      setInviteResult(null);
      setInviteEmail("");
    } catch (err) {
      setError(err.response?.data?.message || p.createError);
    }
  };

  const handleSendInvite = async (e) => {
    e.preventDefault();
    if (!inviteModal.schoolId || !inviteEmail) return;
    setInviting(true);
    try {
      const res = await inviteSchoolAdmin(inviteModal.schoolId, inviteEmail);
      setInviteResult(res.data);
      setSuccessMsg(p.invited(inviteEmail));
    } catch (err) {
      setError(err.response?.data?.message || p.inviteError);
    } finally {
      setInviting(false);
    }
  };

  const handleStatusAction = async () => {
    if (!statusModal.schoolId || !statusModal.action) return;
    setProcessingStatus(true);
    try {
      if (statusModal.action === "lock") {
        await lockSchool(statusModal.schoolId, statusModal.reason);
        setSuccessMsg(p.actionDone(p.lock, statusModal.schoolName));
      } else if (statusModal.action === "unlock") {
        await unlockSchool(statusModal.schoolId);
        setSuccessMsg(p.actionDone(p.unlock, statusModal.schoolName));
      } else if (statusModal.action === "suspend") {
        await suspendSchool(statusModal.schoolId, statusModal.reason);
        setSuccessMsg(p.actionDone(p.suspend, statusModal.schoolName));
      } else if (statusModal.action === "restore") {
        await unsuspendSchool(statusModal.schoolId);
        setSuccessMsg(p.actionDone(p.restore, statusModal.schoolName));
      } else if (statusModal.action === "delete") {
        await deleteSchool(statusModal.schoolId);
        setSuccessMsg(p.actionDone(p.delete, statusModal.schoolName));
      }
      setStatusModal({ open: false, schoolId: null, action: null, schoolName: "", reason: "" });
      loadSchools(pagination.page, search, statusFilter);
    } catch (err) {
      setError(err.response?.data?.message || p.actionError);
    } finally {
      setProcessingStatus(false);
    }
  };

  return (
    <ManagerLayout>
      <div className="w-full max-w-[1600px] mx-auto min-w-0 h-full overflow-y-auto overflow-x-hidden flex flex-col px-3 sm:px-5 lg:px-6 xl:px-8 pt-4 pb-4 box-border animate-fade-in">
        {/* Header */}
        <div className="shrink-0 bg-gradient-to-r from-[#FFEDD5] via-[#FED7AA]/90 to-[#FDBA74]/85 border border-orange-300/80 rounded-2xl px-5 py-4 shadow-xs mb-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 m-0">
              {p.title}
            </h1>
            <p className="text-sm text-slate-700 font-medium mt-1 m-0">
              {p.subtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleCreateTenant}
              className="h-10 px-4 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs sm:text-sm font-semibold shadow-xs transition inline-flex items-center gap-2 cursor-pointer"
            >
              <PlusCircle className="h-4 w-4" />
              <span>+ {p.create}</span>
            </button>
            <button
              type="button"
              onClick={() => loadSchools(pagination.page, search, statusFilter)}
              disabled={loading}
              className="h-10 px-3.5 rounded-xl bg-white/95 hover:bg-white border border-orange-200/80 text-xs sm:text-sm font-semibold text-slate-800 hover:text-[#EA580C] shadow-2xs transition inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin text-[#EA580C]" : ""}`} />
              <span>{common.refresh}</span>
            </button>
          </div>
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
                className="h-9 w-44 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 shadow-xs focus:border-[#f27024] focus:outline-none"
              >
                <option value="">{common.txAll}</option>
                <option value="active">{p.active}</option>
                <option value="pending_setup">{p.pending}</option>
                <option value="locked">{p.locked}</option>
                <option value="suspended">{p.suspended}</option>
                <option value="deleted">{p.deleted}</option>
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

          {/* Schools Table: Scrollable independently */}
          <div className="flex-1 min-h-0 overflow-y-auto overflow-x-auto">
            <table className="w-full min-w-[850px] text-left text-sm">
              <thead className="sticky top-0 bg-[#fff8f5] z-10 text-xs font-bold text-[#8c7166] uppercase tracking-wider border-b border-[#f5ebe1]">
                <tr>
                  <th className="py-3 px-4">{common.txSchool}</th>
                  <th className="py-3 px-4 whitespace-nowrap">{p.tenant}</th>
                  <th className="py-3 px-4 whitespace-nowrap">{p.source}</th>
                  <th className="py-3 px-4 whitespace-nowrap">{common.txPlan}</th>
                  <th className="py-3 px-4 whitespace-nowrap">{p.members}</th>
                  <th className="py-3 px-4 whitespace-nowrap">{common.status}</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">{p.operations}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f5ebe1] text-[#1f1b17]">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-[#8c7166]">
                      {p.loading}
                    </td>
                  </tr>
                ) : schools.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-[#8c7166]">
                      {p.empty}
                    </td>
                  </tr>
                ) : (
                  schools.map((school) => {
                    const isSelfRegistered = school.provisioning_source === "self_registered";
                    return (
                      <tr key={school.id} className="hover:bg-[#fff8f5] transition-colors">
                        {/* Name & Display */}
                        <td className="py-3.5 px-4 min-w-0">
                          <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#ffdbcc] text-[#a04100] font-bold text-sm">
                              {(school.name?.[0] || school.code?.[0] || "T").toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <p className="font-semibold text-[#1f1b17] leading-tight truncate max-w-[200px]">
                                {school.name || <span className="italic text-[#8c7166]">{p.unnamed}</span>}
                              </p>
                              {school.display_name && school.display_name !== school.name && (
                                <p className="text-xs text-[#545f73] mt-0.5 truncate max-w-[200px]">{school.display_name}</p>
                              )}
                              <p className="text-[11px] text-[#8c7166] mt-0.5 whitespace-nowrap">
                                {p.createdAt} {new Date(school.created_at).toLocaleDateString(lang === "en" ? "en-US" : "vi-VN")}
                              </p>
                            </div>
                          </div>
                        </td>

                        {/* Code */}
                        <td className="py-3.5 px-4 font-mono text-xs font-semibold text-[#1f1b17] whitespace-nowrap">
                          {school.code}
                        </td>

                        {/* Source */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {isSelfRegistered ? (
                            <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 border border-emerald-200">
                              {p.self}
                            </span>
                          ) : (
                            <span className="inline-flex items-center rounded-full bg-[#fff8f5] border border-[#ffdbcc] px-2.5 py-0.5 text-xs font-semibold text-[#f27024]">
                              {p.managerCreated}
                            </span>
                          )}
                        </td>

                        {/* Plan */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div>
                            <span className="font-medium text-[#1f1b17]">
                              {school.plan_name || <span className="text-[#8c7166]">{p.notActive}</span>}
                            </span>
                            {school.subscription_end_date && (
                              <p className="text-[11px] text-[#545f73] mt-0.5">
                                {p.expiry} {new Date(school.subscription_end_date).toLocaleDateString(lang === "en" ? "en-US" : "vi-VN")}
                              </p>
                            )}
                          </div>
                        </td>

                        {/* Members */}
                        <td className="py-3.5 px-4 text-xs text-[#545f73] whitespace-nowrap">
                          <div><strong>{school.total_members ?? 0}</strong> {p.membersUnit}</div>
                          <div className="text-[11px] text-[#8c7166] mt-0.5">
                            {school.admin_count ?? 0} admin • {school.lecturer_count ?? 0} gv • {school.student_count ?? 0} sv
                          </div>
                        </td>

                        {/* Status */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span
                            className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              school.status === "active"
                                ? "bg-emerald-100 text-emerald-800"
                                : school.status === "pending_setup"
                                ? "bg-amber-100 text-amber-800"
                                : school.status === "locked"
                                ? "bg-rose-100 text-rose-800"
                                : school.status === "suspended"
                                ? "bg-purple-100 text-purple-800"
                                : "bg-[#fcf2eb] text-[#8c7166]"
                            }`}
                          >
                            {school.status === "active"
                              ? p.active
                              : school.status === "pending_setup"
                              ? p.pending
                              : school.status === "locked"
                              ? p.locked
                              : school.status === "suspended"
                              ? p.suspended
                              : school.status === "deleted"
                              ? p.deleted
                              : school.status}
                          </span>
                        </td>

                        {/* Operational Actions */}
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            {/* Invite School Admin */}
                            <button
                              onClick={() => {
                                setInviteModal({
                                  open: true,
                                  schoolId: school.id,
                                  schoolName: school.name || school.code,
                                  schoolCode: school.code,
                                });
                                setInviteResult(null);
                                setInviteEmail("");
                              }}
                              className="rounded-lg p-1.5 text-[#f27024] hover:bg-[#fff8f5] transition"
                              title={p.invite}
                            >
                              <Mail className="h-4 w-4" />
                            </button>

                            {/* Lock / Unlock */}
                            {school.status === "locked" ? (
                              <button
                                onClick={() =>
                                  setStatusModal({
                                    open: true,
                                    schoolId: school.id,
                                    action: "unlock",
                                    schoolName: school.name || school.code,
                                    reason: "",
                                  })
                                }
                                className="rounded-lg p-1.5 text-emerald-600 hover:bg-emerald-50 transition"
                                title={p.unlock}
                              >
                                <Unlock className="h-4 w-4" />
                              </button>
                            ) : (
                              <button
                                onClick={() =>
                                  setStatusModal({
                                    open: true,
                                    schoolId: school.id,
                                    action: "lock",
                                    schoolName: school.name || school.code,
                                    reason: "",
                                  })
                                }
                                className="rounded-lg p-1.5 text-amber-600 hover:bg-amber-50 transition"
                                title={p.lock}
                              >
                                <Lock className="h-4 w-4" />
                              </button>
                            )}

                            {/* Suspend / Restore */}
                            {school.status === "suspended" ? (
                              <button
                                onClick={() =>
                                  setStatusModal({
                                    open: true,
                                    schoolId: school.id,
                                    action: "restore",
                                    schoolName: school.name || school.code,
                                    reason: "",
                                  })
                                }
                                className="rounded-lg p-1.5 text-indigo-600 hover:bg-indigo-50 transition"
                                title={p.restore}
                              >
                                <Play className="h-4 w-4" />
                              </button>
                            ) : (
                              <button
                                onClick={() =>
                                  setStatusModal({
                                    open: true,
                                    schoolId: school.id,
                                    action: "suspend",
                                    schoolName: school.name || school.code,
                                    reason: "",
                                  })
                                }
                                className="rounded-lg p-1.5 text-purple-600 hover:bg-purple-50 transition"
                                title={p.suspend}
                              >
                                <AlertTriangle className="h-4 w-4" />
                              </button>
                            )}

                            {/* Soft Delete */}
                            <button
                              onClick={() =>
                                setStatusModal({
                                  open: true,
                                  schoolId: school.id,
                                  action: "delete",
                                  schoolName: school.name || school.code,
                                  reason: "",
                                })
                              }
                              className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50 transition"
                              title={p.delete}
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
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
                {common.page} {pagination.page} / {pagination.totalPages} ({common.total} {pagination.total})
              </span>
              <div className="flex items-center gap-1">
                <button
                  disabled={pagination.page <= 1}
                  onClick={() => loadSchools(pagination.page - 1, search, statusFilter)}
                  className="rounded-lg border border-[#f5ebe1] bg-white px-3 py-1.5 text-xs font-semibold text-[#545f73] hover:bg-[#fff8f5] disabled:opacity-40 cursor-pointer"
                >
                  {t.manager.paymentPage.previous}
                </button>
                <button
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => loadSchools(pagination.page + 1, search, statusFilter)}
                  className="rounded-lg border border-[#f5ebe1] bg-white px-3 py-1.5 text-xs font-semibold text-[#545f73] hover:bg-[#fff8f5] disabled:opacity-40 cursor-pointer"
                >
                  {t.manager.paymentPage.next}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Modal: Invite School Admin */}
        {inviteModal.open &&
          createPortal(
            <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 overflow-y-auto">
              <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 my-auto max-h-[90vh] overflow-y-auto">
                <div className="flex items-center justify-between border-b border-[#f5ebe1] pb-3">
                  <h3 className="text-base font-bold text-[#1f1b17]">
                    {p.invite}: {inviteModal.schoolName}
                  </h3>
                  <button
                    onClick={() => setInviteModal({ open: false, schoolId: null, schoolName: "", schoolCode: "" })}
                    className="rounded-lg p-1 text-[#8c7166] hover:bg-[#fff8f5] cursor-pointer"
                  >
                    &times;
                  </button>
                </div>

                {inviteResult ? (
                  <div className="mt-4 space-y-3">
                    <div className="rounded-xl bg-emerald-50 p-4 border border-emerald-200 text-sm text-emerald-800">
                      <p className="font-semibold">{p.inviteCreated}</p>
                      <p className="text-xs mt-1">{p.sendLink}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        readOnly
                        value={`${window.location.origin}${inviteResult.inviteUrl}`}
                        className="w-full rounded-lg border border-[#f5ebe1] bg-[#fff8f5] px-3 py-2 text-xs font-mono text-[#1f1b17] select-all"
                      />
                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(`${window.location.origin}${inviteResult.inviteUrl}`);
                          alert(p.copied);
                        }}
                        className="rounded-lg bg-[#f27024] px-3 py-2 text-xs font-semibold text-white hover:bg-[#d95c14] whitespace-nowrap cursor-pointer"
                      >
                        {p.copy}
                      </button>
                    </div>
                    <button
                      onClick={() => setInviteModal({ open: false, schoolId: null, schoolName: "", schoolCode: "" })}
                      className="w-full mt-2 rounded-lg border border-[#f5ebe1] bg-white py-2 text-xs font-semibold text-[#545f73] hover:bg-[#fff8f5] cursor-pointer"
                    >
                      {p.close}
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleSendInvite} className="mt-4 space-y-4">
                    <p className="text-xs text-[#545f73]">
                      {p.inviteHelp}
                    </p>
                    <div>
                      <label className="block text-xs font-semibold text-[#1f1b17] mb-1">
                        {p.inviteEmail}
                      </label>
                      <input
                        type="email"
                        required
                        placeholder="admin@school.edu.vn"
                        value={inviteEmail}
                        onChange={(e) => setInviteEmail(e.target.value)}
                        className="w-full rounded-lg border border-[#f5ebe1] bg-white px-3 py-2 text-sm text-[#1f1b17] focus:border-[#f27024] focus:ring-1 focus:ring-[#f27024]"
                      />
                    </div>
                    <div className="flex items-center justify-end gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => setInviteModal({ open: false, schoolId: null, schoolName: "", schoolCode: "" })}
                        className="rounded-lg border border-[#f5ebe1] bg-white px-3 py-2 text-xs font-semibold text-[#545f73] hover:bg-[#fff8f5] cursor-pointer"
                      >
                        {p.cancel}
                      </button>
                      <button
                        type="submit"
                        disabled={inviting}
                        className="rounded-lg bg-[#f27024] px-4 py-2 text-xs font-semibold text-white hover:bg-[#d95c14] disabled:opacity-50 transition cursor-pointer"
                      >
                        {inviting ? p.sending : p.sendInvite}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>,
            document.body
          )}

        {/* Modal: Status Action (Lock, Unlock, Suspend, Restore, Delete) */}
        {statusModal.open &&
          createPortal(
            <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 overflow-y-auto">
              <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 my-auto max-h-[90vh] overflow-y-auto">
                <h3 className="text-base font-bold text-[#1f1b17]">
                  {({ lock: p.lock, unlock: p.unlock, suspend: p.suspend, restore: p.restore, delete: p.confirmDelete })[statusModal.action]}
                </h3>
                <p className="mt-1 text-xs text-[#545f73]">
                  {common.txSchool}: <strong>{statusModal.schoolName}</strong>
                </p>

                {(statusModal.action === "lock" || statusModal.action === "suspend") && (
                  <div className="mt-4">
                    <label className="block text-xs font-semibold text-[#1f1b17] mb-1">
                      {p.reason}
                    </label>
                    <textarea
                      required
                      rows={3}
                      placeholder={p.reasonPlaceholder}
                      value={statusModal.reason}
                      onChange={(e) => setStatusModal({ ...statusModal, reason: e.target.value })}
                      className="w-full rounded-lg border border-[#f5ebe1] bg-white p-2.5 text-xs text-[#1f1b17] focus:border-[#f27024] focus:ring-1 focus:ring-[#f27024]"
                    />
                  </div>
                )}

                {statusModal.action === "delete" && (
                  <div className="mt-4 rounded-xl bg-rose-50 p-3.5 border border-rose-200 text-xs text-rose-800">
                    <p className="font-semibold">{p.warning}</p>
                    <p className="mt-1">
                      {p.deleteWarning}
                    </p>
                  </div>
                )}

                <div className="mt-6 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setStatusModal({ open: false, schoolId: null, action: null, schoolName: "", reason: "" })}
                    className="rounded-lg border border-[#f5ebe1] bg-white px-3 py-2 text-xs font-semibold text-[#545f73] hover:bg-[#fff8f5] cursor-pointer"
                  >
                    {p.cancel}
                  </button>
                  <button
                    type="button"
                    disabled={processingStatus || ((statusModal.action === "lock" || statusModal.action === "suspend") && !statusModal.reason.trim())}
                    onClick={handleStatusAction}
                    className={`rounded-lg px-4 py-2 text-xs font-semibold text-white shadow-xs disabled:opacity-50 transition cursor-pointer ${
                      statusModal.action === "delete"
                        ? "bg-rose-600 hover:bg-rose-700"
                        : "bg-[#f27024] hover:bg-[#d95c14]"
                    }`}
                  >
                    {processingStatus ? p.processing : p.confirm}
                  </button>
                </div>
              </div>
            </div>,
            document.body
          )}
      </div>
    </ManagerLayout>
  );
}
