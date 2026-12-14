import React, { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { Building2, CircleCheck, ShieldCheck } from "lucide-react";
import SettingsToggle from "../../components/common/SettingsToggle";
import { useLanguage } from "../../contexts/LanguageContext";

const panel = "min-w-0 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 sm:p-6";

async function verificationRequest(action, payload, signal) {
  const baseUrl = (import.meta.env.VITE_API_URL || "/api").replace(/\/$/, "");
  const response = await fetch(`${baseUrl}/public/campus-verification/${action}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "omit",
    referrerPolicy: "no-referrer",
    body: JSON.stringify(payload),
    signal,
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.code || "VERIFICATION_ERROR");
  return result.data;
}

export default function CampusVerificationPage() {
  const { hash } = useLocation();
  const token = new URLSearchParams(hash.slice(1)).get("token");
  return <CampusVerification key={token} token={token} />;
}

function CampusVerification({ token }) {
  const { lang } = useLanguage();
  const tr = (vi, en) => lang === "en" ? en : vi;
  const locale = lang === "en" ? "en-US" : "vi-VN";
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [detailsConfirmed, setDetailsConfirmed] = useState(false);
  const [deploymentAccepted, setDeploymentAccepted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!/^[a-f0-9]{64}$/.test(token || "")) {
      setError("VERIFICATION_INVALID");
      return;
    }
    const controller = new AbortController();
    verificationRequest("preview", { token }, controller.signal)
      .then(setData)
      .catch((err) => { if (!controller.signal.aborted) setError(err.message); });
    return () => controller.abort();
  }, [token]);

  async function confirm(event) {
    event.preventDefault();
    if (!detailsConfirmed || !deploymentAccepted || submitting) return;
    setSubmitting(true);
    setError("");
    try {
      setData(await verificationRequest("confirm", {
        token, detailsConfirmed, deploymentAccepted, agreementVersion: data.agreement.version,
      }));
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  const errors = {
    VERIFICATION_INVALID: tr("Liên kết xác nhận không hợp lệ. Hãy kiểm tra lại email đã nhận.", "This verification link is invalid. Check the invitation email."),
    VERIFICATION_EXPIRED: tr("Liên kết đã hết hạn. Hãy liên hệ Superadmin để nhận liên kết mới.", "This link has expired. Contact the Superadmin for a new link."),
    VERIFICATION_REVOKED: tr("Liên kết đã bị thu hồi. Hãy dùng liên kết mới nhất trong email.", "This link was revoked. Use the newest link in your email."),
    VERIFICATION_CONSENT_REQUIRED: tr("Hãy xác nhận thông tin và đồng ý tiếp tục triển khai.", "Confirm the details and agree to proceed."),
  };
  const terminal = ["VERIFICATION_INVALID", "VERIFICATION_EXPIRED", "VERIFICATION_REVOKED"].includes(error);
  const confirmed = data?.status === "confirmed";
  const campus = data?.campus;
  const formatDate = (value) => new Intl.DateTimeFormat(locale, {
    dateStyle: "long", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh",
  }).format(new Date(value));
  const facts = campus && [
    [tr("Mã cơ sở", "Campus code"), campus.code],
    [tr("Tên cơ sở", "Campus name"), campus.name],
    [tr("Địa chỉ", "Address"), campus.address],
    [tr("Email đăng nhập School Admin", "School Admin sign-in email"), campus.representativeEmail],
    [tr("Số sinh viên dự kiến", "Projected student count"), campus.projectedStudentCount?.toLocaleString(locale)],
  ];

  return (
    <main className="min-h-screen bg-[var(--color-surface)] px-3 py-5 text-[var(--color-ink)] sm:px-6 sm:py-10">
      <div className="mx-auto grid w-full max-w-3xl min-w-0 gap-4">
        <header className={`${panel} flex flex-wrap items-start justify-between gap-3 border-t-4 border-t-[#F27024]`}>
          <div className="min-w-0 flex-1">
            <div className="mb-2 flex items-center gap-2 text-sm font-bold text-[var(--color-ink)]">
              <Building2 className="size-5 shrink-0 text-[#EA580C]" aria-hidden="true" /> EDUX
            </div>
            <h1 className="text-xl font-bold sm:text-2xl">{tr("Xác nhận triển khai cơ sở", "Confirm campus deployment")}</h1>
            <p className="mt-2 text-sm text-[var(--color-ink-muted)]">{tr("Kiểm tra thông tin cơ sở và thỏa thuận trước khi EDUX phân công người phụ trách.", "Review the campus details and agreement before EDUX assigns a Manager.")}</p>
          </div>
          <SettingsToggle localized />
        </header>

        {error && <p className={panel} role="alert">{errors[error] || tr("Chưa xử lý được yêu cầu. Hãy thử lại.", "The request could not be completed. Please try again.")}</p>}
        {!data && !error && <p className={panel} role="status">{tr("Đang kiểm tra liên kết…", "Checking your link…")}</p>}
        {confirmed && <section className={panel} role="status">
          <h2 className="flex items-center gap-2 font-bold"><CircleCheck className="size-5 shrink-0 text-emerald-600" aria-hidden="true" />{tr("Đã xác nhận triển khai", "Deployment confirmed")}</h2>
          <p className="mt-2 text-sm">{formatDate(data.confirmedAt)} · {tr("Giờ Việt Nam", "Vietnam time")}</p>
          <p className="mt-2 [overflow-wrap:anywhere]">{tr("Kiểm tra thư xác nhận và lời mời School Admin tại", "Check the confirmation and School Admin invitation at")} <strong>{campus.representativeEmail}</strong>.</p>
          <p className="mt-2">{tr("Mở liên kết trong email để tiếp nhận quyền. Dùng chính email đó để đăng nhập, hoàn tất hồ sơ cơ sở và chọn gói theo số lượng sinh viên.", "Open the email link to accept access. Use the same email to sign in, complete the campus profile and choose a plan for your student capacity.")}</p>
          <p className="mt-2 text-sm text-[var(--color-ink-muted)]">{tr("Nếu chưa thấy thư, kiểm tra thư rác hoặc nhờ Superadmin gửi lại.", "If you have not received the email, check spam or ask the Superadmin to resend it.")}</p>
        </section>}
        {campus && !terminal && <>
          <section className={panel}>
            <h2 className="text-lg font-semibold">{tr("Thông tin cơ sở", "Campus details")}</h2>
            <dl className="mt-3 grid gap-4 sm:grid-cols-2">
              {facts.map(([label, value]) => <div className="min-w-0" key={label}>
                <dt className="text-sm text-[var(--color-ink-muted)]">{label}</dt>
                <dd className="font-medium [overflow-wrap:anywhere]">{value ?? "—"}</dd>
              </div>)}
            </dl>
          </section>
          <section className={panel}>
            <h2 className="flex items-center gap-2 text-lg font-semibold">
              <ShieldCheck className="size-5 shrink-0 text-[#EA580C]" aria-hidden="true" />{tr("Thỏa thuận triển khai", "Deployment agreement")}
            </h2>
            <p className="mt-1 text-sm text-[var(--color-ink-muted)]">{tr("Phiên bản", "Version")} {data.agreement.version}</p>
            <ol className="mt-4 list-decimal space-y-3 pl-5">
              {(data.agreement[lang] || data.agreement.vi).map((paragraph) => <li key={paragraph}>{paragraph}</li>)}
            </ol>
          </section>
          {!confirmed && <form className={`${panel} grid gap-3`} onSubmit={confirm}>
            <p className="text-sm text-[var(--color-ink-muted)]">{tr("Hạn xác nhận", "Confirmation deadline")} · {formatDate(data.expiresAt)} ({tr("giờ Việt Nam", "Vietnam time")})</p>
            <label className="flex min-h-11 items-start gap-3">
              <input className="mt-1 size-5 shrink-0 accent-[#C2410C]" type="checkbox" required checked={detailsConfirmed} disabled={submitting}
                onChange={(event) => setDetailsConfirmed(event.target.checked)} />
              <span>{tr("Tôi xác nhận thông tin cơ sở ở trên là chính xác.", "I confirm that the campus details above are accurate.")}</span>
            </label>
            <label className="flex min-h-11 items-start gap-3">
              <input className="mt-1 size-5 shrink-0 accent-[#C2410C]" type="checkbox" required checked={deploymentAccepted} disabled={submitting}
                onChange={(event) => setDeploymentAccepted(event.target.checked)} />
              <span>{tr("Tôi đã đọc thỏa thuận và đồng ý tiếp tục triển khai.", "I have read the agreement and agree to proceed with deployment.")}</span>
            </label>
            <p className="text-sm text-[var(--color-ink-muted)]">{tr("Nếu cần sửa thông tin, hãy liên hệ người gửi email trước khi xác nhận.", "If details need correcting, contact the email sender before confirming.")}</p>
            <button type="submit" disabled={submitting || !detailsConfirmed || !deploymentAccepted}
              className="min-h-11 rounded-xl bg-[#C2410C] px-4 py-2 font-bold text-white hover:bg-[#9a3412] disabled:opacity-50 sm:justify-self-start">
              {submitting ? tr("Đang xác nhận…", "Confirming…") : tr("Xác nhận triển khai", "Confirm deployment")}
            </button>
          </form>}
        </>}
      </div>
    </main>
  );
}
