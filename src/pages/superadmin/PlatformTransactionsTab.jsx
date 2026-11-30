import React, { useEffect, useState } from "react";
import { getTransactions } from "../../services/platformApi";
import { useLanguage } from "../../contexts/LanguageContext";
import { Download } from "lucide-react";
import { buildTransactionReport, MAX_REPORT_TRANSACTIONS } from "./transactionReport";

const formatMoney = (amount, lang) => new Intl.NumberFormat(lang === "en" ? "en-US" : "vi-VN", {
  style: "currency", currency: "VND", maximumFractionDigits: 0,
}).format(Number(amount || 0));

export default function PlatformTransactionsTab({ reloadVersion, initialSearch = "" }) {
  const { lang, t } = useLanguage();
  const tr = t.superadmin.refunds;
  const [search, setSearch] = useState(initialSearch);
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ items: [], pagination: { total: 0, totalPages: 1 } });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(false);
    getTransactions({ page, limit: 10, search: search.trim() || undefined, status: status || undefined })
      .then((response) => {
        if (active) setData({ items: response.data?.items || [], pagination: response.data?.pagination || { total: 0, totalPages: 1 } });
      })
      .catch(() => { if (active) setError(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [page, search, status, reloadVersion]);

  const statusLabels = { success: tr.txSuccess, pending: tr.txPending, failed: tr.txFailed, refunded: tr.txRefunded };
  const exportReport = async () => {
    setExporting(true);
    setExportError("");
    try {
      const selectedSearch = search.trim();
      const response = await getTransactions({ page: 1, limit: MAX_REPORT_TRANSACTIONS, search: selectedSearch || undefined, status: status || undefined });
      const items = response.data?.items;
      const total = response.data?.pagination?.total;
      // The count and data queries can observe different database states.
      // Refuse a partial report if the dataset changed or exceeds Excel's limit.
      if (!Array.isArray(items) || !Number.isInteger(total) || total > MAX_REPORT_TRANSACTIONS || items.length !== total) {
        setExportError(tr.exportChanged);
        return;
      }
      const workbook = await buildTransactionReport(items, { tr, lang, search: selectedSearch, status });
      const buffer = await workbook.xlsx.writeBuffer();
      const url = URL.createObjectURL(new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `edux-transactions-${new Date().toISOString().slice(0, 10)}.xlsx`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      console.error("Transaction report export failed:", err);
      setExportError(tr.exportError);
    } finally {
      setExporting(false);
    }
  };
  return (
    <div className="flex-1 min-h-0 flex flex-col gap-3">
      <div className="flex shrink-0 flex-col gap-2 sm:flex-row sm:flex-wrap">
        <input className="h-10 w-full min-w-0 rounded-xl border border-slate-200 px-3 text-xs sm:w-64" type="search" aria-label={tr.txSearch} placeholder={tr.txSearch} value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} />
        <select className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs sm:w-auto" aria-label={tr.status} value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>
          <option value="">{tr.txAll}</option>
          {Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
        <button type="button" onClick={exportReport} disabled={exporting} className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50 sm:ml-auto sm:w-auto">
          <Download size={16} aria-hidden="true" /> {exporting ? tr.exporting : tr.exportExcel}
        </button>
      </div>
      {exportError && <p role="alert" className="rounded-xl bg-red-50 p-3 text-xs text-red-700">{exportError}</p>}
      <div className="flex-1 min-h-[220px] overflow-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="space-y-3 p-3 md:hidden">
          {loading ? <p className="p-6 text-center text-sm text-slate-500">{tr.txLoading}</p> : error ? <p role="alert" className="p-6 text-center text-sm text-red-600">{tr.txError}</p> : data.items.length === 0 ? <p className="p-6 text-center text-sm text-slate-500">{tr.txEmpty}</p> : data.items.map((item) => (
            <article key={item.id} className="rounded-xl border border-slate-200 p-3 text-xs">
              <div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0 font-bold text-slate-900 break-words">{item.school_name}</div><span className="font-semibold text-orange-700">{statusLabels[item.status] || item.status || "—"}</span></div>
              <dl className="mt-3 grid grid-cols-1 gap-2 min-[400px]:grid-cols-2">
                {[[tr.txOrder, item.order_reference], [tr.txReference, item.transaction_reference], [tr.txPlan, item.plan_name || item.plan_id], [tr.txMethod, item.payment_method], [tr.txAmount, formatMoney(item.amount, lang)], [tr.txTime, item.paid_at || item.created_at ? new Date(item.paid_at || item.created_at).toLocaleString(lang === "en" ? "en-US" : "vi-VN") : "—"]].map(([label, value]) => <div key={label} className="min-w-0"><dt className="text-slate-500">{label}</dt><dd className="mt-0.5 break-all font-medium text-slate-900">{value || "—"}</dd></div>)}
              </dl>
            </article>
          ))}
        </div>
        <table className="hidden min-w-[900px] w-full text-left text-xs md:table">
          <thead className="sticky top-0 bg-white border-b border-slate-200 text-slate-500 uppercase">
            <tr>{[tr.txSchool, tr.txOrder, tr.txReference, tr.txPlan, tr.txAmount, tr.txMethod, tr.status, tr.txTime].map((label) => <th key={label} className="px-4 py-3 whitespace-nowrap">{label}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? <tr><td colSpan="8" className="p-10 text-center text-slate-500">{tr.txLoading}</td></tr> : error ? <tr><td colSpan="8" className="p-10 text-center text-red-600">{tr.txError}</td></tr> : data.items.length === 0 ? <tr><td colSpan="8" className="p-10 text-center text-slate-500">{tr.txEmpty}</td></tr> : data.items.map((item) => (
              <tr key={item.id} className="hover:bg-slate-50">
                <td className="px-4 py-3"><div className="font-semibold text-slate-900">{item.school_name}</div><div className="text-slate-500">{item.school_code}</div></td>
                <td className="px-4 py-3 font-mono">{item.order_reference || "—"}</td>
                <td className="px-4 py-3 font-mono">{item.transaction_reference || "—"}</td>
                <td className="px-4 py-3">{item.plan_name || item.plan_id || "—"}</td>
                <td className="px-4 py-3 whitespace-nowrap font-semibold">{formatMoney(item.amount, lang)}</td>
                <td className="px-4 py-3">{item.payment_method || "—"}</td>
                <td className="px-4 py-3">{statusLabels[item.status] || item.status || "—"}</td>
                <td className="px-4 py-3 whitespace-nowrap">{item.paid_at || item.created_at ? new Date(item.paid_at || item.created_at).toLocaleString(lang === "en" ? "en-US" : "vi-VN") : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
        <span>{tr.page} {page} / {data.pagination.totalPages} ({tr.total} {data.pagination.total} {tr.txCount})</span>
        <div className="flex gap-2">
          <button type="button" className="rounded-lg border border-slate-200 bg-white px-3 py-1 disabled:opacity-40" disabled={loading || page <= 1} onClick={() => setPage((value) => value - 1)}>{tr.previous}</button>
          <button type="button" className="rounded-lg border border-slate-200 bg-white px-3 py-1 disabled:opacity-40" disabled={loading || page >= data.pagination.totalPages} onClick={() => setPage((value) => value + 1)}>{tr.next}</button>
        </div>
      </div>
    </div>
  );
}
