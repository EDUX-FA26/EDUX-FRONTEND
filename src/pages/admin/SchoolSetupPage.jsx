import React, { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useSchool } from "../../contexts/SchoolContext";
import { completeSchoolSetup, getSchoolBillingPlans, getSchoolSettings } from "../../services/schoolApi";
import SchoolPlanCheckout from "./SchoolPlanCheckout";
import SchoolBillingReturn from "./SchoolBillingReturn";
import EduxAlert from "../../components/common/EduxAlert";
import SettingsToggle from "../../components/common/SettingsToggle";
import { useLanguage } from "../../contexts/LanguageContext";
import { useAuth } from "../../contexts/AuthContext";

export default function SchoolSetupPage() {
  const navigate = useNavigate();
  const { currentSchool, refreshSchools, refreshSchoolContext } = useSchool();
  const [params, setParams] = useSearchParams();
  const { lang } = useLanguage();
  const { logout } = useAuth();
  const tr = (vi, en) => lang === "en" ? en : vi;
  const activationRequired = currentSchool?.requiresActivation;

  const [form, setForm] = useState({
    name: currentSchool?.schoolName || "",
    display_name: "",
    address: "",
    contact_email: "",
    contact_phone: "",
    website: "",
    logo_url: "",
    description: "",
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [profileSaved, setProfileSaved] = useState(false);
  const [offers, setOffers] = useState(null);
  const [offersLoading, setOffersLoading] = useState(false);
  const [offersError, setOffersError] = useState(false);
  const [paymentPending, setPaymentPending] = useState(false);
  const showPlan = (profileSaved || currentSchool?.setupCompleted) &&
    (params.get("step") === "plan" || (activationRequired && currentSchool?.academicAccess === false && params.get("step") !== "profile"));

  const loadOffers = useCallback(async () => {
    setOffersLoading(true);
    setOffersError(false);
    try {
      const response = await getSchoolBillingPlans();
      setOffers(response.data);
    } catch {
      setOffersError(true);
    } finally {
      setOffersLoading(false);
    }
  }, []);

  useEffect(() => {
    if (showPlan) loadOffers();
  }, [showPlan, currentSchool?.schoolId, loadOffers]);

  useEffect(() => {
    let active = true;
    getSchoolSettings()
      .then((res) => {
        if (!active || !res.data) return;
        setForm((prev) => ({
          ...prev,
          name: res.data.name || prev.name,
          display_name: res.data.display_name || prev.display_name || res.data.name || "",
          address: res.data.address || "",
          contact_email: res.data.contact_email || "",
          contact_phone: res.data.contact_phone || "",
          website: res.data.website || "",
          logo_url: res.data.logo_url || "",
          description: res.data.description || "",
        }));
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  const handleSave = async (e) => {
    if (e) e.preventDefault();
    setError("");
    setLoading(true);

    try {
      await completeSchoolSetup({
        ...form,
        name: form.name.trim() || currentSchool?.schoolName || tr("Trường học", "School"),
      });
      if (activationRequired) {
        setProfileSaved(true);
        setParams({ step: "plan" }, { replace: true });
        await refreshSchoolContext().catch(() => {});
      } else {
        await refreshSchoolContext().catch(() => {});
        navigate("/admin/dashboard", { replace: true });
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.message ||
        tr("Không thể lưu thông tin trường học. Vui lòng thử lại.", "Could not save campus details. Please try again.")
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSkip = async () => {
    // Skip optional profile completion and proceed straight to Admin Dashboard
    sessionStorage.setItem("edux:setup_skipped", "true");
    try {
      await completeSchoolSetup({
        name: form.name.trim() || currentSchool?.schoolName || tr("Trường học", "School"),
      });
      if (typeof refreshSchools === "function") {
        refreshSchools();
      }
    } catch (_) {
      // Ignore background completion error on skip
    }
    navigate("/admin/dashboard", { replace: true });
  };

  if (showPlan) {
    const pendingOrder = offers?.transactions?.find((transaction) => transaction.status === "pending");
    return (
      <main className="min-h-screen bg-[var(--color-paper)] px-3 py-6 text-[var(--color-ink)] sm:px-6 sm:py-10">
        <div className="mx-auto grid w-full max-w-5xl min-w-0 gap-5 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 sm:p-7">
          <header className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--color-border)] pb-4">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[var(--color-ink-muted)] [overflow-wrap:anywhere]">{currentSchool?.schoolName}</p>
              <h1 className="mt-1 text-2xl font-bold">{tr("Chọn gói quản lý sinh viên", "Choose a student management plan")}</h1>
              <p className="mt-2 text-sm text-[var(--color-ink-muted)]">{tr("Hồ sơ đã lưu. Chọn gói phù hợp và thanh toán để vào bảng điều khiển.", "Your profile is saved. Choose a plan and pay to open the dashboard.")}</p>
            </div>
            <SettingsToggle localized />
          </header>

          <SchoolBillingReturn onPendingChange={setPaymentPending} />
          {pendingOrder && !params.has("payment") && <button type="button" className="min-h-11 justify-self-start font-semibold underline"
            onClick={() => setParams({ step: "plan", payment: "return", orderCode: pendingOrder.order_reference, schoolId: currentSchool.schoolId }, { replace: true })}>
            {tr("Kiểm tra đơn đang chờ", "Check pending order")} · {pendingOrder.order_reference}
          </button>}
          {offersLoading && !offers && <p role="status">{tr("Đang tải các gói dịch vụ…", "Loading service plans…")}</p>}
          {offersError && <div>
            <EduxAlert type="error" message={tr("Chưa tải được danh sách gói dịch vụ.", "Could not load the service plans.")} />
            <button type="button" onClick={loadOffers} className="min-h-11 font-semibold underline">{tr("Tải lại gói", "Reload plans")}</button>
          </div>}
          {offers && <SchoolPlanCheckout plans={offers.plans} campus={offers.campus} subscription={offers.usage}
            canCheckout={Boolean(profileSaved || currentSchool?.setupCompleted)}
            disabled={paymentPending || offersLoading || offersError} onOffersChanged={loadOffers} />}
          <footer className="flex flex-wrap gap-4 border-t border-[var(--color-border)] pt-3 text-sm font-semibold">
            <Link className="inline-flex min-h-11 items-center underline" to="/admin/school-setup?step=profile">{tr("Sửa thông tin cơ sở", "Edit campus details")}</Link>
            {currentSchool?.academicAccess === true && <Link className="inline-flex min-h-11 items-center underline" to="/admin/dashboard">{tr("Về bảng điều khiển", "Back to dashboard")}</Link>}
            <button type="button" className="min-h-11 underline" onClick={logout}>{tr("Đăng xuất", "Sign out")}</button>
          </footer>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[var(--color-paper)] px-4 py-8 text-[var(--color-ink)] sm:py-12">
      <div className="mx-auto max-w-2xl rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-sm sm:p-8 md:p-10">
        <div className="mb-4 flex flex-wrap items-center justify-end gap-3">
          <SettingsToggle localized />
          <button className="min-h-11 text-sm font-semibold underline" type="button" onClick={logout}>{tr("Đăng xuất", "Sign out")}</button>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-100 text-orange-600">
            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
            </svg>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-orange-600">EDUX ONBOARDING</p>
            <h1 className="text-2xl font-bold">{tr("Hoàn thiện hồ sơ cơ sở", "Complete campus setup")}</h1>
          </div>
        </div>

        <p className="mt-4 text-sm leading-6 text-slate-600">
          {activationRequired
            ? tr("Xác nhận thông tin cơ sở để tiếp tục xem điều khoản và thanh toán gói dịch vụ.", "Confirm the campus details to review the terms and pay for your service plan.")
            : tr("Bạn có thể cập nhật thông tin cơ sở ngay bây giờ hoặc thực hiện sau trong Hồ sơ trường.", "Update the campus details now or later in the campus profile.")}
        </p>

        {error && (
          <div className="mt-5">
            <EduxAlert
              type="error"
              title={tr("Đã xảy ra lỗi!", "Something went wrong")}
              message={error}
              onClose={() => setError("")}
            />
          </div>
        )}

        <form onSubmit={handleSave} className="mt-6 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="campus-setup-name" className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                {tr("Tên cơ sở", "Campus name")} *
              </label>
              <input
                required
                id="campus-setup-name"
                type="text"
                value={form.name}
                readOnly={currentSchool?.approvedCampus}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none transition focus:border-orange-500 focus:ring-2 focus:ring-orange-100"
              />
            </div>

            <div>
              <label htmlFor="campus-setup-display" className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                {tr("Tên hiển thị", "Display name")}
              </label>
              <input
                type="text"
                id="campus-setup-display"
                value={form.display_name}
                onChange={(e) => setForm({ ...form, display_name: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none transition focus:border-orange-500 focus:ring-2 focus:ring-orange-100"
              />
            </div>

            <div>
              <label htmlFor="campus-setup-phone" className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                {tr("Điện thoại liên hệ", "Contact phone")}
              </label>
              <input
                type="tel"
                id="campus-setup-phone"
                value={form.contact_phone}
                onChange={(e) => setForm({ ...form, contact_phone: e.target.value })}
                placeholder="028 1234 5678"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none transition focus:border-orange-500 focus:ring-2 focus:ring-orange-100"
              />
            </div>

            <div>
              <label htmlFor="campus-setup-email" className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                {tr("Email liên hệ", "Contact email")}{activationRequired && " *"}
              </label>
              <input
                type="email"
                id="campus-setup-email"
                value={form.contact_email}
                required={activationRequired}
                onChange={(e) => setForm({ ...form, contact_email: e.target.value })}
                placeholder="contact@school.edu.vn"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none transition focus:border-orange-500 focus:ring-2 focus:ring-orange-100"
              />
            </div>

            <div>
              <label htmlFor="campus-setup-website" className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Website
              </label>
              <input
                type="url"
                id="campus-setup-website"
                value={form.website}
                onChange={(e) => setForm({ ...form, website: e.target.value })}
                placeholder="https://school.edu.vn"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none transition focus:border-orange-500 focus:ring-2 focus:ring-orange-100"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="campus-setup-address" className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                {tr("Địa chỉ cơ sở", "Campus address")}{activationRequired && " *"}
              </label>
              <input
                type="text"
                id="campus-setup-address"
                value={form.address}
                required={activationRequired}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none transition focus:border-orange-500 focus:ring-2 focus:ring-orange-100"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="campus-setup-logo" className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                {tr("Đường dẫn logo", "Logo URL")}
              </label>
              <div className="mt-1 flex items-center gap-3">
                <input
                  type="url"
                  id="campus-setup-logo"
                  value={form.logo_url}
                  onChange={(e) => setForm({ ...form, logo_url: e.target.value })}
                  placeholder="https://example.com/logo.png"
                  className="flex-1 rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none transition focus:border-orange-500 focus:ring-2 focus:ring-orange-100"
                />
                {form.logo_url && (
                  <div className="h-10 w-10 overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-1 flex items-center justify-center shrink-0">
                    <img
                      src={form.logo_url}
                      alt={tr("Xem trước logo", "Logo preview")}
                      className="max-h-full max-w-full object-contain"
                      onError={(e) => { e.currentTarget.style.display = 'none'; }}
                    />
                  </div>
                )}
              </div>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="campus-setup-description" className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                {tr("Mô tả cơ sở", "Campus description")}
              </label>
              <textarea
                rows={3}
                id="campus-setup-description"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none transition focus:border-orange-500 focus:ring-2 focus:ring-orange-100"
              />
            </div>
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
            {!activationRequired && <button
              type="button"
              onClick={handleSkip}
              className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
            >
              {tr("Cập nhật sau", "Update later")}
            </button>}

            <button
              disabled={loading}
              type="submit"
              className="rounded-xl bg-orange-500 px-6 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-orange-600 disabled:opacity-50"
            >
              {loading ? tr("Đang lưu…", "Saving…") : activationRequired ? tr("Lưu và chọn gói", "Save and choose a plan") : tr("Lưu và tiếp tục", "Save and continue")}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}
