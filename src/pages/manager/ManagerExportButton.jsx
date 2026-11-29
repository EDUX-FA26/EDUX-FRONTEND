import React, { useState } from "react";
import { Download } from "lucide-react";
import { useLanguage } from "../../contexts/LanguageContext";
import { getRefunds, getTransactions } from "../../services/platformApi";
import { buildTransactionReport, MAX_REPORT_TRANSACTIONS } from "../superadmin/transactionReport";

import { buildRefundReport } from "./managerRefundReport";

export default function ManagerExportButton({ type = "transactions", search = "", status = "" }) {
  const { lang, t } = useLanguage();
  const tr = t.manager.exportReport;
  const common = t.superadmin.refunds;
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");
  const handleExport = async () => {
    setExporting(true); setError("");
    try {
      const cleanSearch = search.trim();
      const response = await (type === "refunds" ? getRefunds : getTransactions)({ page: 1, limit: MAX_REPORT_TRANSACTIONS, search: cleanSearch || undefined, status: status || undefined });
      const items = response.data?.items;
      const total = response.data?.pagination?.total;
      if (!Array.isArray(items) || !Number.isInteger(total) || total > MAX_REPORT_TRANSACTIONS || items.length !== total) { setError(tr.changed); return; }
      const workbook = type === "refunds" ? await buildRefundReport(items, tr, common, lang, cleanSearch, status) : await buildTransactionReport(items, { tr: common, lang, search: cleanSearch, status });
      const buffer = await workbook.xlsx.writeBuffer();
      const url = URL.createObjectURL(new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
      const anchor = document.createElement("a"); anchor.href = url; anchor.download = `edux-${type}-${new Date().toISOString().slice(0, 10)}.xlsx`;
      document.body.appendChild(anchor); anchor.click(); anchor.remove(); window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) { console.error("Manager report export failed:", err); setError(tr.error); }
    finally { setExporting(false); }
  };
  return <div className="flex min-w-0 flex-wrap items-center gap-2"><button type="button" onClick={handleExport} disabled={exporting} className="inline-flex min-h-9 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"><Download size={15} aria-hidden="true" />{exporting ? tr.exporting : tr[type]}</button>{error && <span role="alert" className="text-xs text-red-700">{error}</span>}</div>;
}
