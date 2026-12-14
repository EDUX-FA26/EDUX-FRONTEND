import React, { useState } from "react";
import { CreditCard } from "lucide-react";
import EduxAlert from "../../components/common/EduxAlert";
import { useLanguage } from "../../contexts/LanguageContext";
import { createSchoolBillingCheckout } from "../../services/schoolApi";

const control = "min-h-11 rounded-xl border border-[var(--color-border)] px-3 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-orange-600";
const primary = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-orange-700 px-4 py-2 font-semibold text-white hover:bg-orange-800 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-orange-600";

export default function SchoolPlanCheckout({ plans, campus, subscription, preferredPlanId, canCheckout, onOffersChanged, disabled = false }) {
  const { lang, t } = useLanguage();
  const tr = (vi, en) => lang === "en" ? en : vi;
  const text = (vi) => lang === "en" ? (t.schoolAdmin.profileText[vi] || vi) : vi;
  const locale = lang === "en" ? "en-US" : "vi-VN";
  const number = new Intl.NumberFormat(locale);
  const money = new Intl.NumberFormat(locale, { style: "currency", currency: "VND", maximumFractionDigits: 0 });
  const [selection, setSelection] = useState("");
  const [cycle, setCycle] = useState(subscription?.billing_cycle || "monthly");
  const [acceptedOffer, setAcceptedOffer] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const requiredStudents = Math.max(Number(subscription?.active_students || 0), Number(campus?.projected_student_count || 0));
  const currentPlanId = subscription?.plan_id;
  const fits = (plan) => plan.student_limit === null || Number(plan.student_limit) >= requiredStudents;
  const isDowngrade = (plan) => subscription?.subscription_status === "active" && !subscription.is_expired &&
    currentPlanId && currentPlanId !== plan.id && (plan.student_limit ?? Infinity) <= (subscription.student_limit ?? Infinity);
  const priceOf = (plan) => Math.round(Number(cycle === "yearly" ? plan.price_yearly : plan.price_monthly));
  const unavailableReason = (plan) => {
    if (!fits(plan)) return tr("Hạn mức thấp hơn nhu cầu của cơ sở.", "Below the campus's required capacity.");
    if (isDowngrade(plan)) return tr("Nâng cấp cần hạn mức cao hơn gói hiện tại.", "An upgrade requires a higher student limit.");
    if (!plan.terms_id) return tr("Chờ Superadmin công bố điều khoản.", "Awaiting publication of terms by the Superadmin.");
    if (!(priceOf(plan) > 0)) return tr("Chu kỳ này chưa có giá thanh toán.", "This billing cycle is not priced yet.");
    return "";
  };
  const eligible = plans.filter((plan) => !unavailableReason(plan));
  const preferredId = preferredPlanId || (!currentPlanId ? campus?.proposed_plan_id : "");
  const chosen = eligible.find((plan) => plan.id === selection)
    || eligible.find((plan) => plan.id === preferredId)
    || eligible.find((plan) => plan.id !== currentPlanId)
    || eligible[0];
  const price = chosen ? priceOf(chosen) : 0;
  const offer = chosen?.terms_id && price > 0
    ? JSON.stringify([chosen.id, chosen.terms_id, cycle, price, chosen.student_limit])
    : "";
  const ready = canCheckout && offer && acceptedOffer === offer && !disabled && !submitting;

  async function reloadOffers() {
    setRefreshing(true);
    setError("");
    try {
      await onOffersChanged();
    } catch {
      setError(tr("Chưa tải lại được danh sách gói. Hãy thử lại.", "Could not refresh the plans. Try again."));
    } finally {
      setRefreshing(false);
    }
  }

  async function checkout(event) {
    event.preventDefault();
    if (!ready) return;
    setSubmitting(true);
    setError("");
    try {
      const response = await createSchoolBillingCheckout({
        plan_id: chosen.id,
        billing_cycle: cycle,
        terms_id: chosen.terms_id,
        accepted: true,
        reviewed_price: price,
        reviewed_student_limit: chosen.student_limit,
      });
      if (response?.data?.checkoutUrl) {
        window.location.assign(response.data.checkoutUrl);
        return;
      }
      setError(text("Không nhận được liên kết thanh toán từ PayOS."));
    } catch (err) {
      setError(err.response?.data?.message || text("Không thể khởi tạo thanh toán PayOS."));
      if (err.response?.status === 409) {
        setAcceptedOffer("");
        await Promise.resolve(onOffersChanged?.()).catch(() => {});
      }
    }
    setSubmitting(false);
  }

  return (
    <form onSubmit={checkout} className="grid min-w-0 gap-4">
      <p className="text-sm text-[var(--color-ink-muted)]">
        {tr("Hạn mức sinh viên cần đáp ứng", "Required student capacity")} · <strong>{number.format(requiredStudents)}</strong>
      </p>
      <div className="flex flex-wrap gap-2" role="group" aria-label={tr("Chu kỳ thanh toán", "Billing cycle")}>
        {[["monthly", text("Thanh toán theo tháng")], ["yearly", text("Thanh toán theo năm")]].map(([key, label]) => (
          <button key={key} type="button" aria-pressed={cycle === key} disabled={submitting}
            onClick={() => { setCycle(key); setAcceptedOffer(""); }}
            className={`${control} aria-pressed:border-orange-600 aria-pressed:bg-[var(--color-primary-bg)]`}>{label}</button>
        ))}
      </div>
      {plans.length === 0 ? <p role="status">{text("Hiện chưa có gói dịch vụ nào đang mở bán.")}</p> : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3" role="group" aria-label={tr("Gói dịch vụ", "Service plans")}>
          {plans.map((plan) => {
            const reason = unavailableReason(plan);
            return <button key={plan.id} type="button" aria-pressed={chosen?.id === plan.id}
              disabled={Boolean(reason) || submitting || refreshing}
              onClick={() => { setSelection(plan.id); setAcceptedOffer(""); }}
              className="flex min-w-0 flex-col items-start gap-2 rounded-2xl border border-[var(--color-border)] p-4 text-left [overflow-wrap:anywhere] hover:border-orange-400 aria-pressed:border-orange-600 aria-pressed:bg-[var(--color-primary-bg)] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-orange-600">
              <span className="font-bold">{plan.name}{plan.id === currentPlanId && <span className="ml-2 text-xs font-medium">· {text("Hiện tại")}</span>}</span>
              {plan.description && <span className="text-sm text-[var(--color-ink-muted)]">{plan.description}</span>}
              <span className="text-sm font-semibold">{plan.student_limit === null
                ? tr("Không giới hạn sinh viên", "Unlimited students")
                : tr("Tối đa", "Up to") + " " + number.format(plan.student_limit) + " " + tr("sinh viên", "students")}</span>
              {Array.isArray(plan.features) && plan.features.length > 0 && <ul className="list-disc space-y-1 pl-4 text-xs text-[var(--color-ink-muted)]">
                {plan.features.slice(0, 4).map((feature) => <li key={String(feature)}>{String(feature)}</li>)}
              </ul>}
              {reason && <span className="text-sm font-semibold">{reason}</span>}
              <span className="mt-auto font-bold">{priceOf(plan) > 0 ? <>{money.format(priceOf(plan))} <span className="text-xs font-normal">/ {cycle === "yearly" ? text("năm") : text("tháng")}</span></> : tr("Chu kỳ chưa mở bán", "Billing cycle unavailable")}</span>
            </button>;
          })}
        </div>
      )}
      {!eligible.length && plans.length > 0 && <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--color-border)] p-4 text-sm">
        <p role="status">{tr("Hiện chưa có gói phù hợp có thể thanh toán theo chu kỳ này.", "No eligible plan is available for this billing cycle.")}</p>
        {onOffersChanged && <button type="button" disabled={refreshing} onClick={reloadOffers} className={control}>
          {refreshing ? tr("Đang tải lại…", "Refreshing…") : tr("Tải lại gói", "Refresh plans")}
        </button>}
      </div>}
      {chosen && <section className="min-w-0 space-y-3 rounded-xl border border-[var(--color-border)] p-4">
          <h3 className="font-bold">{tr("Điều khoản dịch vụ", "Service terms")} · v{chosen.terms_version}</h3>
          <div tabIndex={0} className="max-h-56 overflow-auto whitespace-pre-wrap text-sm [overflow-wrap:anywhere]">{chosen.terms_content}</div>
          <label className="flex min-h-11 items-start gap-2 text-sm">
            <input type="checkbox" className="mt-1 size-5 shrink-0 accent-orange-700" disabled={submitting}
              checked={acceptedOffer === offer} onChange={(event) => setAcceptedOffer(event.target.checked ? offer : "")} />
            {tr("Tôi chấp thuận điều khoản, giá và hạn mức sinh viên đã hiển thị.", "I accept the displayed terms, price and student limit.")}
          </label>
      </section>}
      {error && <EduxAlert type="error" message={error} />}
      <button type="submit" disabled={!ready} className={`${primary} justify-self-start`}>
        <CreditCard className="size-4 shrink-0" aria-hidden="true" />
        {submitting ? text("Đang chuyển sang PayOS...") : !currentPlanId ? tr("Thanh toán qua PayOS", "Pay with PayOS")
          : chosen?.id === currentPlanId ? text("Gia hạn qua PayOS") : text("Thanh toán nâng cấp qua PayOS")}
      </button>
    </form>
  );
}
