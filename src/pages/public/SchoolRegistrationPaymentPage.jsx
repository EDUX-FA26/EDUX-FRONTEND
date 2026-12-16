import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useLanguage } from "../../contexts/LanguageContext";
import { getSchoolRegistrationStatus, resendActivationEmail } from "../../services/publicRegistrationApi";

const SESSION_KEY = "edux:pending-school-registration";

export default function SchoolRegistrationPaymentPage() {
  const { registrationId } = useParams();
  const { lang } = useLanguage();
  const tr = (vi, en) => lang === "en" ? en : vi;
  const [registration, setRegistration] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState("");
  const [token] = useState(() => {
    try {
      const previous = JSON.parse(sessionStorage.getItem(SESSION_KEY));
      return previous?.id === registrationId ? previous.trackingToken : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }
    let active = true;
    let interval;
    const started = Date.now();
    async function load() {
      try {
        const { data } = await getSchoolRegistrationStatus(registrationId, token);
        if (!active) return;
        setRegistration(data);
        if (data.status === "paid" || data.payment_status !== "pending") window.clearInterval(interval);
      } catch {
        if (active) setStatus("loadError");
      } finally {
        if (active) setLoading(false);
        if (Date.now() - started >= 120000) window.clearInterval(interval);
      }
    }
    interval = window.setInterval(load, 5000);
    load();
    return () => { active = false; window.clearInterval(interval); };
  }, [registrationId, token]);

  async function resend() {
    setSending(true);
    try {
      const { data } = await resendActivationEmail(registrationId, token);
      setStatus(data?.sent ? "resent" : "sendError");
    } catch {
      setStatus("sendError");
    } finally {
      setSending(false);
    }
  }

  const messages = {
    loadError: tr("Không tải được giao dịch. Hãy thử tải lại trang.", "Could not load the payment. Try reloading this page."),
    resent: tr("Đã gửi email kích hoạt.", "Activation email sent."),
    sendError: tr("Chưa gửi được email kích hoạt.", "Activation email delivery failed."),
  };
  return (
    <main className="min-h-screen bg-[var(--color-surface)] px-4 py-10">
      <section className="mx-auto grid max-w-xl gap-4 rounded-2xl border border-[var(--color-border)] p-5 sm:p-8">
        <h1 className="text-2xl font-bold">{tr("Giao dịch đăng ký trước đây", "Existing registration payment")}</h1>
        {loading ? <p role="status">{tr("Đang tải…", "Loading…")}</p> : registration ? <>
          <h2 className="break-words font-semibold">{registration.school_name}</h2>
          {registration.status === "paid"
            ? <p>{tr("Đã xác nhận thanh toán. Hãy kiểm tra email kích hoạt tài khoản.", "Payment confirmed. Check your activation email.")}</p>
            : registration.payment_status === "pending"
              ? <p>{tr("Đang kiểm tra đơn PayOS đã phát hành.", "Checking the existing PayOS order.")}</p>
              : <p>{tr("Hãy liên hệ Manager để tiếp nhận cơ sở bằng lời mời.", "Contact your Manager for a campus invitation.")}</p>}
          {registration.status === "paid" && (
            <button type="button" onClick={resend} disabled={sending} className="min-h-11 justify-self-start rounded-xl border border-[var(--color-border)] px-4 font-semibold disabled:opacity-50">
              {sending ? tr("Đang gửi…", "Sending…") : tr("Gửi lại email kích hoạt", "Resend activation email")}
            </button>
          )}
        </> : !status && <p>{tr("Không tìm thấy phiên theo dõi giao dịch.", "The payment tracking session is unavailable.")}</p>}
        {messages[status] && <p role="status">{messages[status]}</p>}
        <Link className="min-h-11 font-semibold underline" to="/login">{tr("Về trang đăng nhập", "Back to sign in")}</Link>
      </section>
    </main>
  );
}
