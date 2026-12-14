import React, { useEffect, useState, useCallback } from "react";
import { createPortal } from "react-dom";
import { useLocation } from "react-router-dom";
import SuperadminLayout from "../../components/platform/SuperadminLayout";
import PlanTermsPanel from "./PlanTermsPanel";
import {
  getPlans,
  createPlan,
  updatePlan,
  deletePlan,
} from "../../services/platformApi";
import {
  Plus,
  Edit3,
  Trash2,
  Check,
  X,
  RefreshCw,
  Users,
  Building,
} from "lucide-react";
import EduxAlert from "../../components/common/EduxAlert";
import { useLanguage } from "../../contexts/LanguageContext";

function formatCurrency(value) {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(Number(value || 0));
}

const STANDARD_FEATURE_OPTIONS = [
  "Quản lý giảng viên",
  "Quản lý lớp học",
  "Quản lý môn học",
  "Quản lý đào tạo",
  "Bài tập và kiểm tra",
  "Báo cáo thống kê",
  "Công cụ hỗ trợ học tập",
];

const LEGACY_FEATURE_LABELS = {
  lms_core: "Quản lý đào tạo",
  ai_advisory: "Công cụ hỗ trợ học tập",
  plagiarism_check: "Bài tập và kiểm tra",
  custom_domain: "Tên miền riêng",
  dedicated_support: "Hỗ trợ chuyên biệt",
  ai_features: "Công cụ hỗ trợ học tập",
  priority_support: "Hỗ trợ ưu tiên",
};

function normalizePlanFeatures(rawFeatures) {
  if (Array.isArray(rawFeatures)) {
    return rawFeatures.map((item) => String(item).trim()).filter(Boolean);
  }
  if (rawFeatures && typeof rawFeatures === "object") {
    return Object.entries(rawFeatures)
      .filter(([, enabled]) => Boolean(enabled))
      .map(([key]) => LEGACY_FEATURE_LABELS[key] || key);
  }
  return [...STANDARD_FEATURE_OPTIONS];
}

const DEFAULT_PLAN_FORM = {
  id: "",
  name: "",
  description: "",
  price_monthly: 10000,
  price_yearly: 100000,
  student_limit: 500,
  features: [...STANDARD_FEATURE_OPTIONS],
  is_active: true,
};

export default function SubscriptionPlansPage() {
  const { search, key } = useLocation();
  const keyword = new URLSearchParams(search).get("search")?.trim().slice(0, 100) || "";
  return <PlanDirectory key={key} initialSearch={keyword} />;
}

function PlanDirectory({ initialSearch }) {
  const { lang, t } = useLanguage();
  const tr = t.superadmin.plans;
  const [search, setSearch] = useState(initialSearch);
  const searchLabel = lang === "en" ? "Search by plan name or ID" : "Tìm theo tên hoặc mã gói";
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState({ type: "", text: "" });

  // Modal States
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createForm, setCreateForm] = useState(DEFAULT_PLAN_FORM);
  const [createSubmitting, setCreateSubmitting] = useState(false);

  const [editingPlan, setEditingPlan] = useState(null);
  const [termsPlan, setTermsPlan] = useState(null);
  const [editForm, setEditForm] = useState(DEFAULT_PLAN_FORM);
  const [editSubmitting, setEditSubmitting] = useState(false);

  const loadPlans = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getPlans(true);
      setPlans(res.data || []);
    } catch (err) {
      setMessage({ type: "error", text: err.response?.data?.message || tr.loadError });
    } finally {
      setLoading(false);
    }
  }, [tr.loadError]);

  useEffect(() => {
    loadPlans();
  }, [loadPlans]);

  const toggleFeatureInForm = (formSetter, currentFeatures, featureLabel) => {
    const list = Array.isArray(currentFeatures) ? currentFeatures : [];
    const exists = list.includes(featureLabel);
    const next = exists
      ? list.filter((item) => item !== featureLabel)
      : [...list, featureLabel];
    formSetter((prev) => ({ ...prev, features: next }));
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setCreateSubmitting(true);
    setMessage({ type: "", text: "" });
    try {
      await createPlan({
        id: createForm.id.toLowerCase().trim().replace(/[^a-z0-9_-]/g, ""),
        name: createForm.name.trim(),
        description: createForm.description.trim(),
        price_monthly: Number(createForm.price_monthly),
        price_yearly: Number(createForm.price_yearly),
        student_limit: Number(createForm.student_limit),
        features: createForm.features,
        is_active: createForm.is_active,
      });
      setShowCreateModal(false);
      setCreateForm(DEFAULT_PLAN_FORM);
      setMessage({ type: "success", text: tr.created });
      loadPlans();
    } catch (err) {
      setMessage({ type: "error", text: err.response?.data?.message || tr.createError });
    } finally {
      setCreateSubmitting(false);
    }
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    if (!editingPlan) return;
    setEditSubmitting(true);
    setMessage({ type: "", text: "" });
    try {
      await updatePlan(editingPlan.id, {
        name: editForm.name.trim(),
        description: editForm.description.trim(),
        price_monthly: Number(editForm.price_monthly),
        price_yearly: Number(editForm.price_yearly),
        student_limit: Number(editForm.student_limit),
        features: editForm.features,
        is_active: editForm.is_active,
      });
      setEditingPlan(null);
      setMessage({ type: "success", text: tr.updated(editForm.name) });
      loadPlans();
    } catch (err) {
      setMessage({ type: "error", text: err.response?.data?.message || tr.updateError });
    } finally {
      setEditSubmitting(false);
    }
  };

  const handleToggleActive = async (plan) => {
    const nextState = !plan.is_active;
    try {
      await updatePlan(plan.id, { is_active: nextState });
      setMessage({ type: "success", text: tr.toggled(plan.name, nextState) });
      loadPlans();
    } catch (err) {
      setMessage({ type: "error", text: err.response?.data?.message || tr.toggleError });
    }
  };

  const handleDelete = async (plan) => {
    if (!window.confirm(tr.confirmDelete(plan.name))) return;

    try {
      const res = await deletePlan(plan.id);
      setMessage({ type: "success", text: tr.deleted(plan.name, res.data?.action === "deactivated") });
      loadPlans();
    } catch (err) {
      setMessage({ type: "error", text: err.response?.data?.message || tr.deleteError });
    }
  };

  const totalActiveSchools = plans.reduce((sum, p) => sum + Number(p.active_school_count || 0), 0);
  const keyword = search.trim().toLowerCase();
  const visiblePlans = plans.filter((plan) =>
    [plan.id, plan.name].some((field) => String(field ?? "").toLowerCase().includes(keyword))
  );

  return (
    <SuperadminLayout>
      <div className="w-full max-w-[1600px] mx-auto min-w-0 h-[calc(100vh-var(--dashboard-header-height,64px))] overflow-hidden flex flex-col px-4 sm:px-5 lg:px-6 xl:px-8 pt-4 pb-4 box-border animate-fade-in">
        {/* Header */}
        <div className="shrink-0 bg-gradient-to-r from-[#FFEDD5] via-[#FED7AA]/90 to-[#FDBA74]/85 border border-orange-300/80 rounded-2xl px-5 py-4 shadow-xs mb-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 m-0">
              {tr.title}
            </h1>
            <p className="text-sm text-slate-700 font-medium mt-1 m-0">
              {tr.subtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setCreateForm(DEFAULT_PLAN_FORM);
              setShowCreateModal(true);
            }}
            className="h-10 px-4 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs sm:text-sm font-semibold shadow-xs transition inline-flex items-center gap-2 cursor-pointer shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>{tr.btnCreate}</span>
          </button>
        </div>

        {/* Alert Notification */}
        {message.text && (
          <div className="shrink-0 mb-3">
            <EduxAlert
              type={message.type}
              message={message.text}
              onClose={() => setMessage({ type: "", text: "" })}
            />
          </div>
        )}

        {/* Stat Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 shrink-0 mb-3">
          <div className="py-2.5 px-4 bg-white rounded-xl border border-slate-200/80 shadow-xs flex items-center justify-between min-w-0">
            <span className="text-xs font-medium text-slate-500 truncate mr-2">{tr.total}</span>
            <span className="text-lg font-bold text-slate-900 shrink-0">{plans.length}</span>
          </div>
          <div className="py-2.5 px-4 bg-white rounded-xl border border-slate-200/80 shadow-xs flex items-center justify-between min-w-0">
            <span className="text-xs font-medium text-slate-500 truncate mr-2">{tr.active}</span>
            <span className="text-lg font-bold text-emerald-600 shrink-0">{plans.filter((p) => p.is_active).length}</span>
          </div>
          <div className="py-2.5 px-4 bg-white rounded-xl border border-slate-200/80 shadow-xs flex items-center justify-between min-w-0">
            <span className="text-xs font-medium text-slate-500 truncate mr-2">{tr.schools}</span>
            <span className="text-lg font-bold text-[#f27024] shrink-0">{totalActiveSchools}</span>
          </div>
        </div>

        <div className="mb-3 flex shrink-0 flex-wrap items-center gap-2">
          <input type="search" value={search} onChange={(event) => setSearch(event.target.value)}
            maxLength={100} aria-label={searchLabel} placeholder={searchLabel}
            className="h-10 w-full max-w-sm rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm text-[var(--color-ink)]" />
          {search && (
            <button type="button" onClick={() => setSearch("")} className="h-10 rounded-xl border border-[var(--color-border)] px-3 text-sm">
              {lang === "en" ? "Clear search" : "Xóa tìm kiếm"}
            </button>
          )}
        </div>
        {/* Plan Cards Grid Scroll Area */}
        <div className="flex-1 min-h-0 overflow-y-auto pr-1">
          {loading ? (
            <div className="h-full flex flex-col items-center justify-center p-8 text-center text-slate-500">
              <RefreshCw className="mx-auto h-6 w-6 animate-spin text-[#f27024] mb-2" />
              {tr.loading}
            </div>
          ) : visiblePlans.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center text-slate-500">
              {keyword ? (lang === "en" ? "No plans match your search." : "Không có gói nào khớp với từ khóa.") : tr.empty}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 pb-2">
              {visiblePlans.map((p) => {
                const featureList = normalizePlanFeatures(p.features);
                return (
                  <div
                    key={p.id}
                    className={`relative flex flex-col justify-between rounded-2xl border bg-white p-4 shadow-xs transition hover:shadow-md ${
                      p.is_active ? "border-slate-200" : "border-slate-200/80 opacity-70 bg-slate-50/60"
                    }`}
                  >
                    <div>
                      {/* Header: Name, Active Badge & Actions */}
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <h3 className="text-base font-bold text-slate-900 truncate">{p.name}</h3>
                            <span className="font-mono text-[11px] text-slate-400">({p.id})</span>
                          </div>
                          <p className="mt-1 text-xs text-slate-500 line-clamp-2 leading-relaxed">
                            {p.description || tr.defaultDescription}
                          </p>
                        </div>
                        <span
                          className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            p.is_active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          {p.is_active ? tr.available : tr.hidden}
                        </span>
                      </div>

                      {/* Pricing */}
                      <div className="mt-3 rounded-xl bg-orange-50/50 border border-orange-100/80 py-2.5 px-3 space-y-1 text-xs">
                        <div className="flex items-baseline justify-between text-slate-600">
                          <span className="text-xs text-slate-500">{tr.monthly}</span>
                          <span className="text-sm font-bold text-slate-900">{formatCurrency(p.price_monthly)}</span>
                        </div>
                        <div className="flex items-baseline justify-between border-t border-orange-100/60 pt-1 text-slate-600">
                          <span className="text-xs text-slate-500">{tr.yearly}</span>
                          <span className="text-sm font-bold text-[#f27024]">{formatCurrency(p.price_yearly)}</span>
                        </div>
                      </div>

                      {/* Student Quota & Active Schools */}
                      <div className="mt-3 space-y-2 text-xs text-slate-600">
                        <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 border border-slate-100">
                          <span className="flex items-center gap-1.5 font-medium text-slate-700">
                            <Users className="h-4 w-4 text-[#f27024]" />
                            {tr.maxStudents}
                          </span>
                          <strong className="text-sm font-bold text-slate-900">
                            {Number(p.student_limit).toLocaleString(lang === "en" ? "en-US" : "vi-VN")} {tr.students}
                          </strong>
                        </div>

                        <div className="flex items-center justify-between px-1">
                          <span className="flex items-center gap-1.5">
                            <Building className="h-3.5 w-3.5 text-emerald-500" />
                            {tr.schoolsUsing}
                          </span>
                          <strong className="text-emerald-700">{p.active_school_count || 0} {tr.schoolsUnit}</strong>
                        </div>
                      </div>

                      {/* Core Training Features */}
                      <div className="mt-3 border-t border-slate-100 pt-2.5">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                          {tr.featuresTitle}
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {featureList.map((featureLabel) => (
                            <span
                              key={featureLabel}
                              className="rounded-md px-2 py-0.5 text-[11px] font-medium flex items-center gap-1 bg-emerald-50 text-emerald-800 border border-emerald-100"
                            >
                              <Check className="h-3 w-3 text-emerald-600 shrink-0" />
                              {tr.features[featureLabel] || featureLabel}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Actions Footer */}
                    <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5">
                      <button
                        type="button"
                        onClick={() => handleToggleActive(p)}
                        className={`text-xs font-semibold hover:underline ${
                          p.is_active ? "text-amber-600" : "text-emerald-600"
                        }`}
                      >
                        {p.is_active ? tr.hide : tr.show}
                      </button>

                      <div className="flex items-center gap-1.5">
                        <button type="button" onClick={() => setTermsPlan(p)}
                          className="min-h-11 rounded-lg border border-[var(--color-border)] px-2 text-xs font-semibold">
                          {lang === "en" ? "Terms" : "Điều khoản"}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingPlan(p);
                            setEditForm({
                              ...p,
                              features: normalizePlanFeatures(p.features),
                            });
                          }}
                          className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 hover:bg-slate-50 hover:text-[#f27024] transition"
                          title={tr.edit}
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDelete(p)}
                          className="rounded-lg border border-red-200 bg-white p-1.5 text-red-600 hover:bg-red-50 transition"
                          title={tr.remove}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Modal: Tạo gói mới */}
      {showCreateModal &&
        createPortal(
          <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 overflow-y-auto">
            <div className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 my-auto max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">{tr.createTitle}</h2>
                  <p className="text-xs text-slate-500">{tr.createSubtitle}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <form onSubmit={handleCreate} className="mt-4 space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">{tr.planId}</label>
                    <input
                      type="text"
                      required
                      placeholder="demo_10, enterprise..."
                      value={createForm.id}
                      onChange={(e) => setCreateForm({ ...createForm, id: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-2 font-mono text-sm text-slate-900 focus:border-[#f27024] focus:outline-hidden"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700">{tr.name}</label>
                    <input
                      type="text"
                      required
                      placeholder={tr.namePlaceholder}
                      value={createForm.name}
                      onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-2 text-sm text-slate-900 focus:border-[#f27024] focus:outline-hidden"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">{tr.description}</label>
                  <textarea
                    rows="2"
                    placeholder={tr.descriptionPlaceholder}
                    value={createForm.description}
                    onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-2 text-sm text-slate-900 focus:border-[#f27024] focus:outline-hidden"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-orange-50/40 p-3 rounded-xl border border-orange-100/60">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">{tr.monthlyPrice}</label>
                    <input
                      type="number"
                      required
                      min="0"
                      step="1000"
                      value={createForm.price_monthly}
                      onChange={(e) => setCreateForm({ ...createForm, price_monthly: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-2 font-semibold text-sm text-slate-900 focus:border-[#f27024] focus:outline-hidden"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700">{tr.yearlyPrice}</label>
                    <input
                      type="number"
                      required
                      min="0"
                      step="1000"
                      value={createForm.price_yearly}
                      onChange={(e) => setCreateForm({ ...createForm, price_yearly: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-2 font-semibold text-sm text-[#f27024] focus:border-[#f27024] focus:outline-hidden"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700">{tr.limit}</label>
                    <input
                      type="number"
                      required
                      min="1"
                      value={createForm.student_limit}
                      onChange={(e) => setCreateForm({ ...createForm, student_limit: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-2 font-bold text-sm text-slate-900 focus:border-[#f27024] focus:outline-hidden"
                    />
                  </div>
                </div>

                <div className="border-t border-slate-100 pt-3">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">{tr.featuresTitle}</label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    {STANDARD_FEATURE_OPTIONS.map((featureLabel) => {
                      const checked = (createForm.features || []).includes(featureLabel);
                      return (
                        <label key={featureLabel} className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white p-2 hover:bg-slate-50 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleFeatureInForm(setCreateForm, createForm.features, featureLabel)}
                            className="rounded text-[#f27024] focus:ring-[#f27024]"
                          />
                          <span className="font-medium text-slate-800">{tr.features[featureLabel] || featureLabel}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-end gap-2.5 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => setShowCreateModal(false)}
                    className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs sm:text-sm font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    {tr.cancel}
                  </button>
                  <button
                    type="submit"
                    disabled={createSubmitting}
                    className="rounded-xl bg-[#f27024] px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-[#d95c14] disabled:opacity-50 transition"
                  >
                    {createSubmitting ? tr.creating : tr.confirmCreate}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {termsPlan && <PlanTermsPanel key={termsPlan.id} plan={termsPlan} onClose={() => setTermsPlan(null)} />}

      {/* Modal: Chỉnh sửa gói */}
      {editingPlan &&
        createPortal(
          <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 overflow-y-auto">
            <div className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 my-auto max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">{tr.editTitle} {editingPlan.name}</h2>
                  <p className="text-xs text-slate-500">
                    {tr.identifier} <code>{editingPlan.id}</code> ({tr.priceNote})
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingPlan(null)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <form onSubmit={handleUpdate} className="mt-4 space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">{tr.editName}</label>
                  <input
                    type="text"
                    required
                    value={editForm.name}
                    onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-2 text-sm text-slate-900 focus:border-[#f27024] focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">{tr.editDescription}</label>
                  <textarea
                    rows="2"
                    value={editForm.description}
                    onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-2 text-sm text-slate-900 focus:border-[#f27024] focus:outline-hidden"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-orange-50/40 p-3 rounded-xl border border-orange-100/60">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">{tr.monthlyPrice}</label>
                    <input
                      type="number"
                      required
                      min="0"
                      step="1000"
                      value={editForm.price_monthly}
                      onChange={(e) => setEditForm({ ...editForm, price_monthly: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-2 font-semibold text-sm text-slate-900 focus:border-[#f27024] focus:outline-hidden"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700">{tr.yearlyPrice}</label>
                    <input
                      type="number"
                      required
                      min="0"
                      step="1000"
                      value={editForm.price_yearly}
                      onChange={(e) => setEditForm({ ...editForm, price_yearly: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-2 font-semibold text-sm text-[#f27024] focus:border-[#f27024] focus:outline-hidden"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700">{tr.limit}</label>
                    <input
                      type="number"
                      required
                      min="1"
                      value={editForm.student_limit}
                      onChange={(e) => setEditForm({ ...editForm, student_limit: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-2 font-bold text-sm text-slate-900 focus:border-[#f27024] focus:outline-hidden"
                    />
                  </div>
                </div>

                <div className="border-t border-slate-100 pt-3">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">{tr.featuresTitle}</label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    {STANDARD_FEATURE_OPTIONS.map((featureLabel) => {
                      const checked = (editForm.features || []).includes(featureLabel);
                      return (
                        <label key={featureLabel} className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white p-2 hover:bg-slate-50 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleFeatureInForm(setEditForm, editForm.features, featureLabel)}
                            className="rounded text-[#f27024] focus:ring-[#f27024]"
                          />
                          <span className="font-medium text-slate-800">{tr.features[featureLabel] || featureLabel}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2">
                  <input
                    type="checkbox"
                    id="edit_is_active"
                    checked={editForm.is_active}
                    onChange={(e) => setEditForm({ ...editForm, is_active: e.target.checked })}
                    className="rounded text-[#f27024] focus:ring-[#f27024]"
                  />
                  <label htmlFor="edit_is_active" className="text-xs sm:text-sm font-semibold text-slate-800 cursor-pointer">
                    {tr.activate}
                  </label>
                </div>

                <div className="mt-5 flex items-center justify-end gap-2.5 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => setEditingPlan(null)}
                    className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs sm:text-sm font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    {tr.cancel}
                  </button>
                  <button
                    type="submit"
                    disabled={editSubmitting}
                    className="rounded-xl bg-[#f27024] px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-[#d95c14] disabled:opacity-50 transition"
                  >
                    {editSubmitting ? tr.saving : tr.save}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
    </SuperadminLayout>
  );
}
