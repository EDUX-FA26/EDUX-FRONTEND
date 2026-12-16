import React, { useEffect, useState, useCallback } from "react";
import { createPortal } from "react-dom";
import { Link, useSearchParams } from "react-router-dom";
import { useSchool } from "../../contexts/SchoolContext";
import { useLanguage } from "../../contexts/LanguageContext";
import {
  getSchoolSettings,
  updateSchoolSettings,
  getSchoolBillingPlans,
} from "../../services/schoolApi";
import EduxAlert from "../../components/common/EduxAlert";
import CampusSupportPanel from "../../components/platform/CampusSupportPanel";
import SchoolPlanCheckout from "./SchoolPlanCheckout";
import SchoolBillingReturn from "./SchoolBillingReturn";
import {
  Building2,
  Globe,
  Mail,
  Phone,
  MapPin,
  FileText,
  Save,
  Sparkles,
  ExternalLink,
  RotateCcw,
  Users,
  ArrowUpRight,
  RefreshCw,
  AlertTriangle,
} from "lucide-react";

function formatCurrency(value) {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(Number(value || 0));
}

export default function SchoolProfilePage() {
  const { lang, t } = useLanguage();
  const tr = (text) => lang === "en" ? (t.schoolAdmin.profileText[text] || text) : text;
  const { currentSchool, refreshSchoolContext } = useSchool();
  const [, setSearchParams] = useSearchParams();

  const [form, setForm] = useState({
    name: "",
    display_name: "",
    code: "",
    logo_url: "",
    address: "",
    contact_email: "",
    contact_phone: "",
    website: "",
    description: "",
  });

  const [initialData, setInitialData] = useState(null);
  const [subscriptionInfo, setSubscriptionInfo] = useState(null);
  const [billingPlans, setBillingPlans] = useState([]);
  const [campus, setCampus] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [preferredPlanId, setPreferredPlanId] = useState("");
  const [paymentPending, setPaymentPending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setErrorMessage("");
      const [res, billingRes] = await Promise.all([
        getSchoolSettings(),
        getSchoolBillingPlans().catch(() => null),
      ]);
      if (res?.data) {
        const d = res.data;
        const formData = {
          name: d.name || currentSchool?.name || "",
          display_name: d.display_name || d.name || "",
          code: d.code || currentSchool?.code || "",
          logo_url: d.logo_url || "",
          address: d.address || "",
          contact_email: d.contact_email || "",
          contact_phone: d.contact_phone || "",
          website: d.website || "",
          description: d.description || "",
        };
        setForm(formData);
        setInitialData(formData);
        setSubscriptionInfo({
          status: d.status || "active",
          created_at: d.created_at,
          plan_id: d.plan_id || null,
          plan_name: d.plan_name || "",
          billing_cycle: d.billing_cycle || "monthly",
          subscription_status: d.subscription_status || "active",
          subscription_start: d.subscription_start,
          subscription_end: d.subscription_end,
          student_limit: d.student_limit,
          active_students: Number(d.active_students || 0),
          active_lecturers: Number(d.active_lecturers || 0),
          remaining_student_slots: d.remaining_student_slots,
          student_usage_percent: Number(d.student_usage_percent || 0),
          is_limit_reached: Boolean(d.is_limit_reached),
          is_expired: Boolean(d.is_expired),
          terms_version: d.terms_version,
          terms_content: d.terms_content,
        });
      }
      if (billingRes?.data?.plans) {
        setBillingPlans(billingRes.data.plans);
        setCampus(billingRes.data.campus);
        setTransactions(billingRes.data.transactions || []);
      }
    } catch (err) {
      setErrorMessage(
        err.response?.data?.message ||
        err.message ||
        tr("Không thể tải thông tin hồ sơ trường học.")
      );
    } finally {
      setLoading(false);
    }
  }, [currentSchool?.name, currentSchool?.code]);

  useEffect(() => {
    loadData();
  }, [currentSchool?.id, currentSchool?.schoolId, loadData]);

  const isInitialPurchase = !subscriptionInfo?.plan_id;
  const openUpgradeModal = (defaultPlanId = "") => {
    setPreferredPlanId(defaultPlanId);
    setShowUpgradeModal(true);
  };

  const refreshOffers = async () => {
    const result = await getSchoolBillingPlans();
    setBillingPlans(result.data.plans);
    setTransactions(result.data.transactions || []);
    setCampus(result.data.campus);
  };

  const handleChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setSuccessMessage("");
    setErrorMessage("");
  };

  const handleReset = () => {
    if (initialData) {
      setForm(initialData);
      setSuccessMessage("");
      setErrorMessage("");
    }
  };

  const handleSubmit = async (e, choosePlan = false) => {
    if (e) e.preventDefault();
    setSaving(true);
    setSuccessMessage("");
    setErrorMessage("");

    if (!form.name.trim()) {
      setErrorMessage(tr("Tên trường học là trường bắt buộc và không được để trống."));
      setSaving(false);
      return;
    }

    try {
      const res = await updateSchoolSettings({
        name: form.name.trim(),
        display_name: form.display_name.trim() || form.name.trim(),
        logo_url: form.logo_url.trim(),
        address: form.address.trim(),
        contact_email: form.contact_email.trim(),
        contact_phone: form.contact_phone.trim(),
        website: form.website.trim(),
        description: form.description.trim(),
      });

      if (res?.data) {
        const d = res.data;
        const updated = {
          name: d.name || form.name,
          display_name: d.display_name || form.display_name,
          code: d.code || form.code,
          logo_url: d.logo_url ?? form.logo_url,
          address: d.address ?? form.address,
          contact_email: d.contact_email ?? form.contact_email,
          contact_phone: d.contact_phone ?? form.contact_phone,
          website: d.website ?? form.website,
          description: d.description ?? form.description,
        };
        setForm(updated);
        setInitialData(updated);
      }

      setSuccessMessage(tr("Cập nhật thông tin hồ sơ trường học thành công!"));
      await refreshSchoolContext().catch(() => {});
      if (choosePlan) openUpgradeModal();
    } catch (err) {
      setErrorMessage(
        err.response?.data?.message ||
        err.message ||
        tr("Không thể lưu thay đổi. Vui lòng kiểm tra lại thông tin.")
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <main className="p-4 sm:p-5 lg:p-6 xl:p-8 max-w-[1600px] mx-auto min-w-0 w-full space-y-5 animate-pulse">
        <div className="h-9 bg-slate-200 rounded-xl w-1/3"></div>
        <div className="h-4 bg-slate-200 rounded w-1/2"></div>
        <div className="h-24 bg-slate-200 rounded-2xl mt-5"></div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mt-5">
          <div className="h-72 bg-slate-200 rounded-2xl"></div>
          <div className="h-72 bg-slate-200 rounded-2xl"></div>
        </div>
      </main>
    );
  }

  return (
    <main className="p-4 sm:p-5 lg:p-6 xl:p-8 max-w-[1600px] mx-auto min-w-0 w-full text-slate-800 animate-fade-in">
      {/* Sticky Action Bar / Page Header */}
      <div className="sticky top-0 z-20 bg-[#FDF8F5]/95 backdrop-blur py-3 mb-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-slate-900">
            {tr("Hồ sơ & Thông tin Trường học")}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {tr("Quản lý tên trường, nhận diện thương hiệu, thông tin liên lạc và gói dịch vụ EDUX.")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {(!currentSchool?.requiresActivation || currentSchool.setupCompleted) && <button type="button" disabled={saving}
            onClick={() => handleSubmit(null, true)} className="min-h-11 rounded-xl border border-[var(--color-border)] px-3 text-sm font-semibold text-[var(--color-ink)]">
            {lang === "en" ? "Save and choose a plan" : "Lưu và chọn gói"}
          </button>}
          <button
            type="button"
            onClick={handleReset}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50 transition shadow-sm disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {tr("Khôi phục")}
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-sm font-bold shadow-sm transition disabled:opacity-50"
          >
            {saving ? (
              <>
                <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                {tr("Đang lưu...")}
              </>
            ) : (
              <>
                <Save className="w-3.5 h-3.5" />
                {tr("Lưu thay đổi")}
              </>
            )}
          </button>
        </div>
      </div>

      <SchoolBillingReturn onPendingChange={setPaymentPending} />

      {/* Alert Notices */}
      {successMessage && (
        <div className="mb-4">
          <EduxAlert
            type="success"
            title={tr("Thành công!")}
            message={successMessage}
            onClose={() => setSuccessMessage("")}
          />
        </div>
      )}

      {errorMessage && (
        <div className="mb-4">
          <EduxAlert
            type="error"
            title={tr("Đã xảy ra lỗi!")}
            message={errorMessage}
            onClose={() => setErrorMessage("")}
          />
        </div>
      )}

      {/* School Brand Banner */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm mb-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          {/* Logo box */}
          <div className="w-14 h-14 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-center overflow-hidden shrink-0">
            {form.logo_url ? (
              <img
                src={form.logo_url}
                alt={form.name}
                className="w-full h-full object-contain p-1.5"
                onError={(e) => {
                  e.currentTarget.style.display = "none";
                  e.currentTarget.nextElementSibling.style.display = "flex";
                }}
              />
            ) : null}
            <div
              style={{ display: form.logo_url ? "none" : "flex" }}
              className="w-full h-full items-center justify-center text-orange-500"
            >
              <Building2 className="w-7 h-7" />
            </div>
          </div>

          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-xl font-bold text-slate-900">
                {form.name || tr("Chưa đặt tên trường")}
              </h2>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-600"></span>
                {currentSchool?.academicAccess === false
                  ? (lang === "en" ? "Limited access" : "Truy cập giới hạn")
                  : tr("Đang hoạt động")}
              </span>
            </div>
            <p className="text-xs text-slate-500 font-medium mt-1">
              {form.display_name && form.display_name !== form.name ? (
                <span>{tr("Tên viết tắt:")} <strong className="text-slate-700">{form.display_name}</strong> · </span>
              ) : null}
              {tr("Mã định danh hệ thống:")} <span className="font-mono font-bold text-orange-600">{form.code || "—"}</span>
            </p>
            {form.website && (
              <a
                href={form.website}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs text-orange-600 hover:text-orange-700 font-semibold mt-1 hover:underline"
              >
                <Globe className="w-3 h-3" />
                {form.website}
                <ExternalLink className="w-2.5 h-2.5" />
              </a>
            )}
          </div>
        </div>

        {/* Quick Subscription Badge */}
        {subscriptionInfo && (
          <div className="px-4 py-2.5 rounded-xl bg-orange-50/70 border border-orange-200/80 text-right shrink-0">
            <div className="flex items-center justify-end gap-1.5 text-xs font-bold text-slate-800">
              <Sparkles className="w-3.5 h-3.5 text-orange-500" />
              <span>{subscriptionInfo.plan_name || tr("Chưa đăng ký gói")}</span>
              <span
                className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                  subscriptionInfo.is_expired
                    ? "bg-rose-100 text-rose-700"
                    : "bg-emerald-100 text-emerald-700"
                }`}
              >
                {subscriptionInfo.is_expired ? tr("Hết hạn") : tr("Đang hoạt động")}
              </span>
            </div>
            <p className="text-xs text-slate-600 mt-1">
              {tr("Chu kỳ:")} <span className="font-semibold text-slate-800">{subscriptionInfo.billing_cycle === "yearly" ? tr("Theo năm") : tr("Theo tháng")}</span>
              {subscriptionInfo.subscription_end && (
                <>
                  {" · "}{tr("Hết hạn:")}{" "}
                  <span className="font-semibold text-slate-800">
                    {new Date(subscriptionInfo.subscription_end).toLocaleDateString(lang === 'en' ? 'en-US' : 'vi-VN')}
                  </span>
                </>
              )}
            </p>
          </div>
        )}
      </section>

      {(campus?.manager_email || campus?.proposed_plan_id || currentSchool?.academicAccess === false) && (
        <section className="mb-5 grid gap-2 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
          <h3 className="font-bold">{lang === "en" ? "Campus deployment" : "Triển khai cơ sở"}</h3>
          {campus?.manager_email && <p className="break-all">Manager · {campus.manager_name || campus.manager_email} · <a className="underline" href={`mailto:${campus.manager_email}`}>{campus.manager_email}</a></p>}
          {campus?.proposed_plan_id && <p>{lang === "en" ? "Proposed plan" : "Gói đề xuất"} · {billingPlans.find((plan) => plan.id === campus.proposed_plan_id)?.name || campus.proposed_plan_id}</p>}
            {campus?.projected_student_count && <p>{lang === "en" ? "Projected students" : "Số sinh viên dự kiến"} · {Number(campus.projected_student_count).toLocaleString(lang === "en" ? "en-US" : "vi-VN")}</p>}
          {currentSchool?.academicAccess === false && !currentSchool?.setupCompleted && <Link className="font-semibold underline" to="/admin/school-setup">{lang === "en" ? "Complete campus setup" : "Hoàn thiện hồ sơ cơ sở"}</Link>}
        </section>
      )}
      {currentSchool?.approvedCampus && <CampusSupportPanel key={currentSchool.schoolId} />}
      {subscriptionInfo?.terms_content && (
        <details className="mb-5 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
          <summary className="cursor-pointer font-semibold">{lang === "en" ? "Accepted service terms" : "Điều khoản dịch vụ đã chấp thuận"} · v{subscriptionInfo.terms_version}</summary>
          <p className="mt-3 whitespace-pre-wrap break-words">{subscriptionInfo.terms_content}</p>
        </details>
      )}
      {transactions.length > 0 && (
        <section className="mb-5 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
          <h3 className="font-bold">{lang === "en" ? "Recent payments" : "Giao dịch gần đây"}</h3>
          <ul className="mt-2 divide-y divide-[var(--color-border)]">
            {transactions.map((transaction) => (
              <li key={transaction.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                <span className="break-all">{transaction.order_reference} · {transaction.plan_name} · {formatCurrency(transaction.amount)}</span>
                <span>{({ pending: lang === "en" ? "Pending" : "Đang chờ", success: lang === "en" ? "Paid" : "Đã thanh toán", failed: lang === "en" ? "Failed" : "Thất bại", refunded: lang === "en" ? "Refunded" : "Đã hoàn tiền" })[transaction.status] || transaction.status}</span>
                {transaction.status === "pending" && /^\d+$/.test(transaction.order_reference) && (
                  <button type="button" className="min-h-11 font-semibold underline" onClick={() => setSearchParams({ payment: "return", orderCode: transaction.order_reference }, { replace: true })}>
                    {lang === "en" ? "Check status" : "Kiểm tra giao dịch"}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Dedicated Subscription & Student Quota Monitoring Panel */}
      {subscriptionInfo && (
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm mb-5">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-4 border-b border-slate-100">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <Users className="w-4 h-4 text-orange-600" />
                <h3 className="text-base font-bold text-slate-900 m-0">
                  {subscriptionInfo.plan_name || tr("Chưa đăng ký gói")}
                </h3>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-orange-50 text-orange-700 border border-orange-200">
                  {tr("Gói dịch vụ hiện tại")}
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                    subscriptionInfo.is_expired
                      ? "bg-rose-100 text-rose-700"
                      : "bg-emerald-100 text-emerald-700"
                  }`}
                >
                  {subscriptionInfo.is_expired ? tr("Đã hết hạn") : tr("Đang hoạt động")}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-1 m-0">
                {tr("Hạn mức quản lý sinh viên thực tế của trường theo gói thuê bao hiện tại.")}
              </p>
            </div>

            <div className="flex items-center gap-2.5 flex-wrap shrink-0">
              {subscriptionInfo.plan_id && (
                <button
                  type="button"
                  onClick={() => openUpgradeModal(subscriptionInfo.plan_id)}
                  className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs sm:text-sm font-semibold text-slate-700 transition cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-orange-600" />
                  {tr("Gia hạn gói hiện tại")}
                </button>
              )}
              <button
                type="button"
                onClick={() => openUpgradeModal()}
                className="inline-flex items-center gap-1.5 px-4 h-9 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs sm:text-sm font-bold shadow-xs transition cursor-pointer"
              >
                <ArrowUpRight className="w-4 h-4" />
                {isInitialPurchase ? (lang === "en" ? "Choose a service plan" : "Chọn gói dịch vụ") : tr("Nâng cấp gói")}
              </button>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 lg:grid-cols-3 gap-4 items-center">
            {/* Progress Bar */}
            <div className="lg:col-span-2 space-y-2">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-semibold text-slate-600">
                  {tr("Hạn mức quản lý sinh viên")}
                </span>
                <div className="flex items-baseline gap-2">
                  <span
                    className={`text-xl font-extrabold ${
                      subscriptionInfo.is_limit_reached
                        ? "text-rose-600"
                        : subscriptionInfo.student_usage_percent >= 80
                        ? "text-amber-600"
                        : "text-slate-900"
                    }`}
                  >
                    {subscriptionInfo.active_students.toLocaleString("vi-VN")} /{" "}
                    {subscriptionInfo.student_limit !== null && subscriptionInfo.student_limit !== undefined
                      ? Number(subscriptionInfo.student_limit).toLocaleString("vi-VN")
                      : "∞"}
                  </span>
                  {subscriptionInfo.student_limit != null && (
                    <span className="text-xs font-bold text-slate-500">
                      ({subscriptionInfo.student_usage_percent}%)
                    </span>
                  )}
                </div>
              </div>

              <div className="w-full h-3 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    subscriptionInfo.is_limit_reached
                      ? "bg-rose-500"
                      : subscriptionInfo.student_usage_percent >= 80
                      ? "bg-amber-500"
                      : "bg-emerald-500"
                  }`}
                  style={{ width: `${subscriptionInfo.student_usage_percent}%` }}
                />
              </div>

              {subscriptionInfo.is_limit_reached && (
                <div className="mt-2 flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
                  <div className="flex items-center gap-2 font-semibold">
                    <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                    <span>{tr("Đã đạt giới hạn. Vui lòng nâng cấp gói để thêm sinh viên.")}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => openUpgradeModal()}
                    className="font-bold text-rose-700 underline hover:text-rose-900 shrink-0 cursor-pointer"
                  >
                    {tr("Nâng cấp ngay")}
                  </button>
                </div>
              )}
            </div>

            {/* Active Students vs Remaining Slots */}
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
                <p className="text-[11px] font-medium text-slate-500 m-0">{tr("Sinh viên đang quản lý")}</p>
                <p className="text-xl font-extrabold text-slate-900 mt-1 mb-0">
                  {subscriptionInfo.active_students.toLocaleString("vi-VN")}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
                <p className="text-[11px] font-medium text-slate-500 m-0">{tr("Số suất còn lại")}</p>
                <p
                  className={`text-xl font-extrabold mt-1 mb-0 ${
                    subscriptionInfo.remaining_student_slots === 0
                      ? "text-rose-600"
                      : "text-emerald-600"
                  }`}
                >
                  {subscriptionInfo.remaining_student_slots !== null &&
                  subscriptionInfo.remaining_student_slots !== undefined
                    ? Number(subscriptionInfo.remaining_student_slots).toLocaleString("vi-VN")
                    : "∞"}
                </p>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 2-Column Balanced Form Grid */}
      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-2 gap-4 lg:gap-5 items-start">
        {/* Left Column */}
        <div className="space-y-4 sm:space-y-5 min-w-0">
          {/* Card 1: School Identity */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-3.5">
            <div className="flex items-center gap-2 pb-2.5 border-b border-slate-100">
              <Building2 className="w-4 h-4 text-orange-600" />
              <h3 className="text-sm font-bold text-slate-900">{tr("Thông tin pháp lý & Định danh")}</h3>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  {tr("Tên trường học chính thức")} <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={form.name}
                  readOnly={currentSchool?.approvedCampus}
                  onChange={(e) => handleChange("name", e.target.value)}
                  placeholder={tr("Ví dụ: Trường Đại học Bách Khoa Đà Nẵng")}
                  className="w-full h-10 rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 text-sm font-medium text-slate-900 transition focus:border-orange-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  {tr("Tên này sẽ hiển thị trên tất cả chứng từ, bằng cấp, báo cáo và bảng điều khiển.")}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {tr("Tên viết tắt / Tên hiển thị")}
                  </label>
                  <input
                    type="text"
                    value={form.display_name}
                    onChange={(e) => handleChange("display_name", e.target.value)}
                    placeholder={tr("Ví dụ: DUT - ĐHBK")}
                    className="w-full h-10 rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 text-sm font-medium text-slate-900 transition focus:border-orange-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    {tr("Dùng cho thanh tiêu đề nhỏ và menu điều hướng.")}
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {tr("Mã trường hệ thống")}
                  </label>
                  <input
                    type="text"
                    disabled
                    readOnly
                    value={form.code}
                    className="w-full h-10 rounded-xl border border-slate-200 bg-slate-100 px-3.5 text-sm font-mono font-bold text-slate-500 cursor-not-allowed"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    {tr("Mã định danh duy nhất không thể thay đổi.")}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Card 2: Description */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-3.5">
            <div className="flex items-center gap-2 pb-2.5 border-b border-slate-100">
              <FileText className="w-4 h-4 text-orange-600" />
              <h3 className="text-sm font-bold text-slate-900">{tr("Giới thiệu & Sứ mệnh trường học")}</h3>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                {tr("Mô tả giới thiệu trường")}
              </label>
              <textarea
                rows={3}
                value={form.description}
                onChange={(e) => handleChange("description", e.target.value)}
                placeholder={tr("Tóm tắt về lịch sử thành lập, tầm nhìn giáo dục, các ngành đào tạo nổi bật...")}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 p-3 text-sm font-medium text-slate-900 transition focus:border-orange-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20"
              />
            </div>
          </div>
        </div>

        {/* Right Column */}
        <div className="space-y-4 sm:space-y-5 min-w-0">
          {/* Card 3: Contact & Address */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-3.5">
            <div className="flex items-center gap-2 pb-2.5 border-b border-slate-100">
              <Mail className="w-4 h-4 text-orange-600" />
              <h3 className="text-sm font-bold text-slate-900">{tr("Liên hệ & Địa chỉ")}</h3>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  {tr("Email liên hệ chính thức")}
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="email"
                    value={form.contact_email}
                    onChange={(e) => handleChange("contact_email", e.target.value)}
                    placeholder="contact@school.edu.vn"
                    className="w-full h-10 rounded-xl border border-slate-200 bg-slate-50/50 pl-9 pr-3.5 text-sm font-medium text-slate-900 transition focus:border-orange-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  {tr("Số điện thoại đường dây nóng")}
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="tel"
                    value={form.contact_phone}
                    onChange={(e) => handleChange("contact_phone", e.target.value)}
                    placeholder="0236 3836 169"
                    className="w-full h-10 rounded-xl border border-slate-200 bg-slate-50/50 pl-9 pr-3.5 text-sm font-medium text-slate-900 transition focus:border-orange-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  {tr("Địa chỉ trụ sở trường")}
                </label>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <textarea
                    rows={3}
                    value={form.address}
                    onChange={(e) => handleChange("address", e.target.value)}
                    placeholder={tr("71 Ngũ Hành Sơn, Mỹ An, Ngũ Hành Sơn, Đà Nẵng")}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-9 pr-3.5 py-2.5 text-sm font-medium text-slate-900 transition focus:border-orange-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Card 4: Online Identity & Logo */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-3.5">
            <div className="flex items-center gap-2 pb-2.5 border-b border-slate-100">
              <Globe className="w-4 h-4 text-orange-600" />
              <h3 className="text-sm font-bold text-slate-900">{tr("Nhận diện trực tuyến & Logo")}</h3>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  {tr("Đường dẫn ảnh Logo (Logo URL)")}
                </label>
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-xl border border-slate-200 bg-slate-50 shrink-0 flex items-center justify-center overflow-hidden">
                    {form.logo_url ? (
                      <img
                        src={form.logo_url}
                        alt="Logo preview"
                        className="w-full h-full object-contain p-1"
                        onError={(e) => {
                          e.currentTarget.style.display = "none";
                          e.currentTarget.nextElementSibling.style.display = "flex";
                        }}
                      />
                    ) : null}
                    <div
                      style={{ display: form.logo_url ? "none" : "flex" }}
                      className="w-full h-full items-center justify-center text-slate-400"
                    >
                      <Building2 className="w-5 h-5" />
                    </div>
                  </div>
                  <input
                    type="url"
                    value={form.logo_url}
                    onChange={(e) => handleChange("logo_url", e.target.value)}
                    placeholder="https://example.com/logo.png"
                    className="flex-1 h-10 rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 text-sm font-medium text-slate-900 transition focus:border-orange-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                  />
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  {tr("Đề xuất định dạng PNG trong suốt (khuyên dùng tỉ lệ 1:1, tối thiểu 200x200px).")}
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  {tr("Website chính thức")}
                </label>
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <Globe className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="url"
                      value={form.website}
                      onChange={(e) => handleChange("website", e.target.value)}
                      placeholder="https://due.udn.vn"
                      className="w-full h-10 rounded-xl border border-slate-200 bg-slate-50/50 pl-9 pr-3.5 text-sm font-medium text-slate-900 transition focus:border-orange-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                    />
                  </div>
                  {form.website && (
                    <a
                      href={form.website}
                      target="_blank"
                      rel="noreferrer"
                      className="h-10 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 transition flex items-center justify-center text-sm font-medium shrink-0"
                      title={tr("Mở liên kết")}
                    >
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </form>

      {showUpgradeModal && createPortal(
        <dialog ref={(element) => { if (element && !element.open) element.showModal(); }}
          onClose={() => setShowUpgradeModal(false)} aria-labelledby="school-plan-title"
          className="m-auto max-h-[90dvh] w-[calc(100%_-_1.5rem)] max-w-4xl overflow-y-auto rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 text-[var(--color-ink)] shadow-2xl backdrop:bg-black/50 sm:p-6">
            <header className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border)] pb-3">
              <h2 className="text-lg font-bold" id="school-plan-title">
                {isInitialPurchase ? (lang === "en" ? "Choose a service plan" : "Chọn gói dịch vụ") : tr("Nâng cấp & Gia hạn Gói dịch vụ EDUX")}
              </h2>
              <button type="button" autoFocus onClick={() => setShowUpgradeModal(false)} className="min-h-11 rounded-lg px-3 text-sm font-semibold underline">
                {lang === "en" ? "Close" : "Đóng"}
              </button>
            </header>
            <SchoolPlanCheckout plans={billingPlans} campus={campus} subscription={subscriptionInfo} preferredPlanId={preferredPlanId}
              canCheckout={!currentSchool?.requiresActivation || currentSchool.setupCompleted} disabled={paymentPending} onOffersChanged={refreshOffers} />
        </dialog>,
        document.body
      )}
    </main>
  );
}
