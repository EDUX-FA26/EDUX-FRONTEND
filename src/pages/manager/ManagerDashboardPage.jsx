import React, { useEffect, useState, useMemo, useCallback } from "react";
import { Link } from "react-router-dom";
import { useLanguage } from "../../contexts/LanguageContext";
import {
  Building2,
  FileText,
  CreditCard,
  RefreshCw,
  PlusCircle,
  Mail,
  AlertTriangle,
  CheckCircle2,
  Clock,
  ArrowRight,
  Bell,
  TrendingUp,
  BarChart3,
  PieChart,
  Activity,
  Users,
  DollarSign,
  Layers,
  Sparkles,
} from "lucide-react";
import ManagerLayout from "../../components/platform/ManagerLayout";
import RevenueChart from "../superadmin/RevenueChart";
import ManagerExportButton from "./ManagerExportButton";
import EduxAlert from "../../components/common/EduxAlert";
import api from "../../config/axios.config";
import {
  createSchool,
  inviteSchoolAdmin,
  remindSubscriptionRenewal,
} from "../../services/platformApi";

function formatCurrency(value) {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(Number(value || 0));
}

function formatShortVND(num) {
  if (!num) return "0 đ";
  if (num >= 1000000000) return `${(num / 1000000000).toFixed(1)} Tỷ`;
  if (num >= 1000000) return `${(num / 1000000).toFixed(1)} Tr`;
  if (num >= 1000) return `${(num / 1000).toFixed(0)} K`;
  return `${num} đ`;
}

export default function ManagerDashboardPage() {
  const { lang, t } = useLanguage();
  const m = t?.manager?.dashboard;

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionMessage, setActionMessage] = useState("");
  const [activeChartTab, setActiveChartTab] = useState("all");

  // Quick invite modal state
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [selectedSchoolId, setSelectedSchoolId] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteResult, setInviteResult] = useState(null);
  const [inviting, setInviting] = useState(false);

  const loadData = async () => {
    setLoading(true);
    setError("");
    try {
      const [overviewRes, schoolsRes, subscriptionsRes, transactionsRes] = await Promise.all([
        api.get("/platform/overview"),
        api.get("/platform/schools", { params: { limit: 6 } }),
        api.get("/platform/subscriptions", { params: { limit: 6 } }),
        api.get("/platform/transactions", { params: { limit: 8 } }),
      ]);

      setData({
        overview: overviewRes.data?.data || {},
        schools: schoolsRes.data?.data || {},
        subscriptions: subscriptionsRes.data?.data || {},
        transactions: transactionsRes.data?.data || {},
      });
    } catch (err) {
      setError(err.response?.data?.message || (lang === "en" ? "Could not load dashboard data." : "Không thể tải dữ liệu bảng điều khiển."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateBlankTenant = async () => {
    try {
      const res = await createSchool();
      const school = res.data;
      setActionMessage(t.manager.schoolPage.created(school.code || school.id));
      loadData();
      setSelectedSchoolId(school.id);
      setInviteModalOpen(true);
    } catch (err) {
      setError(err.response?.data?.message || t.manager.schoolPage.createError);
    }
  };

  const handleSendInvite = async (e) => {
    e.preventDefault();
    if (!selectedSchoolId || !inviteEmail) return;
    setInviting(true);
    try {
      const res = await inviteSchoolAdmin(selectedSchoolId, inviteEmail);
      setInviteResult(res.data);
      setActionMessage(t.manager.schoolPage.invited(inviteEmail));
    } catch (err) {
      setError(err.response?.data?.message || t.manager.schoolPage.inviteError);
    } finally {
      setInviting(false);
    }
  };

  const handleRemindRenewal = async (subId, schoolName) => {
    setError("");
    setActionMessage("");
    try {
      const res = await remindSubscriptionRenewal(subId);
      if (res?.data?.success === false) {
        setError(res.data.message || t.manager.subscriptionPage.remindError);
        return;
      }
      setActionMessage(t.manager.subscriptionPage.reminded(schoolName || res?.data?.school_name || ""));
    } catch (err) {
      setError(err.response?.data?.message || t.manager.subscriptionPage.remindError);
    }
  };

  const overview = data?.overview || {};
  const recentSchools = data?.schools?.items || [];
  const recentSubscriptions = data?.subscriptions?.items || [];
  const recentTransactions = data?.transactions?.items || [];
  const allSchools = overview.schools || [];
  const plans = overview.plans || [];

  // ==========================================
  // CHART COMPUTATIONS & STATS
  // ==========================================
  const totalSchools = overview.total_schools || allSchools.length || 0;
  const activeSchools = overview.active_schools ?? allSchools.filter((s) => s.status === "active").length;
  const pendingSchools = overview.pending_setup_schools ?? allSchools.filter((s) => s.status === "pending_setup").length;
  const lockedSchools = overview.locked_schools ?? allSchools.filter((s) => s.status === "locked").length;
  const suspendedSchools = overview.suspended_schools ?? allSchools.filter((s) => s.status === "suspended").length;

  const healthRate = totalSchools > 0 ? Math.round((activeSchools / totalSchools) * 100) : 0;
  const totalContracts = (overview.active_contracts || 0) + (overview.expiring_contracts || 0);
  const contractHealthRate = totalContracts > 0 ? Math.round(((overview.active_contracts || 0) / totalContracts) * 100) : 100;

  // Donut chart calculations (Radius = 54, Circumference ~ 339.29)
  const donutRadius = 54;
  const donutCircumference = 2 * Math.PI * donutRadius;
  const statusCounts = [
    { label: t.manager.schoolPage.active, count: activeSchools, color: "#10b981", bg: "bg-emerald-500", text: "text-emerald-700", ring: "ring-emerald-500" },
    { label: t.manager.schoolPage.pending, count: pendingSchools, color: "#f59e0b", bg: "bg-amber-500", text: "text-amber-700", ring: "ring-amber-500" },
    { label: t.manager.schoolPage.locked, count: lockedSchools, color: "#f43f5e", bg: "bg-rose-500", text: "text-rose-700", ring: "ring-rose-500" },
    { label: t.manager.schoolPage.suspended, count: suspendedSchools, color: "#8b5cf6", bg: "bg-purple-500", text: "text-purple-700", ring: "ring-purple-500" },
  ];

  let cumulativePercent = 0;
  const donutSlices = statusCounts.map((item) => {
    const percent = totalSchools > 0 ? item.count / totalSchools : 0;
    const strokeDasharray = `${percent * donutCircumference} ${donutCircumference}`;
    const strokeDashoffset = -(cumulativePercent * donutCircumference);
    cumulativePercent += percent;
    return {
      ...item,
      percent: Math.round(percent * 100),
      strokeDasharray,
      strokeDashoffset,
    };
  });

  // Top Schools by Active Members
  const topSchoolsByMembers = [...allSchools]
    .sort((a, b) => (Number(b.active_members) || 0) - (Number(a.active_members) || 0))
    .slice(0, 5);
  const maxMemberCount = Math.max(...topSchoolsByMembers.map((s) => Number(s.active_members) || 0), 1);

  // Chart amounts are individual recent transactions, including pending and failed orders.
  const chartTransactions = useMemo(() => [...recentTransactions].reverse().map((item, index) => {
    const date = item.created_at ? new Date(item.created_at) : null;
    const status = { success: lang === "en" ? "Succeeded" : "Thành công", pending: lang === "en" ? "Pending" : "Đang chờ", failed: lang === "en" ? "Failed" : "Thất bại", refunded: lang === "en" ? "Refunded" : "Đã hoàn tiền" };
    return {
      key: item.id || String(index),
      label: date && !Number.isNaN(date.getTime()) ? date.toLocaleDateString(lang === "en" ? "en-US" : "vi-VN", { day: "numeric", month: "numeric" }) : "#" + (index + 1),
      year: date && !Number.isNaN(date.getTime()) ? date.getFullYear() : "",
      revenue: Number(item.amount || 0),
      transaction_count: 1,
      detail: [item.school_name, item.order_reference, status[item.status] || item.status].filter(Boolean).join(" · "),
    };
  }), [recentTransactions, lang]);
  const chartLabels = {
    ...t.superadmin.dashboard.charts,
    selectedMonth: lang === "en" ? "Selected transaction" : "Giao dịch đang xem",
    transactions: lang === "en" ? "transaction" : "giao dịch",
    chartType: lang === "en" ? "Chart type" : "Kiểu biểu đồ",
    chartDescription: lang === "en" ? "Amounts of recent transactions, including unpaid orders" : "Giá trị các giao dịch gần đây, bao gồm đơn chưa thanh toán",
    noRevenue: lang === "en" ? "No transactions found." : "Chưa có giao dịch.",
    chartHint: lang === "en" ? "Select a point for details. Amounts include all statuses; swipe horizontally on small screens." : "Chọn một điểm để xem chi tiết. Số tiền bao gồm mọi trạng thái; vuốt ngang trên màn hình nhỏ.",
  };

  return (
    <ManagerLayout>
      <div className="w-full max-w-[1600px] mx-auto min-w-0 px-4 sm:px-5 lg:px-6 xl:px-8 py-4 sm:py-6 space-y-6 animate-fade-in">
        {/* Header */}
        <div className="bg-gradient-to-r from-[#FFEDD5] via-[#FED7AA]/90 to-[#FDBA74]/85 border border-orange-300/80 rounded-2xl px-5 py-4 shadow-xs mb-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="bg-white text-[#EA580C] border border-orange-200 text-xs font-semibold px-2.5 py-0.5 rounded-full shadow-2xs inline-flex items-center gap-1">
                <Activity className="h-3.5 w-3.5 animate-pulse text-[#EA580C]" />
                {m?.badge || "Cổng Vận Hành Nền Tảng (Manager)"}
              </span>
              <span className="text-xs font-medium text-slate-700">
                {lang === "en" ? "Updated at:" : "Cập nhật lúc:"} {new Date().toLocaleTimeString(lang === "en" ? "en-US" : "vi-VN", { hour: "2-digit", minute: "2-digit" })}
              </span>
            </div>
            <h1 className="text-xl font-bold text-slate-900 mt-1.5 m-0 tracking-tight">
              {m?.title || "Bảng Điều Khiển Vận Hành"}
            </h1>
            <p className="mt-0.5 text-sm text-slate-700 font-medium m-0">
              {m?.subtitle || "Giám sát mạng lưới trường học, hợp đồng thuê và dòng tiền giao dịch của hệ thống."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleCreateBlankTenant}
              className="h-10 px-4 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs sm:text-sm font-semibold shadow-xs transition inline-flex items-center gap-2 cursor-pointer"
            >
              <PlusCircle className="h-4 w-4" />
              <span>{t?.manager?.schools?.btnCreate || "+ Khởi tạo Tenant trường mới"}</span>
            </button>
            <button
              type="button"
              onClick={loadData}
              disabled={loading}
              className="h-10 px-3.5 rounded-xl bg-white/95 hover:bg-white border border-orange-200/80 text-xs sm:text-sm font-semibold text-slate-800 hover:text-[#EA580C] shadow-2xs transition inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin text-[#EA580C]" : ""}`} />
              <span>{m?.btnRefresh || "Làm mới"}</span>
            </button>
          </div>
        </div>

        {/* Action alert message */}
        {actionMessage && (
          <EduxAlert
            type="success"
            message={actionMessage}
            onClose={() => setActionMessage("")}
          />
        )}

        {/* Error message */}
        {error && (
          <EduxAlert
            type="error"
            message={error}
            onClose={() => setError("")}
          />
        )}

        {/* ======================================================== */}
        {/* KEY METRICS WITH MODERN CARDS & HERO REVENUE CARD */}
        {/* ======================================================== */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3 lg:gap-4">
          {/* Card 1: TỔNG DÒNG TIỀN THU VỀ (HERO CARD) */}
          <div className="relative overflow-hidden rounded-2xl border border-emerald-200/90 bg-gradient-to-br from-emerald-50/90 via-white to-white p-4 shadow-sm hover:border-emerald-300 hover:shadow-md transition min-w-0">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black uppercase tracking-wider text-emerald-800">
                {lang === "en" ? "Total Cash Flow" : "Dòng Tiền Thu Về"}
              </span>
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700 shadow-xs">
                <DollarSign className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-2 text-xl sm:text-2xl font-black text-emerald-700 tracking-tight">
              {formatCurrency(overview.total_revenue || 0)}
            </p>
            <div className="mt-1 flex items-center justify-between text-[11px] text-emerald-800">
              <span className="font-semibold">VietQR PayOS</span>
              <span className="rounded bg-emerald-100/80 px-1.5 py-0.2 font-bold text-[10px] text-emerald-800">
                {recentTransactions.length} {lang === "en" ? "transactions" : "giao dịch"}
              </span>
            </div>
            <DollarSign className="absolute -bottom-2 -right-2 h-16 w-16 text-emerald-600/10 pointer-events-none" />
          </div>

          {/* Card 2: Tổng số trường */}
          <div className="relative overflow-hidden rounded-2xl border border-[#f5ebe1] bg-white p-4 shadow-xs hover:border-[#ffdbcc] hover:shadow-md transition min-w-0">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#545f73]">
                {lang === "en" ? "Total Schools" : "Mạng lưới trường"}
              </span>
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#fff8f5] text-[#f27024]">
                <Building2 className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-2 text-2xl font-black text-[#1f1b17]">{totalSchools}</p>
            <div className="mt-1 flex items-center justify-between text-[11px] text-[#8c7166]">
              <span>{activeSchools} {lang === "en" ? "active" : "hoạt động"}</span>
              <span className="font-semibold text-emerald-600">{healthRate}% {lang === "en" ? "healthy" : "chuẩn"}</span>
            </div>
            <div className="absolute -bottom-2 -right-2 opacity-10 text-[#f27024]">
              <Building2 className="h-16 w-16" />
            </div>
          </div>

          {/* Card 3: Hợp đồng hiệu lực */}
          <div className="relative overflow-hidden rounded-2xl border border-[#ffdbcc] bg-gradient-to-br from-[#fff8f5] to-white p-4 shadow-xs hover:shadow-md transition min-w-0">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#f27024]">
                {lang === "en" ? "Subscriptions" : "Hợp đồng mở"}
              </span>
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#ffdbcc] text-[#a04100]">
                <FileText className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-2 text-2xl font-black text-[#f27024]">{overview.active_contracts ?? 0}</p>
            <div className="mt-1 flex items-center justify-between text-[11px] text-[#a04100]">
              <span>{lang === "en" ? "Active licenses" : "Thuê bao kích hoạt"}</span>
              <span className="font-bold">{contractHealthRate}%</span>
            </div>
          </div>

          {/* Card 4: Sắp hết hạn */}
          <div className="relative overflow-hidden rounded-2xl border border-orange-200 bg-gradient-to-br from-orange-50/60 to-white p-4 shadow-xs hover:shadow-md transition min-w-0">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-orange-800">
                {lang === "en" ? "Expiring Soon" : "Sắp hết hạn"}
              </span>
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-orange-100 text-orange-700">
                <Bell className="h-4 w-4 animate-bounce" />
              </div>
            </div>
            <p className="mt-2 text-2xl font-black text-orange-700">{overview.expiring_contracts ?? 0}</p>
            <div className="mt-1 flex items-center justify-between text-[11px] text-orange-600">
              <span>{lang === "en" ? "In 30 days" : "Trong 30 ngày"}</span>
              <span className="font-bold">{lang === "en" ? "Remind" : "Nhắc ngay"}</span>
            </div>
          </div>

          {/* Card 5: Chờ thiết lập */}
          <div className="relative overflow-hidden rounded-2xl border border-amber-100 bg-gradient-to-br from-amber-50/60 to-white p-4 shadow-xs hover:shadow-md transition min-w-0">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-amber-800">
                {lang === "en" ? "Pending Setup" : "Chờ thiết lập"}
              </span>
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
                <Clock className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-2 text-2xl font-black text-amber-700">{pendingSchools}</p>
            <div className="mt-1 flex items-center justify-between text-[11px] text-amber-600">
              <span>{lang === "en" ? "Onboarding" : "Đang bàn giao"}</span>
              <span className="font-bold">{totalSchools > 0 ? Math.round((pendingSchools / totalSchools) * 100) : 0}%</span>
            </div>
          </div>

          {/* Card 6: Khóa / Đình chỉ */}
          <div className="relative overflow-hidden rounded-2xl border border-rose-100 bg-gradient-to-br from-rose-50/60 to-white p-4 shadow-xs hover:shadow-md transition min-w-0">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-rose-800">
                {lang === "en" ? "Locked / Suspended" : "Khóa / Đình chỉ"}
              </span>
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-100 text-rose-700">
                <AlertTriangle className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-2 text-2xl font-black text-rose-700">{lockedSchools + suspendedSchools}</p>
            <div className="mt-1 flex items-center justify-between text-[11px] text-rose-600">
              <span>{lang === "en" ? "Needs action" : "Cần can thiệp"}</span>
              <span className="font-bold">{totalSchools > 0 ? Math.round(((lockedSchools + suspendedSchools) / totalSchools) * 100) : 0}%</span>
            </div>
          </div>
        </div>

        {/* ======================================================== */}
        {/* INTERACTIVE CHARTS & VISUAL DASHBOARD SECTION */}
        {/* ======================================================== */}
        <div className="grid grid-cols-1 gap-4 lg:gap-6 lg:grid-cols-12">
          {/* CHART 1: DONUT CHART - SCHOOL STATUS DISTRIBUTION */}
          <div className="col-span-12 lg:col-span-5 min-w-0 rounded-3xl border border-[#f5ebe1] bg-white p-6 shadow-xs flex flex-col justify-between">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#f5ebe1]">
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#fff8f5] text-[#f27024]">
                    <PieChart className="h-4 w-4" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-[#1f1b17]">{lang === "en" ? "School status distribution" : "Phân bố Trạng thái Trường học"}</h2>
                    <p className="text-xs text-[#545f73]">{lang === "en" ? "Active, pending and restricted schools" : "Tỷ lệ cơ sở hoạt động, chờ bàn giao và khóa"}</p>
                  </div>
                </div>
                <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700 border border-emerald-200/60">
                  {healthRate}% {lang === "en" ? "healthy" : "Khỏe mạnh"}
                </span>
              </div>

              {/* Donut Chart Visual & Legend */}
              <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-6">
                {/* SVG Donut */}
                <div className="relative flex items-center justify-center">
                  <svg className="h-44 w-44 -rotate-90 transform" viewBox="0 0 140 140">
                    {/* Background Ring */}
                    <circle
                      cx="70"
                      cy="70"
                      r={donutRadius}
                      className="text-stone-100"
                      strokeWidth="18"
                      stroke="currentColor"
                      fill="transparent"
                    />
                    {/* Slices */}
                    {totalSchools !== 0 && (
                      donutSlices.map((slice, i) => (
                        <circle
                          key={i}
                          cx="70"
                          cy="70"
                          r={donutRadius}
                          stroke={slice.color}
                          strokeWidth="18"
                          strokeDasharray={slice.strokeDasharray}
                          strokeDashoffset={slice.strokeDashoffset}
                          strokeLinecap="round"
                          fill="transparent"
                          className="transition-all duration-700 hover:opacity-85"
                        />
                      ))
                    )}
                  </svg>

                  {/* Center Content */}
                  <div className="absolute flex flex-col items-center justify-center text-center">
                    <span className="text-3xl font-black text-[#1f1b17]">{totalSchools}</span>
                    <span className="text-[11px] font-semibold text-[#8c7166] uppercase tracking-wider">{lang === "en" ? "Schools" : "Cơ sở"}</span>
                  </div>
                </div>

                {/* Slices Legend */}
                <div className="w-full sm:w-auto flex flex-col gap-2.5 text-xs">
                  {donutSlices.map((item, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between gap-4 rounded-xl bg-[#fff8f5]/80 px-3 py-1.5 border border-[#f5ebe1]/60"
                    >
                      <div className="flex items-center gap-2">
                        <span className={`h-3 w-3 rounded-full ${item.bg}`} />
                        <span className="font-medium text-[#1f1b17]">{item.label}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-[#1f1b17]">{item.count}</span>
                        <span className="text-[11px] font-semibold text-[#8c7166]">({item.percent}%)</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Bottom Health Bar Gauge */}
            <div className="mt-6 pt-4 border-t border-[#f5ebe1]">
              <div className="flex items-center justify-between text-xs font-semibold mb-1.5">
                <span className="text-[#545f73]">{lang === "en" ? "Platform health" : "Chỉ số Sức khỏe Vận hành Nền tảng"}</span>
                <span className="text-[#f27024] font-bold">{healthRate} / 100 {lang === "en" ? "points" : "Điểm"}</span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-stone-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-emerald-500 via-[#f27024] to-[#f27024] transition-all duration-1000"
                  style={{ width: `${healthRate}%` }}
                />
              </div>
              <p className="mt-2 text-[11px] text-[#8c7166]">
                {totalSchools === 0 ? (lang === "en" ? "No schools to assess yet." : "Chưa có trường để đánh giá.") : healthRate >= 80
                  ? (lang === "en" ? "✓ Most schools are operating normally." : "✓ Hệ sinh thái vận hành ổn định, đa số cơ sở đang mở hoạt động đào tạo bình thường.")
                  : (lang === "en" ? "⚠ Review schools that are locked or awaiting setup." : "⚠ Cần rà soát các trường học đang bị khóa hoặc quá hạn thiết lập bàn giao.")}
              </p>
            </div>
          </div>

          {/* CHART 2: SUBSCRIPTION PLANS & CONTRACT METERS */}
          <div className="col-span-12 lg:col-span-7 min-w-0 rounded-3xl border border-[#f5ebe1] bg-white p-6 shadow-xs flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-3 border-b border-[#f5ebe1]">
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#fff8f5] text-[#f27024]">
                    <Layers className="h-4 w-4" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-[#1f1b17]">{lang === "en" ? "Plans & subscription terms" : "Cơ cấu Gói Thuê bao & Hạn Hợp đồng"}</h2>
                    <p className="text-xs text-[#545f73]">{lang === "en" ? "School distribution by subscription plan" : "Phân bổ số lượng trường theo gói dịch vụ bản quyền"}</p>
                  </div>
                </div>
                <Link
                  to="/manager/subscriptions"
                  className="text-xs font-semibold text-[#f27024] hover:text-[#d95c14] flex items-center gap-1"
                >
                  {lang === "en" ? "View subscriptions" : "Chi tiết hợp đồng"} <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {/* Plans Progress Bars */}
              <div className="mt-5 space-y-4">
                {plans.length === 0 ? (
                  <div className="py-6 text-center text-xs text-[#8c7166]">
                    {lang === "en" ? "Loading subscription plans..." : "Đang đồng bộ gói thuê bao từ hệ sinh thái..."}
                  </div>
                ) : (
                  plans.map((plan, idx) => {
                    const count = Number(plan.active_subscriptions || 0);
                    const totalActiveSubs = overview.active_contracts || 1;
                    const percent = Math.min(Math.round((count / Math.max(totalActiveSubs, 1)) * 100), 100);
                    const gradientColors = [
                      "from-emerald-500 to-teal-400",
                      "from-[#f27024] to-amber-500",
                      "from-indigo-600 to-purple-500",
                      "from-blue-600 to-cyan-500",
                    ];
                    const grad = gradientColors[idx % gradientColors.length];

                    return (
                      <div key={plan.id || idx} className="rounded-2xl border border-[#f5ebe1] bg-[#fff8f5]/60 p-3.5">
                        <div className="flex items-center justify-between text-xs mb-2">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-[#1f1b17]">{plan.name}</span>
                            <span className="rounded bg-white border border-[#f5ebe1] px-2 py-0.5 text-[10px] font-semibold text-[#545f73]">
                              {lang === "en" ? "Plan" : "Gói"} #{idx + 1}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-[#1f1b17]">{count} {lang === "en" ? "schools" : "trường"}</span>
                            <span className="text-[11px] font-semibold text-[#f27024]">({percent}%)</span>
                          </div>
                        </div>
                        <div className="h-3 w-full rounded-full bg-stone-100 overflow-hidden">
                          <div
                            className={`h-full rounded-full bg-gradient-to-r ${grad} transition-all duration-800`}
                            style={{ width: `${Math.max(percent, 4)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Quick Renewal Status Highlights */}
            <div className="mt-6 pt-4 border-t border-[#f5ebe1] grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-2xl bg-gradient-to-br from-[#fff8f5] to-white p-3.5 border border-[#ffdbcc]">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#f27024]">{lang === "en" ? "Subscriptions in good standing" : "Thuê bao An toàn"}</span>
                  <CheckCircle2 className="h-4 w-4 text-[#f27024]" />
                </div>
                <p className="mt-1 text-xl font-black text-[#1f1b17]">
                  {Math.max((overview.active_contracts || 0) - (overview.expiring_contracts || 0), 0)} {lang === "en" ? "schools" : "trường"}
                </p>
                <p className="text-[11px] text-[#8c7166]">{lang === "en" ? "More than 30 days remaining" : "Thời hạn còn trên 30 ngày"}</p>
              </div>

              <div className="rounded-2xl bg-gradient-to-br from-orange-50 to-white p-3.5 border border-orange-200">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-orange-800">{lang === "en" ? "Renewal follow-up" : "Cần liên hệ gia hạn"}</span>
                  <Bell className="h-4 w-4 text-orange-600 animate-pulse" />
                </div>
                <p className="mt-1 text-xl font-black text-orange-700">{overview.expiring_contracts ?? 0} {lang === "en" ? "schools" : "trường"}</p>
                <p className="text-[11px] text-orange-600">{lang === "en" ? "Contracts approaching expiry" : "Sắp đến hạn kết thúc hợp đồng"}</p>
              </div>
            </div>
          </div>
        </div>

        {/* ======================================================== */}
        {/* ROW 2: TRANSACTION TREND WAVE CHART & TOP SCHOOLS */}
        {/* ======================================================== */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Recent transaction amounts; status is shown for each order. */}
          <div className="col-span-12 min-w-0 lg:col-span-7 rounded-3xl border border-[#f5ebe1] bg-white p-4 sm:p-6 shadow-xs">
            <div className="border-b border-[#f5ebe1] pb-4">
              <h2 className="text-base font-extrabold text-[#1f1b17]">{lang === "en" ? "Recent transaction amounts" : "Giá trị giao dịch gần đây"}</h2>
              <p className="mt-1 text-xs leading-relaxed text-[#545f73]">{lang === "en" ? "Up to 8 latest transactions; amounts are not necessarily received revenue." : "Tối đa 8 giao dịch mới nhất; số tiền đơn hàng chưa chắc là doanh thu đã nhận."}</p>
            </div>
            <RevenueChart months={chartTransactions} lang={lang} labels={chartLabels} loading={loading} />
            <div className="mt-4 flex flex-wrap items-center gap-3"><ManagerExportButton /><Link to="/manager/payments" className="inline-flex items-center gap-1 text-xs font-bold text-[#f27024]">{lang === "en" ? "View transactions" : "Xem giao dịch"} <ArrowRight className="h-3.5 w-3.5" /></Link></div>
          </div>

          {/* CHART 4: TOP SCHOOLS BY ACTIVE MEMBERS */}
          <div className="col-span-12 lg:col-span-5 rounded-3xl border border-[#f5ebe1] bg-white p-6 shadow-xs flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-3 border-b border-[#f5ebe1]">
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#fff8f5] text-[#f27024]">
                    <Users className="h-4 w-4" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-[#1f1b17]">{lang === "en" ? "Largest schools by membership" : "Top Cơ sở theo Quy mô"}</h2>
                    <p className="text-xs text-[#545f73]">{lang === "en" ? "Schools with the most active members" : "Các trường có số lượng thành viên active lớn nhất"}</p>
                  </div>
                </div>
                <Link
                  to="/manager/schools"
                  className="text-xs font-semibold text-[#f27024] hover:text-[#d95c14] flex items-center gap-1"
                >
                  {lang === "en" ? "View all" : "Xem hết"} <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {/* Top Schools List with Horizontal Progress Bars */}
              <div className="mt-4 space-y-3">
                {topSchoolsByMembers.length === 0 ? (
                  <p className="py-8 text-center text-xs text-[#8c7166]">{lang === "en" ? "No school membership data." : "Chưa có dữ liệu thành viên trường."}</p>
                ) : (
                  topSchoolsByMembers.map((school, idx) => {
                    const members = Number(school.active_members) || 0;
                    const percent = Math.min(Math.round((members / maxMemberCount) * 100), 100);

                    return (
                      <div key={school.id || idx} className="rounded-2xl border border-[#f5ebe1] bg-[#fff8f5]/40 p-3 hover:bg-[#fff8f5] transition">
                        <div className="flex items-center justify-between text-xs mb-1.5">
                          <div className="flex items-center gap-2">
                            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#f27024] text-[10px] font-black text-white">
                              {idx + 1}
                            </span>
                            <span className="font-bold text-[#1f1b17] truncate max-w-[140px] sm:max-w-[180px]">
                              {school.name || school.code}
                            </span>
                            <span className="font-mono text-[10px] text-[#8c7166]">({school.code})</span>
                          </div>
                          <span className="font-black text-[#1f1b17]">{members} {t.manager.schoolPage.membersUnit}</span>
                        </div>
                        {/* Horizontal relative size bar */}
                        <div className="h-2 w-full rounded-full bg-stone-100 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-amber-500 to-[#f27024] transition-all duration-700"
                            style={{ width: `${percent}%` }}
                          />
                        </div>
                        <div className="mt-1 flex items-center justify-between text-[10px] text-[#8c7166]">
                          <span>{school.school_admins ?? 0} {lang === "en" ? "administrators" : "Quản trị viên"}</span>
                          <span
                            className={`font-semibold ${
                              school.status === "active" ? "text-emerald-700" : "text-amber-700"
                            }`}
                          >
                            {({ active: t.manager.schoolPage.active, pending_setup: t.manager.schoolPage.pending, locked: t.manager.schoolPage.locked, suspended: t.manager.schoolPage.suspended, deleted: t.manager.schoolPage.deleted })[school.status] || school.status || "—"}
                          </span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-[#f5ebe1] flex items-center justify-between text-xs text-[#545f73]">
              <span>{lang === "en" ? "Total active members:" : "Tổng thành viên toàn mạng lưới:"}</span>
              <span className="font-black text-[#f27024] text-sm">{overview.active_memberships ?? 0} {t.manager.schoolPage.membersUnit}</span>
            </div>
          </div>
        </div>

        {/* ======================================================== */}
        {/* TWO-COLUMN SECTION: RECENT SCHOOLS & RECENT CONTRACTS */}
        {/* ======================================================== */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Recent Schools */}
          <div className="rounded-3xl border border-[#f5ebe1] bg-white p-6 shadow-xs">
            <div className="flex items-center justify-between border-b border-[#f5ebe1] pb-4">
              <div>
                <h2 className="text-base font-bold text-[#1f1b17]">{lang === "en" ? "Recent schools" : "Danh sách Trường gần đây"}</h2>
                <p className="text-xs text-[#545f73]">{lang === "en" ? "Most recently created or registered schools" : "Các tenant được khởi tạo hoặc đăng ký mới nhất"}</p>
              </div>
              <Link
                to="/manager/schools"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#f27024] hover:text-[#d95c14]"
              >
                {lang === "en" ? "View all" : "Xem tất cả"} <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="mt-4 divide-y divide-[#f5ebe1] overflow-x-auto">
              {recentSchools.length === 0 ? (
                <p className="py-6 text-center text-sm text-[#8c7166]">{lang === "en" ? "No schools yet." : "Chưa có trường nào."}</p>
              ) : (
                recentSchools.map((school) => (
                  <div key={school.id} className="flex items-center justify-between py-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#ffdbcc] text-[#a04100] font-black text-sm">
                        {(school.name?.[0] || school.code?.[0] || "T").toUpperCase()}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-semibold text-[#1f1b17]">
                            {school.name || t.manager.schoolPage.unnamed}
                          </p>
                          <span className="font-mono text-xs text-[#8c7166]">({school.code})</span>
                        </div>
                        <div className="flex items-center gap-2 mt-0.5">
                          {school.provisioning_source === "self_registered" ? (
                            <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                              {t.manager.schoolPage.self}
                            </span>
                          ) : (
                            <span className="rounded bg-[#fff8f5] border border-[#ffdbcc] px-1.5 py-0.5 text-[10px] font-semibold text-[#f27024]">
                              {t.manager.schoolPage.managerCreated}
                            </span>
                          )}
                          <span className="text-xs text-[#8c7166]">
                            {school.total_members ?? 0} {t.manager.schoolPage.membersUnit}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="text-right">
                      <span
                        className={`inline-block rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                          school.status === "active"
                            ? "bg-emerald-100 text-emerald-800"
                            : school.status === "pending_setup"
                            ? "bg-amber-100 text-amber-800"
                            : school.status === "locked"
                            ? "bg-rose-100 text-rose-800"
                            : school.status === "suspended"
                            ? "bg-purple-100 text-purple-800"
                            : "bg-[#fcf2eb] text-[#8c7166]"
                        }`}
                      >
                        {school.status === "active"
                          ? t.manager.schoolPage.active
                          : school.status === "pending_setup"
                          ? t.manager.schoolPage.pending
                          : school.status === "locked"
                          ? t.manager.schoolPage.locked
                          : school.status === "suspended"
                          ? t.manager.schoolPage.suspended
                          : school.status}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Expiring / Active Subscriptions */}
          <div className="rounded-3xl border border-[#f5ebe1] bg-white p-6 shadow-xs">
            <div className="flex items-center justify-between border-b border-[#f5ebe1] pb-4">
              <div>
                <h2 className="text-base font-bold text-[#1f1b17]">{lang === "en" ? "Contracts & subscriptions" : "Hợp đồng & Thuê bao"}</h2>
                <p className="text-xs text-[#545f73]">{lang === "en" ? "Monitor expiry dates and send reminders" : "Theo dõi thời hạn và gửi nhắc nhở gia hạn"}</p>
              </div>
              <Link
                to="/manager/subscriptions"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#f27024] hover:text-[#d95c14]"
              >
                {lang === "en" ? "View all" : "Xem tất cả"} <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="mt-4 divide-y divide-[#f5ebe1] overflow-x-auto">
              {recentSubscriptions.length === 0 ? (
                <p className="py-6 text-center text-sm text-[#8c7166]">{lang === "en" ? "No contracts yet." : "Chưa có hợp đồng nào."}</p>
              ) : (
                recentSubscriptions.map((sub) => {
                  const isExpiring = sub.end_date && new Date(sub.end_date) <= new Date(Date.now() + 30 * 86400000);
                  return (
                    <div key={sub.id} className="flex items-center justify-between py-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-semibold text-[#1f1b17]">
                            {sub.school_name || sub.school_code}
                          </p>
                          <span className="rounded bg-[#fff8f5] border border-[#ffdbcc] px-1.5 py-0.5 text-[10px] font-semibold text-[#f27024]">
                            {sub.plan_name || t.superadmin.refunds.txPlan}
                          </span>
                        </div>
                        <p className="text-xs text-[#545f73] mt-0.5">
                          {t.manager.schoolPage.expiry} {sub.end_date ? new Date(sub.end_date).toLocaleDateString(lang === "en" ? "en-US" : "vi-VN") : t.manager.subscriptionPage.noEnd}
                          {isExpiring && <span className="ml-2 font-bold text-[#f27024]">{lang === "en" ? "Expiring soon" : "Sắp hết hạn"}</span>}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleRemindRenewal(sub.id, sub.school_name)}
                          className="rounded-lg border border-[#f5ebe1] bg-white px-2.5 py-1 text-xs font-medium text-[#545f73] hover:bg-[#fff8f5] hover:text-[#f27024] transition cursor-pointer"
                          title={t.manager.subscriptionPage.remindTitle}
                        >
                          <Bell className="h-3.5 w-3.5 inline mr-1 text-[#f27024]" />
                          {t.manager.subscriptionPage.remind}
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* ======================================================== */}
        {/* RECENT TRANSACTIONS TABLE */}
        {/* ======================================================== */}
        <div className="rounded-3xl border border-[#f5ebe1] bg-white p-6 shadow-xs">
          <div className="flex items-center justify-between border-b border-[#f5ebe1] pb-4">
            <div>
              <h2 className="text-base font-bold text-[#1f1b17]">{lang === "en" ? "Recent payment transactions" : "Lịch sử Giao dịch thanh toán gần nhất"}</h2>
              <p className="text-xs text-[#545f73]">{lang === "en" ? "Monitor subscription activations and renewals" : "Theo dõi các đợt kích hoạt và gia hạn thuê bao qua VietQR PayOS"}</p>
            </div>
            <Link
              to="/manager/payments"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#f27024] hover:text-[#d95c14]"
            >
              {lang === "en" ? "View all transactions" : "Xem tất cả giao dịch"} <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[800px] text-left text-sm">
              <thead className="bg-[#fff8f5] text-xs font-bold text-[#8c7166] uppercase tracking-wider border-b border-[#f5ebe1]">
                <tr>
                  <th className="py-2.5 px-3 whitespace-nowrap">{t.superadmin.refunds.txOrder}</th>
                  <th className="py-2.5 px-3">{t.superadmin.refunds.txSchool}</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">{t.superadmin.refunds.txPlan}</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">{t.superadmin.refunds.txAmount}</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">{t.superadmin.dashboard.colGateway}</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">{t.superadmin.refunds.status}</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">{t.superadmin.refunds.txTime}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f5ebe1] text-[#1f1b17]">
                {recentTransactions.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-[#8c7166]">
                      {t.superadmin.refunds.txEmpty}
                    </td>
                  </tr>
                ) : (
                  recentTransactions.map((tx) => (
                    <tr key={tx.id} className="hover:bg-[#fff8f5] transition-colors">
                      <td className="py-3 px-3 font-mono text-xs font-semibold text-[#1f1b17] whitespace-nowrap">
                        {tx.order_reference || tx.id?.slice(0, 8)}
                      </td>
                      <td className="py-3 px-3 font-medium text-[#1f1b17] min-w-0">
                        <span className="truncate max-w-[200px] block">{tx.school_name || tx.school_code}</span>
                      </td>
                      <td className="py-3 px-3 text-xs text-[#545f73] whitespace-nowrap">{tx.plan_name || "—"}</td>
                      <td className="py-3 px-3 font-bold text-[#1f1b17] whitespace-nowrap">
                        {Number(tx.amount || 0).toLocaleString(lang === "en" ? "en-US" : "vi-VN")} đ
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className="rounded bg-[#fff8f5] border border-[#ffdbcc] px-2 py-0.5 text-[11px] font-semibold text-[#f27024] uppercase">
                          {tx.payment_method || "payos"}
                        </span>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span
                          className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            tx.status === "success"
                              ? "bg-emerald-100 text-emerald-800"
                              : tx.status === "pending"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-red-100 text-red-800"
                          }`}
                        >
                          {({ success: t.superadmin.refunds.txSuccess, pending: t.superadmin.refunds.txPending, failed: t.superadmin.refunds.txFailed, refunded: t.superadmin.refunds.txRefunded })[tx.status] || tx.status}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-xs text-[#8c7166] whitespace-nowrap">
                        {tx.created_at ? new Date(tx.created_at).toLocaleString(lang === "en" ? "en-US" : "vi-VN") : "—"}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Modal: Invite School Admin */}
        {inviteModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs overflow-y-auto">
            <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl border border-[#f5ebe1] my-auto max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between border-b border-[#f5ebe1] pb-3">
                <h3 className="text-base font-bold text-[#1f1b17]">{t.manager.schoolPage.invite}</h3>
                <button
                  onClick={() => {
                    setInviteModalOpen(false);
                    setInviteResult(null);
                    setInviteEmail("");
                  }}
                  className="rounded-lg p-1 text-[#8c7166] hover:bg-[#fff8f5] cursor-pointer"
                >
                  &times;
                </button>
              </div>

              {inviteResult ? (
                <div className="mt-4 space-y-3">
                  <div className="rounded-xl bg-emerald-50 p-4 border border-emerald-200 text-sm text-emerald-800">
                    <p className="font-semibold">{t.manager.schoolPage.inviteCreated}</p>
                    <p className="text-xs mt-1">{t.manager.schoolPage.sendLink}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      readOnly
                      value={`${window.location.origin}${inviteResult.inviteUrl}`}
                      className="w-full rounded-lg border border-[#f5ebe1] bg-[#fff8f5] px-3 py-2 text-xs font-mono text-[#1f1b17] select-all"
                    />
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(`${window.location.origin}${inviteResult.inviteUrl}`);
                        alert(t.manager.schoolPage.copied);
                      }}
                      className="rounded-lg bg-[#f27024] px-3 py-2 text-xs font-semibold text-white hover:bg-[#d95c14] whitespace-nowrap cursor-pointer"
                    >
                      {t.manager.schoolPage.copy}
                    </button>
                  </div>
                  <button
                    onClick={() => {
                      setInviteModalOpen(false);
                      setInviteResult(null);
                      setInviteEmail("");
                    }}
                    className="w-full mt-2 rounded-lg border border-[#f5ebe1] bg-white py-2 text-xs font-semibold text-[#545f73] hover:bg-[#fff8f5] cursor-pointer"
                  >
                    {t.manager.schoolPage.close}
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSendInvite} className="mt-4 space-y-4">
                  <p className="text-xs text-[#545f73]">
                    {t.manager.schoolPage.inviteHelp}
                  </p>
                  <div>
                    <label className="block text-xs font-semibold text-[#1f1b17] mb-1">
                      {t.manager.schoolPage.inviteEmail}
                    </label>
                    <input
                      type="email"
                      required
                      placeholder="admin@school.edu.vn"
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                      className="w-full rounded-lg border border-[#f5ebe1] bg-white px-3 py-2 text-sm text-[#1f1b17] focus:border-[#f27024] focus:ring-1 focus:ring-[#f27024]"
                    />
                  </div>
                  <div className="flex items-center justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setInviteModalOpen(false)}
                      className="rounded-lg border border-[#f5ebe1] bg-white px-3 py-2 text-xs font-semibold text-[#545f73] hover:bg-[#fff8f5] cursor-pointer"
                    >
                      {t.manager.schoolPage.cancel}
                    </button>
                    <button
                      type="submit"
                      disabled={inviting}
                      className="rounded-lg bg-[#f27024] px-4 py-2 text-xs font-semibold text-white hover:bg-[#d95c14] disabled:opacity-50 transition cursor-pointer"
                    >
                      {inviting ? t.manager.schoolPage.sending : t.manager.schoolPage.sendInvite}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        )}
      </div>
    </ManagerLayout>
  );
}
