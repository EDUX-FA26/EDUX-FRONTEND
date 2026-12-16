import React, { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useLanguage } from "../../contexts/LanguageContext";
import { useSchool } from "../../contexts/SchoolContext";
import { checkSchoolBillingStatus } from "../../services/schoolApi";

const payosParams = ["payment", "orderCode", "schoolId", "code", "id", "cancel", "status"];

export default function SchoolBillingReturn({ onPendingChange }) {
  const { lang } = useLanguage();
  const tr = (vi, en) => lang === "en" ? en : vi;
  const { currentSchool, refreshSchoolContext, schools, selectSchool } = useSchool();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const [check, setCheck] = useState(0);
  const [state, setState] = useState("checking");
  const [switching, setSwitching] = useState(false);

  const payment = params.get("payment");
  const orderCode = params.get("orderCode");
  const paymentSchoolId = params.get("schoolId");
  const schoolId = currentSchool?.schoolId;
  const hasOrder = (payment === "return" || payment === "cancelled") && /^\d{1,16}$/.test(orderCode || "");
  const isDifferentSchool = Boolean(paymentSchoolId && paymentSchoolId !== schoolId);

  useEffect(() => {
    if (!hasOrder || isDifferentSchool || !schoolId) return;
    let current = true;
    let timer;
    let attempt = 0;
    setState("checking");
    onPendingChange?.(true);

    async function verify() {
      attempt += 1;
      try {
        const { data } = await checkSchoolBillingStatus(orderCode);
        if (!current) return;

        if (data?.transaction?.status === "success") {
          const campus = await refreshSchoolContext();
          if (!current) return;
          if (campus?.schoolId === schoolId && campus.role === "school_admin" && campus.academicAccess === true) {
            navigate("/admin/dashboard", { replace: true });
            return;
          }
          setState("paid");
        } else if (data?.transaction?.status === "pending") {
          if (payment === "return" && attempt < 6) {
            timer = window.setTimeout(verify, 2500);
            return;
          }
          setState(payment === "cancelled" ? "cancelPending" : "pending");
          return;
        } else if (data?.transaction?.status === "failed" || data?.transaction?.status === "cancelled" || data?.transaction?.status === "expired") {
          setState("failed");
          onPendingChange?.(false);
        } else {
          setState("unavailable");
        }
      } catch {
        if (current) setState("unavailable");
      }
    }

    verify();
    return () => {
      current = false;
      window.clearTimeout(timer);
      onPendingChange?.(false);
    };
  }, [hasOrder, isDifferentSchool, schoolId, payment, orderCode, check, refreshSchoolContext, navigate, onPendingChange]);

  if (!payment) return null;
  function dismiss() {
    const next = new URLSearchParams(params);
    payosParams.forEach((key) => next.delete(key));
    onPendingChange?.(false);
    setParams(next, { replace: true });
  }

  async function switchCampus() {
    setSwitching(true);
    try { await selectSchool(paymentSchoolId); }
    catch { setState("unavailable"); }
    finally { setSwitching(false); }
  }

  const states = {
    checking: tr("Đang kiểm tra giao dịch với PayOS…", "Checking your payment with PayOS…"),
    pending: tr("Giao dịch đang chờ PayOS xác nhận.", "PayOS has not confirmed this payment yet."),
    cancelPending: tr("Bạn đã quay lại từ cổng thanh toán. Đơn vẫn đang chờ xác nhận.", "You returned from checkout. The order is still awaiting confirmation."),
    failed: tr("Giao dịch đã hủy hoặc hết hạn. Bạn có thể chọn gói và thanh toán lại.", "This payment was cancelled or expired. You can choose a plan and try again."),
    unavailable: tr("Chưa kiểm tra được giao dịch. Hãy thử lại.", "We could not check this payment. Please retry."),
    paid: tr("Đã xác nhận thanh toán. Quyền truy cập cơ sở chưa sẵn sàng, hãy kiểm tra lại.", "Payment was confirmed. Campus access is still unavailable. Please check again."),
  };
  const wrongSchool = isDifferentSchool && hasOrder;
  const canSwitch = wrongSchool && schools.some((school) => school.id === paymentSchoolId && ["school_admin", "admin"].includes(school.role));
  const message = !hasOrder ? tr("Liên kết thanh toán không hợp lệ.", "Invalid payment return link.")
    : wrongSchool ? tr("Hãy chọn cơ sở đã tạo giao dịch này.", "Select the campus that created this payment.")
    : states[state];
  return (
    <section role="status" className="mb-4 grid gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-primary-bg)] p-4 text-sm">
      <p>{message}</p>
      <div className="flex flex-wrap items-center gap-2">
        {canSwitch && <button type="button" disabled={switching} onClick={switchCampus} className="min-h-11 rounded-lg px-3 font-semibold underline">{tr("Chuyển đến cơ sở thanh toán", "Switch to the paying campus")}</button>}
        {wrongSchool && !canSwitch && <Link className="inline-flex min-h-11 items-center px-3 font-semibold underline" to="/select-school" state={{ schoolPaymentReturn: pathname + search }}>{tr("Chọn cơ sở", "Select campus")}</Link>}
        {hasOrder && !wrongSchool && state !== "checking" && state !== "failed" && <button type="button" className="min-h-11 rounded-lg px-3 font-semibold underline" onClick={() => setCheck((value) => value + 1)}>{tr("Kiểm tra lại", "Check again")}</button>}
        {(!hasOrder || wrongSchool || state === "failed" || state === "cancelPending") && <button type="button" className="min-h-11 rounded-lg px-3 font-semibold underline" onClick={dismiss}>{tr("Đóng", "Dismiss")}</button>}
      </div>
    </section>
  );
}
