import React, { useEffect, useState } from "react";
import EduxAlert from "../../components/common/EduxAlert";
import { useLanguage } from "../../contexts/LanguageContext";
import { getPlanTerms, publishPlanTerms } from "../../services/platformApi";

export default function PlanTermsPanel({ plan, onClose }) {
  const { lang } = useLanguage();
  const tr = (vi, en) => lang === "en" ? en : vi;
  const [versions, setVersions] = useState([]);
  const [content, setContent] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let live = true;
    getPlanTerms(plan.id).then((result) => {
      if (live) setVersions(result.data);
    }).catch((err) => {
      if (live) setError(err.response?.data?.message || (lang === "en" ? "Could not load terms." : "Không tải được điều khoản."));
    }).finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [plan.id, lang]);

  async function publish(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const { data } = await publishPlanTerms(plan.id, content.trim());
      setVersions((current) => [data, ...current]);
      setContent("");
    } catch (err) {
      setError(err.response?.data?.message || tr("Không công bố được điều khoản.", "Could not publish terms."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="my-4 grid gap-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold">{tr("Điều khoản dịch vụ", "Service terms")} · {plan.name}</h2>
        <button className="min-h-11 rounded-lg border border-[var(--color-border)] px-4" type="button" disabled={saving} onClick={onClose}>{tr("Đóng", "Close")}</button>
      </div>
      {error && <EduxAlert type="error" message={error} />}
      {!loading && !error && versions.length === 0 && <p role="status" className="text-sm text-[var(--color-ink-muted)]">
        {tr("Chưa công bố điều khoản. School Admin chưa thể thanh toán gói này.", "No terms have been published. School Admins cannot pay for this plan yet.")}
      </p>}
      {loading ? <p role="status">{tr("Đang tải…", "Loading…")}</p> : versions.map((version, index) => (
        <details key={version.id} className="rounded-xl border border-[var(--color-border)] p-3">
          <summary className="cursor-pointer font-semibold">
            {tr("Phiên bản", "Version")} {version.version}
            {index === 0 ? ` · ${tr("Hiện hành", "Current")}` : ""}
            {" · "}{new Date(version.published_at).toLocaleDateString(lang === "en" ? "en-US" : "vi-VN")}
          </summary>
          <p className="mt-2 whitespace-pre-wrap break-words">{version.content}</p>
        </details>
      ))}
      <form onSubmit={publish} className="grid gap-3">
        <label className="grid gap-1 font-semibold">
          {tr("Nội dung phiên bản mới", "New version content")}
          <textarea rows={6} maxLength={30000} required value={content} onChange={(event) => setContent(event.target.value)}
            className="w-full min-w-0 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3 font-normal" />
        </label>
        <button type="submit" className="min-h-11 justify-self-start rounded-xl bg-orange-700 px-4 font-semibold text-white disabled:opacity-50" disabled={loading || saving || !content.trim()}>
          {saving ? tr("Đang công bố…", "Publishing…") : tr("Công bố phiên bản mới", "Publish new version")}
        </button>
      </form>
    </section>
  );
}
