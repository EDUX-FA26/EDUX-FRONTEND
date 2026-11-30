import React, { useEffect, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import {
  CreditCard,
  RotateCcw,
  Search,
  RefreshCw,
  Eye,
  CheckCircle2,
  AlertTriangle,
  Clock,
  ShieldCheck,
  Building2,
} from "lucide-react";
import ManagerLayout from "../../components/platform/ManagerLayout";
import EduxAlert from "../../components/common/EduxAlert";
import { getTransactions, getRefunds } from "../../services/platformApi";
import ManagerExportButton from "./ManagerExportButton";
import { useLanguage } from "../../contexts/LanguageContext";

export default function ManagerPaymentsPage() {
  const { key } = useLocation();
  const [params] = useSearchParams();
  const keyword = params.get("search")?.trim().slice(0, 100) || "";
  return <ManagerPayments key={key} initialSearch={keyword} />;
}

function ManagerPayments({ initialSearch }) {
  const { lang, t } = useLanguage();
  const p = t.manager.paymentPage;
  const tr = t.superadmin.refunds;
  const [activeTab, setActiveTab] = useState("transactions"); // "transactions" | "refunds"

  // Transactions state
  const [transactions, setTransactions] = useState([]);
  const [txPagination, setTxPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [txSearch, setTxSearch] = useState(initialSearch);
  const [txStatusFilter, setTxStatusFilter] = useState("");
  const [txLoading, setTxLoading] = useState(true);

  // Refunds state
  const [refunds, setRefunds] = useState([]);
  const [rfPagination, setRfPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [rfSearch, setRfSearch] = useState("");
  const [rfStatusFilter, setRfStatusFilter] = useState("");
  const [rfLoading, setRfLoading] = useState(false);

  const [error, setError] = useState("");

  const loadTransactions = async (page = 1, currentSearch = txSearch, currentStatus = txStatusFilter) => {
    setTxLoading(true);
    setError("");
    try {
      const res = await getTransactions({
        page,
        limit: txPagination.limit,
        search: currentSearch.trim() || undefined,
        status: currentStatus || undefined,
      });
      setTransactions(res.data.items || []);
      setTxPagination(res.data.pagination || { page: 1, limit: 10, total: 0, totalPages: 1 });
    } catch (err) {
      setError(err.response?.data?.message || p.loadTxError);
    } finally {
      setTxLoading(false);
    }
  };

  const loadRefunds = async (page = 1, currentSearch = rfSearch, currentStatus = rfStatusFilter) => {
    setRfLoading(true);
    setError("");
    try {
      const res = await getRefunds({
        page,
        limit: rfPagination.limit,
        search: currentSearch.trim() || undefined,
        status: currentStatus || undefined,
      });
      setRefunds(res.data.items || []);
      setRfPagination(res.data.pagination || { page: 1, limit: 10, total: 0, totalPages: 1 });
    } catch (err) {
      setError(err.response?.data?.message || p.loadRefundError);
    } finally {
      setRfLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === "transactions") {
      loadTransactions(1, txSearch, txStatusFilter);
    } else {
      loadRefunds(1, rfSearch, rfStatusFilter);
    }
  }, [activeTab, txStatusFilter, rfStatusFilter]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (activeTab === "transactions") {
      loadTransactions(1, txSearch, txStatusFilter);
    } else {
      loadRefunds(1, rfSearch, rfStatusFilter);
    }
  };

  const handleClearFilter = () => {
    if (activeTab === "transactions") {
      if (txSearch || txStatusFilter) {
        setTxSearch("");
        setTxStatusFilter("");
        loadTransactions(1, "", "");
      }
    } else {
      if (rfSearch || rfStatusFilter) {
        setRfSearch("");
        setRfStatusFilter("");
        loadRefunds(1, "", "");
      }
    }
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
            onClick={() =>
              activeTab === "transactions"
                ? loadTransactions(txPagination.page, txSearch, txStatusFilter)
                : loadRefunds(rfPagination.page, rfSearch, rfStatusFilter)
            }
            disabled={txLoading || rfLoading}
            className="h-10 px-3.5 rounded-xl bg-white/95 hover:bg-white border border-orange-200/80 text-xs sm:text-sm font-semibold text-slate-800 hover:text-[#EA580C] shadow-2xs transition inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
          >
            <RefreshCw className={`h-4 w-4 ${txLoading || rfLoading ? "animate-spin text-[#EA580C]" : ""}`} />
            <span>{tr.refresh}</span>
          </button>
        </div>

        {error && (
          <div className="shrink-0 mb-3">
            <EduxAlert
              type="error"
              message={error}
              onClose={() => setError("")}
            />
          </div>
        )}

        {/* Merged Tabs + Search/Filter Row */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 mb-3">
          {/* Left: Tab Switcher */}
          <div className="flex max-w-full flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab("transactions")}
              className={`flex items-center gap-1.5 px-3.5 h-9 rounded-xl text-xs font-semibold transition cursor-pointer ${
                activeTab === "transactions"
                  ? "bg-[#f27024] text-white shadow-xs"
                  : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50 hover:text-slate-900"
              }`}
            >
              <CreditCard className="h-3.5 w-3.5" />
              {p.transactions} ({txPagination.total})
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("refunds")}
              className={`flex items-center gap-1.5 px-3.5 h-9 rounded-xl text-xs font-semibold transition cursor-pointer ${
                activeTab === "refunds"
                  ? "bg-[#f27024] text-white shadow-xs"
                  : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50 hover:text-slate-900"
              }`}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {p.refunds} ({rfPagination.total})
            </button>
          </div>

          {/* Right: Search & Filter Toolbar */}
          <div className="flex w-full min-w-0 items-center gap-2.5 flex-wrap xl:w-auto">
            <form onSubmit={handleSearchSubmit} className="relative flex-1 min-w-[200px] sm:w-72">
              <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                placeholder={p.search}
                value={activeTab === "transactions" ? txSearch : rfSearch}
                onChange={(e) => {
                  if (activeTab === "transactions") setTxSearch(e.target.value);
                  else setRfSearch(e.target.value);
                }}
                className="h-9 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-xs shadow-xs focus:border-[#f27024] focus:outline-none focus:ring-1 focus:ring-[#f27024] text-slate-800 placeholder-slate-400"
              />
            </form>

            <div className="relative">
              {activeTab === "transactions" ? (
                <select
                  value={txStatusFilter}
                  onChange={(e) => setTxStatusFilter(e.target.value)}
                  className="h-9 w-40 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 shadow-xs focus:border-[#f27024] focus:outline-none"
                >
                  <option value="">{tr.txAll}</option>
                  <option value="success">{tr.txSuccess}</option>
                  <option value="pending">{tr.txPending}</option>
                  <option value="failed">{tr.txFailed}</option>
                  <option value="refunded">{tr.txRefunded}</option>
                </select>
              ) : (
                <select
                  value={rfStatusFilter}
                  onChange={(e) => setRfStatusFilter(e.target.value)}
                  className="h-9 w-40 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 shadow-xs focus:border-[#f27024] focus:outline-none"
                >
                  <option value="">{tr.txAll}</option>
                  <option value="requested">{t.manager.exportReport.requested}</option>
                  <option value="approved">{t.manager.exportReport.approved}</option>
                  <option value="rejected">{t.manager.exportReport.rejected}</option>
                  <option value="succeeded">{t.manager.exportReport.completed}</option>
                  <option value="failed">{t.manager.exportReport.failed}</option>
                </select>
              )}
            </div>

            <button
              type="button"
              onClick={handleClearFilter}
              className="h-9 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-600 shrink-0 inline-flex items-center gap-1.5 transition cursor-pointer"
              title={tr.clear}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {tr.clear}
            </button>
            <ManagerExportButton type={activeTab} search={activeTab === "transactions" ? txSearch : rfSearch} status={activeTab === "transactions" ? txStatusFilter : rfStatusFilter} />
          </div>
        </div>

        {/* White Card Container for Table */}
        <div className="flex-1 min-h-[240px] bg-white rounded-2xl border border-slate-200 flex flex-col overflow-hidden shadow-xs">
          {activeTab === "transactions" ? (
            <>
              {/* Transactions Table: Scrollable independently */}
              <div className="flex-1 min-h-0 overflow-y-auto overflow-x-auto">
                <table className="w-full min-w-[850px] text-left text-sm">
                  <thead className="sticky top-0 bg-[#fff8f5] z-10 text-xs font-bold text-[#8c7166] uppercase tracking-wider border-b border-[#f5ebe1]">
                    <tr>
                      <th className="py-3 px-4 whitespace-nowrap">{p.ref}</th>
                      <th className="py-3 px-4">{tr.txSchool}</th>
                      <th className="py-3 px-4 whitespace-nowrap">{tr.txPlan}</th>
                      <th className="py-3 px-4 whitespace-nowrap">{tr.txAmount}</th>
                      <th className="py-3 px-4 whitespace-nowrap">{p.refunded}</th>
                      <th className="py-3 px-4 whitespace-nowrap">{tr.txMethod}</th>
                      <th className="py-3 px-4 whitespace-nowrap">{tr.status}</th>
                      <th className="py-3 px-4 whitespace-nowrap">{p.paymentTime}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f5ebe1] text-[#1f1b17]">
                    {txLoading ? (
                      <tr>
                        <td colSpan={8} className="py-10 text-center text-[#8c7166]">
                          {tr.txLoading}
                        </td>
                      </tr>
                    ) : transactions.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-10 text-center text-[#8c7166]">
                          {tr.txEmpty}
                        </td>
                      </tr>
                    ) : (
                      transactions.map((tx) => (
                        <tr key={tx.id} className="hover:bg-[#fff8f5] transition-colors">
                          <td className="py-3.5 px-4 font-mono text-xs font-semibold text-[#1f1b17] whitespace-nowrap">
                            {tx.order_reference || tx.id?.slice(0, 8)}
                          </td>
                          <td className="py-3.5 px-4 min-w-0">
                            <p className="font-semibold text-[#1f1b17] truncate max-w-[200px]">{tx.school_name || "—"}</p>
                            <span className="font-mono text-xs text-[#8c7166]">{tx.school_code}</span>
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span className="rounded bg-[#fff8f5] border border-[#ffdbcc] px-2 py-0.5 text-xs font-semibold text-[#f27024]">
                              {tx.plan_name || p.planFallback}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 font-bold text-[#1f1b17] whitespace-nowrap">
                            {Number(tx.amount || 0).toLocaleString(lang === "en" ? "en-US" : "vi-VN")} đ
                          </td>
                          <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                            {Number(tx.refunded_amount || 0) > 0 ? (
                              <span className="font-semibold text-rose-600">
                                {Number(tx.refunded_amount).toLocaleString(lang === "en" ? "en-US" : "vi-VN")} đ
                              </span>
                            ) : (
                              <span className="text-[#8c7166]">0 đ</span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span className="rounded bg-[#fff8f5] border border-[#ffdbcc] px-2 py-0.5 text-[11px] font-semibold text-[#f27024] uppercase">
                              {tx.payment_method || "payos"}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span
                              className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                tx.status === "success"
                                  ? "bg-emerald-100 text-emerald-800"
                                  : tx.status === "pending"
                                  ? "bg-amber-100 text-amber-800"
                                  : "bg-red-100 text-red-800"
                              }`}
                            >
                              {({ success: tr.txSuccess, pending: tr.txPending, failed: tr.txFailed, refunded: tr.txRefunded })[tx.status] || tx.status}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-xs text-[#8c7166] whitespace-nowrap">
                            {tx.created_at ? new Date(tx.created_at).toLocaleString(lang === "en" ? "en-US" : "vi-VN") : "—"}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* Transactions Pagination */}
              {txPagination.totalPages > 1 && (
                <div className="shrink-0 flex items-center justify-between border-t border-[#f5ebe1] bg-[#fff8f5] px-4 py-2.5">
                  <span className="text-xs text-[#545f73]">
                    {p.page} {txPagination.page} / {txPagination.totalPages} ({p.total} {txPagination.total} {tr.txCount})
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      disabled={txPagination.page <= 1}
                      onClick={() => loadTransactions(txPagination.page - 1, txSearch, txStatusFilter)}
                      className="rounded-lg border border-[#f5ebe1] bg-white px-3 py-1.5 text-xs font-semibold text-[#545f73] hover:bg-[#fff8f5] disabled:opacity-40 cursor-pointer"
                    >
                      {p.previous}
                    </button>
                    <button
                      disabled={txPagination.page >= txPagination.totalPages}
                      onClick={() => loadTransactions(txPagination.page + 1, txSearch, txStatusFilter)}
                      className="rounded-lg border border-[#f5ebe1] bg-white px-3 py-1.5 text-xs font-semibold text-[#545f73] hover:bg-[#fff8f5] disabled:opacity-40 cursor-pointer"
                    >
                      {p.next}
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : (
            <>
              {/* Refunds Table: Scrollable independently */}
              <div className="flex-1 min-h-0 overflow-y-auto overflow-x-auto">
                <table className="w-full min-w-[850px] text-left text-sm">
                  <thead className="sticky top-0 bg-[#fff8f5] z-10 text-xs font-bold text-[#8c7166] uppercase tracking-wider border-b border-[#f5ebe1]">
                    <tr>
                      <th className="py-3 px-4 whitespace-nowrap">{p.requestId}</th>
                      <th className="py-3 px-4">{tr.txSchool}</th>
                      <th className="py-3 px-4 whitespace-nowrap">{p.refundAmount}</th>
                      <th className="py-3 px-4">{tr.reason}</th>
                      <th className="py-3 px-4 whitespace-nowrap">{p.requester}</th>
                      <th className="py-3 px-4 whitespace-nowrap">{tr.status}</th>
                      <th className="py-3 px-4 whitespace-nowrap">{p.paymentTime}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f5ebe1] text-[#1f1b17]">
                    {rfLoading ? (
                      <tr>
                        <td colSpan={7} className="py-10 text-center text-[#8c7166]">
                          {tr.loading}
                        </td>
                      </tr>
                    ) : refunds.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-10 text-center text-[#8c7166]">
                          {p.noRefunds}
                        </td>
                      </tr>
                    ) : (
                      refunds.map((rf) => (
                        <tr key={rf.id} className="hover:bg-[#fff8f5] transition-colors">
                          <td className="py-3.5 px-4 font-mono text-xs font-semibold text-[#1f1b17] whitespace-nowrap">
                            {rf.id?.slice(0, 8)}
                          </td>
                          <td className="py-3.5 px-4 min-w-0">
                            <p className="font-semibold text-[#1f1b17] truncate max-w-[200px]">{rf.school_name || "—"}</p>
                            <span className="font-mono text-xs text-[#8c7166]">{rf.school_code}</span>
                          </td>
                          <td className="py-3.5 px-4 font-bold text-rose-600 whitespace-nowrap">
                            {Number(rf.amount || 0).toLocaleString(lang === "en" ? "en-US" : "vi-VN")} đ
                          </td>
                          <td className="py-3.5 px-4 text-xs text-[#545f73] max-w-xs truncate" title={rf.reason}>
                            {rf.reason || "—"}
                          </td>
                          <td className="py-3.5 px-4 text-xs text-[#545f73] whitespace-nowrap">
                            {rf.requester_email || rf.requester_name || "School Admin"}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span
                              className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                rf.status === "succeeded"
                                  ? "bg-emerald-100 text-emerald-800"
                                  : rf.status === "approved"
                                  ? "bg-[#fff8f5] border border-[#ffdbcc] text-[#f27024]"
                                  : rf.status === "requested"
                                  ? "bg-amber-100 text-amber-800"
                                  : rf.status === "rejected"
                                  ? "bg-[#fcf2eb] text-[#8c7166]"
                                  : "bg-red-100 text-red-800"
                              }`}
                            >
                              {rf.status === "succeeded"
                                ? t.manager.exportReport.completed
                                : rf.status === "approved"
                                ? t.manager.exportReport.approved
                                : rf.status === "requested"
                                ? t.manager.exportReport.requested
                                : rf.status === "rejected"
                                ? t.manager.exportReport.rejected
                                : rf.status === "failed"
                                ? t.manager.exportReport.failed
                                : rf.status}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-xs text-[#8c7166] whitespace-nowrap">
                            {rf.created_at ? new Date(rf.created_at).toLocaleString(lang === "en" ? "en-US" : "vi-VN") : "—"}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* Refunds Pagination */}
              {rfPagination.totalPages > 1 && (
                <div className="shrink-0 flex items-center justify-between border-t border-[#f5ebe1] bg-[#fff8f5] px-4 py-2.5">
                  <span className="text-xs text-[#545f73]">
                    {p.page} {rfPagination.page} / {rfPagination.totalPages} ({p.total} {rfPagination.total} {p.requests})
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      disabled={rfPagination.page <= 1}
                      onClick={() => loadRefunds(rfPagination.page - 1, rfSearch, rfStatusFilter)}
                      className="rounded-lg border border-[#f5ebe1] bg-white px-3 py-1.5 text-xs font-semibold text-[#545f73] hover:bg-[#fff8f5] disabled:opacity-40 cursor-pointer"
                    >
                      {p.previous}
                    </button>
                    <button
                      disabled={rfPagination.page >= rfPagination.totalPages}
                      onClick={() => loadRefunds(rfPagination.page + 1, rfSearch, rfStatusFilter)}
                      className="rounded-lg border border-[#f5ebe1] bg-white px-3 py-1.5 text-xs font-semibold text-[#545f73] hover:bg-[#fff8f5] disabled:opacity-40 cursor-pointer"
                    >
                      {p.next}
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </ManagerLayout>
  );
}
