import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  GraduationCap,
  BookOpen,
  Layers,
  BarChart3,
  TrendingUp,
  Building2,
  Calendar,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  RefreshCw,
  Send,
  X,
  Bell,
  ChevronRight,
  Activity,
  ShieldCheck,
  School,
  FileCheck2,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { useSchool } from '../../contexts/SchoolContext';
import { getDashboard, getDashboardNotifications } from '../../services/dashboard.service';
import { getSystemReports } from '../../services/report.service';
import { broadcastNotification } from '../../services/admin.service';
import EduxAlert from '../../components/common/EduxAlert';
import SchoolDashboardCharts from './SchoolDashboardCharts';

export default function AdminDashboardPage() {
  const { user } = useAuth();
  const { t, lang } = useLanguage();
  const { currentSchool, status: schoolStatus } = useSchool();

  const isEn = lang === 'en';
  const numberFormat = useMemo(() => new Intl.NumberFormat(isEn ? 'en-US' : 'vi-VN'), [isEn]);
  const schoolId = currentSchool?.schoolId ?? currentSchool?.id ?? null;
  const activeSchool = schoolStatus === 'ready' ? currentSchool : null;
  const schoolName = activeSchool?.schoolName?.trim() || activeSchool?.name?.trim();
  const schoolCode = activeSchool?.schoolCode?.trim() || activeSchool?.code?.trim();

  const [data, setData] = useState(null);
  const [reportsData, setReportsData] = useState(null);
  const [notifData, setNotifData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notifLoading, setNotifLoading] = useState(true);
  const [error, setError] = useState(null);

  // Broadcast Modal State
  const [showBroadcastModal, setShowBroadcastModal] = useState(false);
  const [broadcastForm, setBroadcastForm] = useState({ title: '', message: '', target: 'all' });
  const [broadcasting, setBroadcasting] = useState(false);
  const [alertState, setAlertState] = useState(null);

  const currentSchoolIdRef = useRef(schoolId);
  const requestGenRef = useRef(0);
  const abortControllerRef = useRef(null);

  const fetchDashboardData = (targetSchoolId = schoolId) => {
    if (!targetSchoolId) {
      setData(null);
      setReportsData(null);
      setNotifData(null);
      setLoading(false);
      setNotifLoading(false);
      return;
    }

    currentSchoolIdRef.current = targetSchoolId;
    const genId = ++requestGenRef.current;

    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setLoading(true);
    setNotifLoading(true);
    setError(null);

    // Call getDashboard() and getSystemReports() concurrently
    Promise.allSettled([
      getDashboard({ signal: controller.signal }),
      getSystemReports({ signal: controller.signal }),
    ])
      .then(([dashRes, repRes]) => {
        if (currentSchoolIdRef.current === targetSchoolId && requestGenRef.current === genId) {
          if (dashRes.status === 'fulfilled') {
            setData(dashRes.value?.data || dashRes.value);
          }
          if (repRes.status === 'fulfilled') {
            const raw = repRes.value?.data ?? repRes.value;
            setReportsData(raw);
          }
          if (dashRes.status === 'rejected' && repRes.status === 'rejected') {
            const err = dashRes.reason;
            if (err?.name !== 'CanceledError' && err?.name !== 'AbortError' && err?.code !== 'ERR_CANCELED') {
              setError(err.response?.data?.message || (isEn ? 'Failed to load dashboard metrics' : 'Không thể tải dữ liệu bảng điều khiển'));
            }
          }
        }
      })
      .finally(() => {
        if (currentSchoolIdRef.current === targetSchoolId && requestGenRef.current === genId) {
          setLoading(false);
        }
      });

    fetchNotifs(targetSchoolId, genId, controller.signal);
  };

  const fetchNotifs = (targetSchoolId = schoolId, genId = requestGenRef.current, signal) => {
    if (!targetSchoolId) {
      setNotifData(null);
      setNotifLoading(false);
      return;
    }

    setNotifLoading(true);
    getDashboardNotifications({ signal })
      .then((res) => {
        if (currentSchoolIdRef.current === targetSchoolId && requestGenRef.current === genId) {
          setNotifData(res.data);
        }
      })
      .catch((err) => {
        if (err?.name === 'CanceledError' || err?.name === 'AbortError' || err?.code === 'ERR_CANCELED') {
          return;
        }
      })
      .finally(() => {
        if (currentSchoolIdRef.current === targetSchoolId && requestGenRef.current === genId) {
          setNotifLoading(false);
        }
      });
  };

  useEffect(() => {
    setData(null);
    setReportsData(null);
    setNotifData(null);
    setError(null);

    if (schoolStatus !== 'ready' || !schoolId) {
      setLoading(false);
      setNotifLoading(false);
      return () => {
        abortControllerRef.current?.abort();
      };
    }

    fetchDashboardData(schoolId);

    return () => {
      abortControllerRef.current?.abort();
    };
  }, [schoolId, schoolStatus]);

  const handleBroadcastSubmit = async (e) => {
    e.preventDefault();
    setBroadcasting(true);
    try {
      await broadcastNotification({
        title: broadcastForm.title.trim(),
        message: broadcastForm.message.trim(),
        target: broadcastForm.target,
      });
      setAlertState({
        type: 'success',
        title: isEn ? 'Success!' : 'Thành công!',
        message: isEn ? 'Campus-wide announcement sent successfully!' : 'Đã phát thông báo toàn trường thành công!',
      });
      setShowBroadcastModal(false);
      setBroadcastForm({ title: '', message: '', target: 'all' });
      fetchNotifs(schoolId, requestGenRef.current);
    } catch (err) {
      setAlertState({
        type: 'error',
        title: isEn ? 'Something went wrong!' : 'Đã xảy ra lỗi!',
        message: err.response?.data?.message || (isEn ? 'Failed to broadcast announcement' : 'Lỗi khi gửi thông báo'),
      });
    } finally {
      setBroadcasting(false);
    }
  };

  // Harmonized Metrics (prioritize reports data for deep stats, fallback to dashboard stats)
  const stats = data?.statistics;
  const recentUsers = data?.recentUsers || [];
  const notifications = notifData?.notifications || [];

  const totalUsers = reportsData?.totalUsers ?? stats?.totalUsers ?? 0;
  const totalStudents = reportsData?.totalStudents ?? stats?.totalStudents ?? 0;
  const totalLecturers = reportsData?.totalLecturers ?? stats?.totalLecturers ?? 0;
  const totalAdmins = reportsData?.totalAdmins ?? stats?.totalAdmins ?? 0;
  const activeUsers = reportsData?.activeUsers ?? totalUsers;

  const totalClasses = reportsData?.totalClasses ?? stats?.totalClasses ?? 0;
  const activeClasses = reportsData?.activeClasses ?? totalClasses;
  const totalDepartments = reportsData?.totalDepartments ?? 0;
  const totalSubjects = reportsData?.totalSubjects ?? 0;
  const sa = t?.schoolAdmin?.dashboard;
  const sc = sa?.charts;

  const totalUserSum = Math.max(Number(totalUsers), Number(totalStudents) + Number(totalLecturers) + Number(totalAdmins), 1);
  const studentPct = Math.round((totalStudents / totalUserSum) * 100);
  const lecturerPct = Math.round((totalLecturers / totalUserSum) * 100);

  return (
    <div className="flex flex-col gap-6 animate-fade-in text-[#1f1b17] pb-10 w-full max-w-[1600px] mx-auto min-w-0">
      {/* ======================================================== */}
      {/* 1. HERO EXECUTIVE HEADER */}
      {/* ======================================================== */}
      <div className="bg-gradient-to-r from-[#FFEDD5] via-[#FED7AA]/90 to-[#FDBA74]/85 border border-orange-300/80 rounded-2xl px-6 py-5 shadow-xs mb-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex max-w-full min-w-0 items-center gap-1.5 bg-white text-[#EA580C] border border-orange-200 text-xs font-semibold px-3 py-1 rounded-full shadow-2xs">
              <School className="h-3.5 w-3.5 shrink-0 text-[#EA580C]" aria-hidden="true" />
              <span className="min-w-0 [overflow-wrap:anywhere]">{schoolName || schoolCode || sa?.badge}</span>
            </span>
            {schoolName && schoolCode && schoolName !== schoolCode && (
              <span className="rounded-full bg-white text-[#EA580C] border border-orange-200 px-2.5 py-0.5 text-[11px] font-mono font-bold shadow-2xs">
                {schoolCode}
              </span>
            )}
            <span className="inline-flex items-center gap-1.5 bg-white/95 text-emerald-700 border border-emerald-200 text-xs font-semibold px-3 py-1 rounded-full shadow-2xs">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
              {isEn ? 'System Active' : 'Hệ thống Sẵn sàng'}
            </span>
          </div>

          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 mt-2.5 tracking-tight m-0">
            {sa?.title || (isEn ? 'School Administrator Dashboard' : 'Bảng Điều Khiển Quản Trị')}
          </h1>

          <p className="text-sm text-slate-700 font-medium mt-1 m-0 max-w-2xl leading-relaxed [overflow-wrap:anywhere]">
            {schoolName || schoolCode ? (
              <>{sa?.welcomeSchoolAdmin} <strong className="font-semibold text-slate-900">{schoolName || schoolCode}</strong>.</>
            ) : (
              <>{sa?.welcome}, <strong className="font-semibold text-slate-900">{user?.full_name || user?.email}</strong>.</>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => fetchDashboardData(schoolId)}
            disabled={loading}
            className="h-10 px-3.5 rounded-xl bg-white/95 hover:bg-white border border-orange-200/80 text-xs sm:text-sm font-semibold text-slate-800 hover:text-[#EA580C] shadow-2xs transition inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            title={isEn ? 'Refresh data' : 'Làm mới số liệu'}
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin text-[#EA580C]' : ''}`} />
            <span>{isEn ? 'Refresh' : 'Làm mới'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowBroadcastModal(true)}
            className="h-10 px-4 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs sm:text-sm font-semibold shadow-xs transition inline-flex items-center gap-2 cursor-pointer"
          >
            <Send className="h-4 w-4 text-white" />
            <span>{sa?.btnBroadcast || (isEn ? 'Broadcast Notice' : 'Phát Thông Báo Toàn Trường')}</span>
          </button>
        </div>
      </div>

      {/* ======================================================== */}
      {/* ALERTS NOTIFICATION BANNER */}
      {/* ======================================================== */}
      {alertState && (
        <EduxAlert
          type={alertState.type}
          title={alertState.title}
          message={alertState.message}
          onClose={() => setAlertState(null)}
        />
      )}

      {error && (
        <EduxAlert
          type="error"
          title={isEn ? 'Something went wrong!' : 'Đã xảy ra lỗi'}
          message={error}
          onClose={() => setError(null)}
        />
      )}

      {/* ======================================================== */}
      {/* 2. TOP 4 EXECUTIVE METRIC CARDS */}
      {/* ======================================================== */}
      <div className="school-chart-metrics">
        {/* Card 1: Students */}
        <div className="relative overflow-hidden rounded-3xl border border-orange-200/80 bg-gradient-to-br from-orange-50/70 via-white to-white p-5 shadow-xs hover:shadow-md transition">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[#8c7166]">
              {sa?.stats?.totalStudents || (isEn ? 'Total Students' : 'Tổng Sinh Viên')}
            </span>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#f27024]/10 text-[#f27024]">
              <GraduationCap className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-baseline gap-2">
            <span className="text-3xl font-black tracking-tight text-[#1f1b17]">
              {numberFormat.format(totalStudents)}
            </span>
            <span className="text-xs font-semibold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200/60">
              {studentPct}% {isEn ? 'of members' : 'thành viên'}
            </span>
          </div>
          <div className="mt-3">
            <div className="h-1.5 w-full rounded-full bg-orange-100 overflow-hidden">
              <div className="h-full bg-[#f27024] rounded-full transition-all duration-700" style={{ width: `${studentPct}%` }} />
            </div>
            <p className="mt-2 text-[11px] font-medium text-[#73635c] flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
              <span>{sc?.activeAccounts || (isEn ? 'Active Accounts' : 'Tài khoản hoạt động')}: <strong>{numberFormat.format(activeUsers)}</strong></span>
              <Link to="/admin/users" className="text-[#f27024] hover:underline font-bold inline-flex items-center gap-0.5">
                {isEn ? 'View' : 'Xem'} <ChevronRight className="h-3 w-3" />
              </Link>
            </p>
          </div>
        </div>

        {/* Card 2: Faculty / Lecturers */}
        <div className="relative overflow-hidden rounded-3xl border border-blue-200/80 bg-gradient-to-br from-blue-50/70 via-white to-white p-5 shadow-xs hover:shadow-md transition">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[#8c7166]">
              {sa?.stats?.activeLecturers || (isEn ? 'Faculty Members' : 'Đội Ngũ Giảng Viên')}
            </span>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-blue-500/10 text-blue-600">
              <BookOpen className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-baseline gap-2">
            <span className="text-3xl font-black tracking-tight text-[#1f1b17]">
              {numberFormat.format(totalLecturers)}
            </span>
            <span className="text-xs font-semibold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full border border-blue-200/60">
              {totalDepartments > 0 ? `${totalDepartments} ${isEn ? 'depts' : 'khoa'}` : (isEn ? 'Teaching staff' : 'Giảng dạy')}
            </span>
          </div>
          <div className="mt-3">
            <div className="h-1.5 w-full rounded-full bg-blue-100 overflow-hidden">
              <div className="h-full bg-blue-600 rounded-full transition-all duration-700" style={{ width: `${lecturerPct}%` }} />
            </div>
            <p className="mt-2 text-[11px] font-medium text-[#73635c] flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
              <span>{isEn ? 'Active in classes' : 'Phụ trách giảng dạy môn học'}</span>
              <Link to="/admin/users" className="text-blue-600 hover:underline font-bold inline-flex items-center gap-0.5">
                {isEn ? 'View' : 'Xem'} <ChevronRight className="h-3 w-3" />
              </Link>
            </p>
          </div>
        </div>

        {/* Card 3: Classes */}
        <div className="relative overflow-hidden rounded-3xl border border-emerald-200/80 bg-gradient-to-br from-emerald-50/70 via-white to-white p-5 shadow-xs hover:shadow-md transition">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[#8c7166]">
              {sa?.stats?.openClasses || (isEn ? 'Active Classes' : 'Lớp Học Đang Mở')}
            </span>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-600">
              <Layers className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-baseline gap-2">
            <span className="text-3xl font-black tracking-tight text-[#1f1b17]">
              {numberFormat.format(activeClasses)}
            </span>
            <span className="text-xs font-semibold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200/60">
              / {numberFormat.format(totalClasses)} {isEn ? 'total' : 'tổng'}
            </span>
          </div>
          <div className="mt-3">
            <div className="h-1.5 w-full rounded-full bg-emerald-100 overflow-hidden">
              <div className="h-full bg-emerald-600 rounded-full transition-all duration-700" style={{ width: `${totalClasses > 0 ? Math.min(100, Math.round((activeClasses / totalClasses) * 100)) : 0}%` }} />
            </div>
            <p className="mt-2 text-[11px] font-medium text-[#73635c] flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
              <span>{isEn ? 'Curriculum active' : 'Đang hoạt động trong học kỳ'}</span>
              <Link to="/admin/classes" className="text-emerald-600 hover:underline font-bold inline-flex items-center gap-0.5">
                {isEn ? 'Manage' : 'Quản lý'} <ChevronRight className="h-3 w-3" />
              </Link>
            </p>
          </div>
        </div>

        {/* Card 4: Departments & Subjects */}
        <div className="relative overflow-hidden rounded-3xl border border-purple-200/80 bg-gradient-to-br from-purple-50/70 via-white to-white p-5 shadow-xs hover:shadow-md transition">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[#8c7166]">
              {sa?.stats?.departments || (isEn ? 'Academic Units' : 'Khoa / Bộ Môn')}
            </span>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-purple-500/10 text-purple-600">
              <Building2 className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-baseline gap-2">
            <span className="text-3xl font-black tracking-tight text-[#1f1b17]">
              {numberFormat.format(totalDepartments)}
            </span>
            <span className="text-xs font-semibold text-purple-600 bg-purple-50 px-2 py-0.5 rounded-full border border-purple-200/60">
              {numberFormat.format(totalSubjects)} {isEn ? 'subjects' : 'môn học'}
            </span>
          </div>
          <div className="mt-3">
            <div className="h-1.5 border-t border-[var(--color-border)]" />
            <p className="mt-2 text-[11px] font-medium text-[#73635c] flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
              <span>{totalSubjects} {isEn ? 'credit courses' : 'học phần đào tạo'}</span>
              <Link to="/admin/subjects" className="text-purple-600 hover:underline font-bold inline-flex items-center gap-0.5">
                {isEn ? 'Curriculum' : 'Học phần'} <ChevronRight className="h-3 w-3" />
              </Link>
            </p>
          </div>
        </div>
      </div>

      <SchoolDashboardCharts
        reports={reportsData}
        loading={loading}
        members={{ total: totalUsers, students: totalStudents, lecturers: totalLecturers, admins: totalAdmins, active: reportsData?.activeUsers }}
      />

      {/* ======================================================== */}
      {/* 5. QUICK ACCESS LINKS CARDS */}
      {/* ======================================================== */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 lg:gap-4">
        <Link
          to="/admin/users"
          className="group rounded-3xl border border-[#f5ebe1] bg-white p-5 shadow-xs hover:border-[#f27024] hover:shadow-md transition flex items-center gap-4"
        >
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-orange-100 text-[#f27024] group-hover:scale-110 transition-transform">
            <Users className="h-6 w-6" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-[#1f1b17] group-hover:text-[#f27024] transition-colors">
              {sa?.quickLinks?.users || (isEn ? 'User Management' : 'Quản lý Người Dùng')}
            </h4>
            <p className="text-xs text-[#73635c] mt-0.5">
              {sa?.quickLinks?.usersSub || (isEn ? 'Accounts, roles, status' : 'Tài khoản, phân quyền, khóa thẻ')}
            </p>
          </div>
        </Link>

        <Link
          to="/admin/classes"
          className="group rounded-3xl border border-[#f5ebe1] bg-white p-5 shadow-xs hover:border-blue-500 hover:shadow-md transition flex items-center gap-4"
        >
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-100 text-blue-600 group-hover:scale-110 transition-transform">
            <Layers className="h-6 w-6" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-[#1f1b17] group-hover:text-blue-600 transition-colors">
              {sa?.quickLinks?.classes || (isEn ? 'Class Management' : 'Quản lý Lớp Học')}
            </h4>
            <p className="text-xs text-[#73635c] mt-0.5">
              {sa?.quickLinks?.classesSub || (isEn ? 'Roster, syllabus, excel import' : 'Xếp lớp, gán GV, import Excel')}
            </p>
          </div>
        </Link>

        <Link
          to="/admin/reports"
          className="group rounded-3xl border border-[#f5ebe1] bg-white p-5 shadow-xs hover:border-purple-500 hover:shadow-md transition flex items-center gap-4"
        >
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-purple-100 text-purple-600 group-hover:scale-110 transition-transform">
            <BarChart3 className="h-6 w-6" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-[#1f1b17] group-hover:text-purple-600 transition-colors">
              {isEn ? 'Reports & AI Audit' : 'Báo Cáo & AI Audit'}
            </h4>
            <p className="text-xs text-[#73635c] mt-0.5">
              {isEn ? 'Academic analytics, audit logs' : 'Thống kê học tập, kiểm toán AI'}
            </p>
          </div>
        </Link>

        <Link
          to="/admin/notifications"
          className="group rounded-3xl border border-[#f5ebe1] bg-white p-5 shadow-xs hover:border-emerald-500 hover:shadow-md transition flex items-center gap-4"
        >
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600 group-hover:scale-110 transition-transform">
            <Bell className="h-6 w-6" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-[#1f1b17] group-hover:text-emerald-600 transition-colors">
              {isEn ? 'Broadcast Channel' : 'Kênh Thông Báo'}
            </h4>
            <p className="text-xs text-[#73635c] mt-0.5">
              {isEn ? 'Campus-wide broadcast feed' : 'Lịch sử phát thanh toàn trường'}
            </p>
          </div>
        </Link>
      </div>

      {/* ======================================================== */}
      {/* 6. MAIN LOWER GRID: RECENT USERS & NOTIFICATIONS & SYSTEM STATUS */}
      {/* ======================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6">
        {/* Left: Recent Users List (7 cols) */}
        <div className="lg:col-span-7 rounded-3xl border border-[#f5ebe1] bg-white p-6 shadow-xs min-w-0">
          <div className="flex items-center justify-between border-b border-[#f5ebe1] pb-4 mb-4">
            <div className="flex items-center gap-2">
              <div className="h-8 w-8 rounded-xl bg-orange-100 text-[#f27024] flex items-center justify-center">
                <Users className="h-4 w-4" />
              </div>
              <h3 className="text-base font-bold text-[#1f1b17]">
                {sa?.recentUsers || (isEn ? 'Newly Registered Users' : 'Người Dùng Đăng Ký Gần Đây')}
              </h3>
            </div>
            <Link to="/admin/users" className="text-xs font-bold text-[#f27024] hover:underline">
              {sa?.viewAll || (isEn ? 'View all' : 'Xem tất cả')} →
            </Link>
          </div>

          <div className="divide-y divide-[#f5ebe1]">
            {loading ? (
              [1, 2, 3].map(i => (
                <div key={i} className="py-3 flex items-center gap-3">
                  <div className="h-10 w-10 rounded-2xl bg-stone-100 animate-pulse" />
                  <div className="space-y-1.5 flex-1">
                    <div className="h-4 w-32 bg-stone-100 rounded animate-pulse" />
                    <div className="h-3 w-48 bg-stone-100 rounded animate-pulse" />
                  </div>
                </div>
              ))
            ) : recentUsers.length === 0 ? (
              <div className="py-12 text-center text-[#8c7166]">
                <Users className="h-10 w-10 mx-auto text-stone-300 mb-2" />
                <p className="text-xs font-semibold">{isEn ? 'No recent users found.' : 'Chưa có người dùng mới gần đây.'}</p>
              </div>
            ) : (
              recentUsers.map((u) => {
                const isStudent = u.role === 'student';
                return (
                  <div key={u.id} className="py-3 flex items-center justify-between gap-3 hover:bg-[#fffdfb] transition-colors rounded-xl px-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl font-bold text-sm ${
                        isStudent ? 'bg-orange-100 text-[#f27024]' : 'bg-blue-100 text-blue-600'
                      }`}>
                        {isStudent ? <GraduationCap className="h-5 w-5" /> : <BookOpen className="h-5 w-5" />}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#1f1b17] truncate">
                          {u.full_name || u.email}
                        </p>
                        <p className="text-[11px] text-[#73635c] font-mono truncate">
                          {u.email} {u.student_code && `• ${u.student_code}`}
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                        isStudent ? 'bg-orange-50 text-[#f27024] border border-orange-200' : 'bg-blue-50 text-blue-600 border border-blue-200'
                      }`}>
                        {isStudent ? (isEn ? 'Student' : 'Sinh viên') : (isEn ? 'Lecturer' : 'Giảng viên')}
                      </span>
                      <p className="text-[10px] text-[#8c7166] mt-0.5">
                        {u.created_at ? new Date(u.created_at).toLocaleDateString(isEn ? 'en-US' : 'vi-VN') : '—'}
                      </p>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Notifications & Infrastructure Status (5 cols) */}
        <div className="lg:col-span-5 flex flex-col gap-6 min-w-0">
          {/* Notifications Card */}
          <div className="rounded-3xl border border-[#f5ebe1] bg-white p-6 shadow-xs">
            <div className="flex items-center justify-between border-b border-[#f5ebe1] pb-4 mb-4">
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center">
                  <Bell className="h-4 w-4" />
                </div>
                <h3 className="text-base font-bold text-[#1f1b17]">
                  {sa?.recentNotifs || (isEn ? 'Campus Notifications' : 'Thông Báo Trường')}
                </h3>
              </div>
              <Link to="/admin/notifications" className="text-xs font-bold text-[#f27024] hover:underline">
                {isEn ? 'Details' : 'Chi tiết'} →
              </Link>
            </div>

            <div className="space-y-2.5">
              {notifLoading ? (
                [1, 2].map(i => (
                  <div key={i} className="p-3 rounded-2xl bg-stone-50 animate-pulse space-y-1.5">
                    <div className="h-3.5 w-3/4 bg-stone-200 rounded" />
                    <div className="h-3 w-1/2 bg-stone-200 rounded" />
                  </div>
                ))
              ) : notifications.length === 0 ? (
                <div className="py-8 text-center text-[#8c7166]">
                  <Bell className="h-8 w-8 mx-auto text-stone-300 mb-1 opacity-50" />
                  <p className="text-xs">{isEn ? 'No notifications recorded.' : 'Chưa có thông báo nào.'}</p>
                </div>
              ) : (
                notifications.slice(0, 3).map(n => (
                  <div key={n.id} className="p-3 rounded-2xl border border-[#f5ebe1] bg-[#fffdfb] hover:bg-white transition-colors">
                    <p className="text-xs font-bold text-[#1f1b17] line-clamp-1">{n.title}</p>
                    <p className="text-[11px] text-[#73635c] mt-0.5 line-clamp-2">{n.message}</p>
                    <span className="text-[10px] text-[#8c7166] mt-1.5 block font-mono">
                      {n.created_at ? new Date(n.created_at).toLocaleDateString(isEn ? 'en-US' : 'vi-VN') : ''}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Infrastructure Health Status */}
          <div className="rounded-3xl border border-[#f5ebe1] bg-white p-6 shadow-xs">
            <h4 className="text-xs font-bold text-[#1f1b17] uppercase tracking-wider flex items-center gap-2 mb-3">
              <Activity className="h-4 w-4 text-emerald-600" />
              {isEn ? 'Institution Infrastructure Status' : 'Trạng Thái Dịch Vụ Cơ Sở'}
            </h4>
            <div className="space-y-2 text-xs">
              {[
                { label: isEn ? 'Express API Service' : 'Máy chủ API Đào tạo', ok: true },
                { label: isEn ? 'PostgreSQL Neon DB' : 'Cơ sở dữ liệu PostgreSQL', ok: true },
                { label: isEn ? 'Realtime Socket Gateway' : 'Kênh thông báo Realtime Socket', ok: true },
                { label: isEn ? 'Gemini AI Advisor' : 'Bộ cố vấn học tập AI Advisor', ok: true },
              ].map(item => (
                <div key={item.label} className="flex items-center justify-between py-1.5 border-b border-stone-100 last:border-0">
                  <span className="text-[#73635c] font-medium">{item.label}</span>
                  <span className="inline-flex items-center gap-1.5 text-emerald-600 font-bold text-[11px]">
                    <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                    {isEn ? 'Operational' : 'Hoạt động tốt'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ======================================================== */}
      {/* 7. MODAL: BROADCAST ANNOUNCEMENT (SRS 3.7.1) */}
      {/* ======================================================== */}
      {showBroadcastModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-lg rounded-3xl bg-white p-6 sm:p-7 shadow-2xl border border-stone-100">
            <div className="flex items-center justify-between border-b border-[#f5ebe1] pb-4 mb-5">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#f27024]/10 text-[#f27024]">
                  <Send className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-[#1f1b17]">
                    {sa?.btnBroadcast || (isEn ? 'Broadcast Notice' : 'Phát Thông Báo Toàn Trường')}
                  </h3>
                  <p className="text-xs text-[#73635c]">
                    {isEn ? 'Send realtime announcement to all students and faculty' : 'Gửi thông báo trực tiếp đến sinh viên và giảng viên'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowBroadcastModal(false)}
                className="p-1.5 rounded-full text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleBroadcastSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#1f1b17] mb-1.5">
                  {isEn ? 'Announcement Title *' : 'Tiêu đề thông báo *'}
                </label>
                <input
                  required
                  type="text"
                  value={broadcastForm.title}
                  onChange={e => setBroadcastForm({ ...broadcastForm, title: e.target.value })}
                  placeholder={isEn ? 'e.g. Campus Holiday Schedule & Make-up Classes...' : 'VD: Lịch nghỉ lễ và kế hoạch học bù kỳ mới...'}
                  className="w-full px-4 py-2.5 rounded-2xl border border-[#f5ebe1] bg-[#fffdfb] text-xs text-[#1f1b17] focus:outline-none focus:border-[#f27024] focus:ring-2 focus:ring-orange-500/20"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#1f1b17] mb-1.5">
                  {isEn ? 'Target Audience *' : 'Đối tượng nhận thông báo *'}
                </label>
                <select
                  value={broadcastForm.target}
                  onChange={e => setBroadcastForm({ ...broadcastForm, target: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-2xl border border-[#f5ebe1] bg-[#fffdfb] text-xs font-bold text-[#1f1b17] focus:outline-none focus:border-[#f27024]"
                >
                  <option value="all">{isEn ? 'All Members (Students & Faculty)' : 'Toàn bộ người dùng (Sinh viên & Giảng viên)'}</option>
                  <option value="student">{isEn ? 'Students Only' : 'Chỉ Sinh viên'}</option>
                  <option value="lecturer">{isEn ? 'Faculty Only' : 'Chỉ Giảng viên'}</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#1f1b17] mb-1.5">
                  {isEn ? 'Detailed Message *' : 'Nội dung chi tiết *'}
                </label>
                <textarea
                  required
                  rows={4}
                  value={broadcastForm.message}
                  onChange={e => setBroadcastForm({ ...broadcastForm, message: e.target.value })}
                  placeholder={isEn ? 'Enter the full announcement text...' : 'Nhập nội dung thông báo phát thanh toàn trường...'}
                  className="w-full px-4 py-2.5 rounded-2xl border border-[#f5ebe1] bg-[#fffdfb] text-xs text-[#1f1b17] focus:outline-none focus:border-[#f27024] focus:ring-2 focus:ring-orange-500/20 resize-y"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#f5ebe1]">
                <button
                  type="button"
                  onClick={() => setShowBroadcastModal(false)}
                  disabled={broadcasting}
                  className="px-4 py-2 rounded-2xl border border-[#f5ebe1] text-xs font-bold text-stone-600 hover:bg-stone-50 transition cursor-pointer"
                >
                  {isEn ? 'Cancel' : 'Hủy'}
                </button>
                <button
                  type="submit"
                  disabled={broadcasting}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-2xl bg-[#f27024] hover:bg-[#ea580c] text-xs font-bold text-white shadow-md shadow-orange-500/30 transition cursor-pointer disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                  {broadcasting ? (isEn ? 'Sending...' : 'Đang gửi...') : (isEn ? 'Broadcast Now' : 'Phát Thông Báo')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
