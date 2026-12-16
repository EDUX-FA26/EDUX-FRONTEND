import React, { useEffect, useState } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useSchool } from '../contexts/SchoolContext';
import { useSocket } from '../contexts/SocketContext';
import { useLanguage } from '../contexts/LanguageContext';
import { ROLES } from '../config/constants';
import { getSemesterCalendar } from '../services/semester.service';
import SettingsToggle from '../components/common/SettingsToggle';
import '../pages/admin/SchoolAdminResponsive.css';
import PlatformAdminMenuItem from
  '../components/platform/PlatformAdminMenuItem';
import { FiChevronDown, FiGrid, FiLogOut, FiMenu, FiSearch } from 'react-icons/fi';
import { Bell, Flame, LibraryBig, BookMarked, Sparkles, MessagesSquare, Headphones } from 'lucide-react';
import AIChatBox from '../components/student/AIChatBox';
import { getUnreadNotifications, getNotifications, markAsRead, markAllAsRead } from '../services/notification.service';

// Nav config theo role
const NAV_BY_ROLE = {
  [ROLES.STUDENT]: [
    { id: 'dashboard', icon: FiGrid, path: '/student/dashboard', key: 'overview' },
    {
      id: 'focus-room',
      icon: Headphones,
      path: '/student/focus',
      key: 'focusRoom',
      label: 'Phòng học tập trung',
    },
    {
      id: 'study-plan',
      icon: Sparkles,
      path: '/student/study-plan',
      key: 'studyPlan',
      label: 'Học tập cá nhân',
    },
    {
      id: 'classes',
      icon: LibraryBig,
      path: '/student/classes',
      key: 'classes',
      label: 'Lớp học',
    },
    { id: 'streak', icon: Flame, path: '/student/streak', key: 'streak' },
    { id: 'flashcards', icon: BookMarked, path: '/student/flashcards', key: 'flashcards' },
    { id: 'forum', icon: MessagesSquare, path: '/student/forum', key: 'forum', label: 'Diễn đàn' },
  ],

  [ROLES.LECTURER]: [
    { id: 'dashboard', icon: FiGrid, path: '/lecturer/dashboard', key: 'overview' },
    { id: 'flashcards', icon: BookMarked, path: '/lecturer/flashcards', key: 'flashcards' },
    { id: 'classes', icon: LibraryBig, path: '/lecturer/classes', key: 'classes', label: 'Lớp học' },
    { id: 'forum', icon: MessagesSquare, path: '/lecturer/forum', key: 'forum', label: 'Diễn đàn' },
  ],

  [ROLES.ADMIN]: [
    { id: 'dashboard', icon: 'dashboard', path: '/admin/dashboard', key: 'overview', label: 'Tổng quan' },
    { id: 'users', icon: 'group', path: '/admin/users', key: 'users', label: 'Người dùng' },
    { id: 'classes', icon: 'school', path: '/admin/classes', key: 'classes', label: 'Lớp học' },
    { id: 'reports', icon: 'bar_chart', path: '/admin/reports', key: 'reports', label: 'Báo cáo' },
    { id: 'notifications', icon: 'campaign', path: '/admin/notifications', key: 'notifications', label: 'Tạo thông báo' },
    { id: 'semesters', icon: 'calendar_month', path: '/admin/semesters', key: 'semesters', label: 'Học kỳ' },
    { id: 'subjects', icon: 'menu_book', path: '/admin/subjects', key: 'subjects', label: 'Môn học' },
    { id: 'school-profile', icon: 'account_balance', path: '/admin/profile', key: 'schoolProfile', label: 'Hồ sơ trường' },
  ],
};


export default function DashboardLayout() {
  const { user, logout } = useAuth();

  const {
    schoolRole,
    currentSchool,
    status: schoolStatus,
  } = useSchool();

  const { t, lang } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();

  // ========================================
  // MULTI-TENANT ROLE RESOLUTION
  // ========================================

  // School Membership is the source of truth.
  // Never fall back to user.role (Legacy).

  const effectiveRole =
    schoolRole === "school_admin"
      ? ROLES.ADMIN
      : schoolRole === "lecturer"
        ? ROLES.LECTURER
        : schoolRole === "student"
          ? ROLES.STUDENT
          : null;

  const schoolName =
    currentSchool?.schoolName ||
    currentSchool?.name ||
    "EDUX";


  const isGradePage = location.pathname.includes('/grade');
  const isFocusRoom = location.pathname.startsWith('/student/focus');
  const isStudentAssignment = location.pathname.startsWith('/student/assignments');
  const isClassesPage = location.pathname.startsWith('/lecturer/classes') || location.pathname.startsWith('/student/classes');
  const isClassesLockedPage = /^\/(lecturer|student)\/classes(?:\/[^/]+)?\/?$/.test(location.pathname);
  const isLecturerAssignmentDetail = /^\/lecturer\/assignments\/[^/]+\/?$/.test(location.pathname);
  const isStudyPlan = location.pathname.startsWith('/student/study-plan');
  const isStudentStreak = location.pathname === '/student/streak' || location.pathname.startsWith('/student/streak');
  const isLecturerDashboard = location.pathname === '/lecturer/dashboard' || location.pathname.startsWith('/lecturer/dashboard');
  const isAdminDashboard = location.pathname === '/admin/dashboard' || location.pathname.startsWith('/admin/dashboard');
  const isAdminUsers = location.pathname === '/admin/users' || location.pathname.startsWith('/admin/users');
  const isAdminClasses = location.pathname === '/admin/classes' || location.pathname.startsWith('/admin/classes');
  const isAdminNotifications = location.pathname === '/admin/notifications' || location.pathname.startsWith('/admin/notifications');
  const isAdminSemesters = location.pathname === '/admin/semesters' || location.pathname.startsWith('/admin/semesters');
  const isAdminSubjects = location.pathname === '/admin/subjects' || location.pathname.startsWith('/admin/subjects');
  const isAdminReports = location.pathname === '/admin/reports' || location.pathname.startsWith('/admin/reports');
  const isAdminProfile =
    location.pathname === '/admin/profile' ||
    location.pathname.startsWith('/admin/profile') ||
    location.pathname.startsWith('/admin/school-profile') ||
    location.pathname.startsWith('/admin/school-settings');
  const isStudentFlashcardsStudy =
    /^\/student\/flashcards\/[^/]+\/study\/?$/.test(location.pathname);
  const isStudentFlashcardsTest =
    /^\/student\/flashcards\/[^/]+\/test\/?$/.test(location.pathname) ||
    /^\/student\/flashcards\/tests\/[^/]+\/?$/.test(location.pathname);
  const isStudentFlashcardsPage =
    location.pathname === '/student/flashcards' ||
    location.pathname.startsWith('/student/flashcards/subject') ||
    location.pathname === '/lecturer/flashcards' ||
    location.pathname.startsWith('/lecturer/flashcards/subject') ||
    isStudentFlashcardsStudy ||
    isStudentFlashcardsTest;

  const [showUserMenu, setShowUserMenu] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [headerSearch, setHeaderSearch] = useState('');
  const [semesterCalendar, setSemesterCalendar] = useState(null);
  const activeSchoolId = currentSchool?.schoolId ?? currentSchool?.id;
  const { socket } = useSocket() || {};
  const [showNotifications, setShowNotifications] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const campusRestricted = effectiveRole === ROLES.ADMIN && currentSchool?.academicAccess === false;


  useEffect(() => {
    let cancelled = false;
    let request = 0;
    if (!user?.id || schoolStatus !== 'ready' || !activeSchoolId || campusRestricted) return;
    const fetchCalendar = async () => {
      const version = ++request;
      try {
        const calendar = await getSemesterCalendar();
        if (!cancelled && version === request) setSemesterCalendar({ schoolId: activeSchoolId, ...calendar });
      } catch {
        if (!cancelled && version === request) setSemesterCalendar({ schoolId: activeSchoolId, failed: true });
      }
    };
    fetchCalendar();
    const interval = window.setInterval(fetchCalendar, 60_000);
    window.addEventListener('focus', fetchCalendar);
    window.addEventListener('edux:semester-updated', fetchCalendar);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
      window.removeEventListener('focus', fetchCalendar);
      window.removeEventListener('edux:semester-updated', fetchCalendar);
    };
  }, [user?.id, schoolStatus, activeSchoolId, campusRestricted]);

  const visibleCalendar = schoolStatus === 'ready' && semesterCalendar?.schoolId === activeSchoolId ? semesterCalendar : null;
  const headerTerm = visibleCalendar?.current || visibleCalendar?.upcoming;
  let semesterLabel = lang === 'en' ? 'Loading semester…' : 'Đang tải học kỳ…';
  if (visibleCalendar?.failed) semesterLabel = lang === 'en' ? 'Semester unavailable' : 'Chưa tải được học kỳ';
  else if (headerTerm) semesterLabel = visibleCalendar.current ? headerTerm.code : (lang === 'en' ? `Upcoming ${headerTerm.code}` : `Sắp tới ${headerTerm.code}`);
  else if (visibleCalendar) semesterLabel = lang === 'en' ? 'No current semester' : 'Chưa có học kỳ hiện tại';


  const navItems = (NAV_BY_ROLE[effectiveRole] || []).filter((item) => !campusRestricted || item.path === "/admin/profile");
  const activeId = navItems.find((item) =>
    location.pathname.startsWith(item.path)
  )?.id;

  // Tự động thu gọn sidebar khi vào phòng học tập trung
  useEffect(() => {
    if (isFocusRoom) {
      setSidebarCollapsed(true);
    }
  }, [isFocusRoom]);

  const handleLogout = async () => {
    setShowUserMenu(false);
    await logout();
    navigate('/login', { replace: true });
  };

  const initials = user?.full_name
    ? user.full_name.split(' ').slice(-1)[0][0].toUpperCase()
    : (user?.email?.[0] || 'U').toUpperCase();


  const roleLabel = effectiveRole
    ? (
      t?.role?.[effectiveRole] ||
      (
        effectiveRole === ROLES.ADMIN
          ? "Quản trị trường"
          : effectiveRole === ROLES.LECTURER
            ? "Giảng viên"
            : "Sinh viên"
      )
    )
    : "";

  const searchPath = effectiveRole
    ? `/${effectiveRole}/search`
    : "/";

  const loadNotifications = async (unreadOnly = false) => {
    try {
      const result = unreadOnly
        ? await getUnreadNotifications({ page: 1, limit: 8 })
        : await getNotifications({ page: 1, limit: 8 });
      const items = result.data || [];
      if (unreadOnly) setUnreadCount(result.unread_count ?? items.length);
      else setNotifications(items);
    } catch (_) { /* Header notifications are non-blocking. */ }
  };

  const showSchoolBell = !campusRestricted || Boolean(currentSchool?.approvedCampus);
  useEffect(() => {
    if (!showSchoolBell || !user?.id || !activeSchoolId || schoolStatus !== 'ready') return;
    const refresh = () => {
      loadNotifications(true);
      if (showNotifications) loadNotifications();
    };
    const onNotification = (item) => {
      if (item.notification_scope === 'school' && item.school_id === activeSchoolId) refresh();
    };
    refresh();
    const timer = window.setInterval(refresh, 30000);
    socket?.on('new_notification', onNotification);
    return () => {
      window.clearInterval(timer);
      socket?.off('new_notification', onNotification);
    };
  }, [user?.id, activeSchoolId, schoolStatus, showSchoolBell, showNotifications, socket]);

  const toggleNotifications = async () => {
    const next = !showNotifications;
    setShowNotifications(next);
    if (next) await loadNotifications(false);
  };

  const handleNotificationClick = async (notification) => {
    if (!notification.is_read) {
      await markAsRead(notification.id).catch(() => {});
      setNotifications((items) => items.map((item) => item.id === notification.id ? { ...item, is_read: true } : item));
      setUnreadCount((count) => Math.max(0, count - 1));
    }
    if (activeSchoolId === notification.school_id && ['campus_support_reply', 'campus_plan_proposal'].includes(notification.related_entity_type)) {
      navigate(notification.related_entity_type === 'campus_support_reply' ? '/admin/profile#campus-support' : '/admin/profile');
      setShowNotifications(false);
      return;
    }
    if (notification.related_entity_type === 'forum_post' && notification.related_entity_id) {
      navigate(`/${user.role}/forum`);
      setShowNotifications(false);
    }
  };

  useEffect(() => {
    if (location.pathname === searchPath) {
      setHeaderSearch(new URLSearchParams(location.search).get('q') || '');
    }
  }, [location.pathname, location.search, searchPath]);

  const handleHeaderSearch = (event) => {
    event.preventDefault();

    const query = headerSearch.trim();

    navigate(
      query
        ? `${searchPath}?q=${encodeURIComponent(query)}`
        : searchPath
    );
  };

  return (
    <div
      className={`dashboard-layout${sidebarCollapsed ? ' dashboard-layout--collapsed' : ''
        }${isGradePage ? ' dashboard-layout--grade' : ''}`}
    >
      {/* Mobile sidebar backdrop */}
      {mobileSidebarOpen && (
        <button
          className="dashboard-sidebar-backdrop"
          type="button"
          aria-label="Close navigation"
          onClick={() => setMobileSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <nav
        id="dashboard-sidebar"
        className={`dashboard-sidebar${sidebarCollapsed ? ' dashboard-sidebar--collapsed' : ''
          }${mobileSidebarOpen ? ' dashboard-sidebar--mobile-open' : ''
          }`}
        aria-label={t?.layout?.navigation || 'Main navigation'}
      >
        <div className="dashboard-sidebar__section-label">
          {campusRestricted
            ? (lang === 'vi' ? 'THIẾT LẬP CƠ SỞ' : 'CAMPUS SETUP')
            : (lang === 'vi' ? 'KHÔNG GIAN HỌC TẬP' : 'LEARNING SPACE')}
        </div>

        <div className="dashboard-sidebar__items">
          {navItems.map((item) => {
            const isActive = activeId === item.id;
            const label = t?.nav?.[item.key] || item.label || item.key;
            const Icon = item.icon;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  navigate(item.path);
                  setMobileSidebarOpen(false);
                }}
                className={`dashboard-sidebar__item${isActive ? ' dashboard-sidebar__item--active' : ''
                  }`}
                title={sidebarCollapsed ? label : undefined}
                aria-label={label}
                aria-current={isActive ? 'page' : undefined}
              >
                {typeof item.icon === 'string' ? (
                  <span
                    className="material-symbols-outlined"
                    aria-hidden="true"
                  >
                    {item.icon}
                  </span>
                ) : (
                  <Icon aria-hidden="true" />
                )}

                <span className="dashboard-sidebar__item-label">
                  {label}
                </span>
              </button>
            );
          })}
        </div>


        <div
          className="dashboard-sidebar__footer"
          title={schoolName}
        >
          {schoolName}
        </div>
      </nav>

      {/* Main layout */}
      <div className="dashboard-layout__main">
        {/* Header */}
        <header className="dashboard-header">
          <div className="dashboard-header__inner">
            {/* Menu toggle */}
            <button
              className="dashboard-header__menu"
              type="button"
              onClick={() => {
                if (window.matchMedia('(max-width: 1023px)').matches) {
                  setMobileSidebarOpen((prev) => !prev);
                } else {
                  setSidebarCollapsed((collapsed) => !collapsed);
                }
              }}
              aria-label={
                mobileSidebarOpen
                  ? 'Close navigation'
                  : sidebarCollapsed
                    ? 'Expand navigation'
                    : 'Collapse navigation'
              }
              aria-controls="dashboard-sidebar"
              aria-expanded={
                window.matchMedia('(max-width: 1023px)').matches
                  ? mobileSidebarOpen
                  : !sidebarCollapsed
              }
              title={
                window.matchMedia('(max-width: 1023px)').matches
                  ? 'Open navigation'
                  : sidebarCollapsed
                    ? 'Expand sidebar'
                    : 'Collapse sidebar'
              }
            >
              <FiMenu aria-hidden="true" />
            </button>

            <div className="dashboard-header__content">
              <div
                className="dashboard-header__row"
                style={{
                  maxWidth: '1600px',
                  margin: '0 auto',
                  padding: '0 24px',
                  height: '64px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                }}
              >
                {/* Logo + Semester */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px',
                    flexShrink: 0,
                  }}
                >
                  <button
                    onClick={() =>
                      navigate(
                        NAV_BY_ROLE[effectiveRole]?.[0]?.path || '/'
                      )
                    }
                    aria-label="EDUX home"
                    className="dashboard-header__brand"
                    style={{
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px',
                      padding: 0,
                    }}
                  >
                    <div
                      style={{
                        background: 'var(--color-primary)',
                        color: 'white',
                        fontWeight: 800,
                        fontSize: '1.125rem',
                        fontFamily: 'var(--font-mono)',
                        padding: '4px 14px',
                        borderRadius: '8px',
                        letterSpacing: '2px',
                      }}
                    >
                      EDUX
                    </div>
                  </button>

                  {/* Semester badge */}
                  <div
                    aria-live="polite"
                    title={headerTerm?.name ? `${semesterLabel} · ${headerTerm.name}` : semesterLabel}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '4px 12px',
                      borderRadius: '9999px',
                      background: '#f6ece6',
                      border: '1px solid rgba(224,192,178,0.4)',
                      color: 'var(--color-primary-dark)',
                      fontSize: '0.6875rem',
                      fontWeight: 700,
                      whiteSpace: 'nowrap',
                      minWidth: 0,
                      maxWidth: 'min(10rem, 26vw)',
                    }}
                  >
                    <span
                      style={{
                        width: '6px',
                        height: '6px',
                        borderRadius: '50%',
                        background: 'var(--color-primary)',
                        display: 'inline-block',
                        flexShrink: 0,
                      }}
                    />
                    <span className="truncate">{campusRestricted
                      ? (lang === "en" ? "Limited access" : "Truy cập giới hạn")
                      : semesterLabel}</span>
                  </div>
                </div>

                {/* Global search */}
                {!campusRestricted && <form
                  className="dashboard-header-search flex-1 max-w-md lg:max-w-lg min-w-0"
                  role="search"
                  onSubmit={handleHeaderSearch}
                >
                  <FiSearch
                    className="dashboard-header-search__icon"
                    aria-hidden="true"
                  />

                  <label
                    className="sr-only"
                    htmlFor="dashboard-global-search"
                  >
                    {t?.nav?.search || 'Tìm kiếm'}
                  </label>

                  <input
                    id="dashboard-global-search"
                    className="dashboard-header-search__input"
                    type="search"
                    value={headerSearch}
                    onChange={(event) =>
                      setHeaderSearch(event.target.value)
                    }
                    placeholder={
                      t?.search?.inputPlaceholder ||
                      'Tìm lớp học, bài tập, tài liệu...'
                    }
                    maxLength={100}
                  />

                  <button
                    className="dashboard-header-search__submit"
                    type="submit"
                    aria-label={t?.nav?.search || 'Tìm kiếm'}
                  >
                    <FiSearch aria-hidden="true" />
                  </button>
                </form>}

                {/* Settings + User menu */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    flexShrink: 0,
                  }}
                >
                  <SettingsToggle localized />

                  {/* Notifications */}
                  {showSchoolBell && <div style={{ position: 'relative' }}>
                    <button
                      type="button"
                      onClick={toggleNotifications}
                      aria-label="Thông báo"
                      aria-expanded={showNotifications}
                      style={{ position: 'relative', width: 40, height: 40, borderRadius: 10, border: '1px solid var(--color-border)', background: 'var(--color-primary-card)', color: 'var(--color-ink)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
                    >
                      <Bell size={19} />
                      {unreadCount > 0 && <span style={{ position: 'absolute', right: 4, top: 3, minWidth: 16, height: 16, borderRadius: 99, padding: '0 3px', background: '#ef4444', color: '#fff', fontSize: 10, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{unreadCount > 9 ? '9+' : unreadCount}</span>}
                    </button>
                    {showNotifications && <div style={{ position: 'absolute', right: 0, top: 'calc(100% + 8px)', width: 340, maxWidth: 'calc(100vw - 32px)', background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: 14, boxShadow: 'var(--shadow-lg)', zIndex: 120, overflow: 'hidden' }}>
                      <div style={{ padding: '12px 14px', borderBottom: '1px solid var(--color-border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><strong>Thông báo</strong><button type="button" onClick={async () => { await markAllAsRead().catch(() => {}); setNotifications((items) => items.map((item) => ({ ...item, is_read: true }))); setUnreadCount(0); }} style={{ border: 0, background: 'none', color: 'var(--color-primary)', cursor: 'pointer', fontSize: 12 }}>Đánh dấu đã đọc</button></div>
                      <div style={{ maxHeight: 360, overflowY: 'auto' }}>{notifications.length === 0 ? <p style={{ padding: 22, textAlign: 'center', color: 'var(--color-ink-muted)', margin: 0 }}>Chưa có thông báo</p> : notifications.map((notification) => <button key={notification.id} type="button" onClick={() => handleNotificationClick(notification)} style={{ display: 'block', width: '100%', textAlign: 'left', padding: '12px 14px', border: 0, borderBottom: '1px solid var(--color-border)', background: notification.is_read ? 'transparent' : 'var(--color-primary-bg)', cursor: 'pointer' }}><strong style={{ display: 'block', fontSize: 13, color: 'var(--color-ink)' }}>{notification.title}</strong><span style={{ display: 'block', marginTop: 3, color: 'var(--color-ink-muted)', fontSize: 12, lineHeight: 1.4 }}>{notification.message}</span><small style={{ color: 'var(--color-ink-soft)', fontSize: 10 }}>{new Date(notification.created_at).toLocaleString('vi-VN')}</small></button>)}</div>
                    </div>}
                  </div>}

                  {/* Divider */}
                  <div
                    style={{
                      width: '1px',
                      height: '28px',
                      background: 'var(--color-border)',
                      margin: '0 4px',
                    }}
                  />

                  {/* User menu */}
                  <div style={{ position: 'relative' }}>
                    <button
                      id="user-menu-button"
                      type="button"
                      onClick={() =>
                        setShowUserMenu((prev) => !prev)
                      }
                      aria-expanded={showUserMenu}
                      aria-haspopup="menu"
                      aria-controls="dashboard-user-menu"
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        padding: '6px 10px 6px 6px',
                        background: 'var(--color-primary-card)',
                        border: '1px solid var(--color-border)',
                        borderRadius: '12px',
                        cursor: 'pointer',
                        transition: 'background 0.15s',
                      }}
                    >
                      {/* Avatar */}
                      <div
                        style={{
                          width: '30px',
                          height: '30px',
                          borderRadius: '8px',
                          background: 'var(--color-primary)',
                          color: 'white',
                          fontWeight: 700,
                          fontSize: '0.875rem',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}
                      >
                        {initials}
                      </div>

                      <div
                        className="hidden sm:block"
                        style={{
                          textAlign: 'left',
                          minWidth: 0,
                          maxWidth: '120px',
                        }}
                      >
                        <p
                          style={{
                            fontSize: '0.8125rem',
                            fontWeight: 700,
                            color: 'var(--color-ink)',
                            margin: 0,
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {user?.full_name || user?.email || 'User'}
                        </p>

                        <p
                          style={{
                            fontSize: '0.6875rem',
                            color: 'var(--color-ink-soft)',
                            margin: 0,
                            fontFamily: 'var(--font-mono)',
                          }}
                        >
                          {roleLabel}
                        </p>
                      </div>

                      <FiChevronDown
                        aria-hidden="true"
                        className="dashboard-user-chevron"
                      />
                    </button>

                    {/* Dropdown */}
                    {showUserMenu && (
                      <div
                        id="dashboard-user-menu"
                        role="menu"
                        className="animate-fade-in"
                        style={{
                          position: 'absolute',
                          right: 0,
                          top: 'calc(100% + 8px)',
                          width: '240px',
                          background: 'var(--color-surface)',
                          borderRadius: '14px',
                          boxShadow: 'var(--shadow-lg)',
                          border: '1px solid var(--color-border)',
                          zIndex: 100,
                          overflow: 'hidden',
                        }}
                      >
                        {/* User info */}
                        <div
                          style={{
                            padding: '12px 16px',
                            borderBottom: '1px solid var(--color-border)',
                            background: 'var(--color-primary-bg)',
                          }}
                        >
                          <p
                            style={{
                              fontSize: '0.8125rem',
                              fontWeight: 700,
                              color: 'var(--color-ink)',
                              margin: 0,
                            }}
                          >
                            {user?.full_name || user?.email}
                          </p>

                          <p
                            style={{
                              fontSize: '0.6875rem',
                              color: 'var(--color-primary-dark)',
                              margin: '2px 0 0',
                              fontFamily: 'var(--font-mono)',
                            }}
                          >
                            {roleLabel}
                          </p>

                          <p
                            style={{
                              fontSize: '0.6875rem',
                              color: 'var(--color-ink-muted)',
                              margin: '2px 0 0',
                            }}
                          >
                            {user?.email}
                          </p>
                        </div>

                        {/* Settings in dropdown */}
                        <div
                          style={{
                            padding: '10px 16px',
                            borderBottom: '1px solid var(--color-border)',
                          }}
                        >
                          <p
                            style={{
                              fontSize: '0.6875rem',
                              fontWeight: 700,
                              color: 'var(--color-ink-soft)',
                              textTransform: 'uppercase',
                              letterSpacing: '0.08em',
                              marginBottom: '8px',
                            }}
                          >
                            {lang === 'vi'
                              ? 'Cài đặt giao diện'
                              : 'Display Settings'}
                          </p>

                          <SettingsToggle compact localized />
                        </div>

                        {/* =====================================
    EDUX MULTI-TENANT WORKSPACES
===================================== */}

                        <div
                          style={{
                            padding: "6px",
                            borderBottom: "1px solid var(--color-border)",
                          }}
                        >
                          {/* SUPER ADMIN - PLATFORM WORKSPACE */}
                          <PlatformAdminMenuItem
                            onNavigate={() => setShowUserMenu(false)}
                          />

                          {/* SCHOOL PROFILE (FOR SCHOOL ADMIN) */}
                          {effectiveRole === ROLES.ADMIN && (
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setShowUserMenu(false);
                                navigate("/admin/profile");
                              }}
                              style={{
                                width: "100%",
                                display: "flex",
                                alignItems: "center",
                                gap: "10px",
                                padding: "11px 12px",
                                background: "none",
                                border: "none",
                                borderRadius: "9px",
                                textAlign: "left",
                                cursor: "pointer",
                                color: "var(--color-ink)",
                                fontFamily: "var(--font-sans)",
                              }}
                              onMouseEnter={(event) => {
                                event.currentTarget.style.background =
                                  "var(--color-primary-bg)";
                              }}
                              onMouseLeave={(event) => {
                                event.currentTarget.style.background =
                                  "none";
                              }}
                            >
                              <span
                                className="material-symbols-outlined"
                                style={{
                                  fontSize: "20px",
                                  color: "var(--color-primary)",
                                }}
                              >
                                account_balance
                              </span>

                              <span
                                style={{
                                  fontSize: "0.8125rem",
                                  fontWeight: 600,
                                }}
                              >
                                {lang === "vi"
                                  ? "Hồ sơ trường học"
                                  : "School Profile"}
                              </span>
                            </button>
                          )}

                          {/* SWITCH SCHOOL */}
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setShowUserMenu(false);
                              navigate("/select-school");
                            }}
                            style={{
                              width: "100%",
                              display: "flex",
                              alignItems: "center",
                              gap: "10px",
                              padding: "11px 12px",
                              background: "none",
                              border: "none",
                              borderRadius: "9px",
                              textAlign: "left",
                              cursor: "pointer",
                              color: "var(--color-ink)",
                              fontFamily: "var(--font-sans)",
                            }}
                            onMouseEnter={(event) => {
                              event.currentTarget.style.background =
                                "var(--color-primary-bg)";
                            }}
                            onMouseLeave={(event) => {
                              event.currentTarget.style.background =
                                "none";
                            }}
                          >
                            <span
                              className="material-symbols-outlined"
                              style={{
                                fontSize: "20px",
                                color: "var(--color-primary)",
                              }}
                            >
                              school
                            </span>

                            <span
                              style={{
                                fontSize: "0.8125rem",
                                fontWeight: 600,
                              }}
                            >
                              {lang === "vi"
                                ? "Chuyển trường học"
                                : "Switch school"}
                            </span>
                          </button>
                        </div>

                        {/* Logout */}
                        <div style={{ padding: '6px' }}>
                          <button
                            type="button"
                            onClick={handleLogout}
                            role="menuitem"
                            style={{
                              width: '100%',
                              padding: '10px 12px',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '10px',
                              background: 'none',
                              border: 'none',
                              cursor: 'pointer',
                              borderRadius: '8px',
                              textAlign: 'left',
                              fontSize: '0.8125rem',
                              fontWeight: 600,
                              color: '#dc2626',
                              fontFamily: 'var(--font-sans)',
                              transition: 'background 0.15s',
                            }}
                            onMouseEnter={(event) => {
                              event.currentTarget.style.background =
                                'rgba(220,38,38,0.08)';
                            }}
                            onMouseLeave={(event) => {
                              event.currentTarget.style.background = 'none';
                            }}
                          >
                            <FiLogOut aria-hidden="true" />
                            {t?.layout?.logout || 'Đăng xuất'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </header>

        {/* Main content: chỉ render một Outlet */}
        <main
          className={`flex-1 min-w-0 w-full overflow-x-hidden ${isGradePage ? 'dashboard-layout__main--grade' : ''} ${effectiveRole === ROLES.ADMIN ? 'school-admin-content' : ''}`}
          style={
            isStudentFlashcardsPage || isFocusRoom || isGradePage || isClassesLockedPage || isLecturerAssignmentDetail || isStudentStreak || isAdminUsers || isAdminClasses || isAdminNotifications || isAdminSemesters || isAdminSubjects || isAdminReports
              ? {
                flex: 1,
                width: '100%',
                maxWidth: '100%',
                margin: 0,
                padding: 0,
                display: 'flex',
                flexDirection: 'column',
                height:
                  'calc(100vh - var(--dashboard-header-height, 64px))',
                minHeight: 0,
                minWidth: 0,
                overflow: 'hidden',
                overflowX: 'hidden',
                boxSizing: 'border-box',
              }
              : isStudentAssignment
                ? {
                  flex: 1,
                  width: '100%',
                  maxWidth: '100%',
                  margin: 0,
                  padding: 0,
                  paddingTop: 'var(--dashboard-header-height, 64px)',
                  display: 'flex',
                  flexDirection: 'column',
                  minHeight: '100vh',
                  minWidth: 0,
                  boxSizing: 'border-box',
                  backgroundColor: '#F8FAFC',
                }
                : {
                  flex: 1,
                  maxWidth: '1600px',
                  width: '100%',
                  margin: '0 auto',
                  padding: 'clamp(16px, 2vw, 24px) clamp(16px, 2.5vw, 32px) 80px',
                }
          }
        >
          <Outlet key={activeSchoolId} />
        </main>

        {/* Footer: ẩn ở trang flashcard, grading, student assignment, focus room, classes, lecturer assignment detail, study-plan, admin dashboard, admin users, admin classes, admin notifications, admin logs, admin semesters, admin subjects, lecturer dashboard và student streak */}
        {!isGradePage &&
          !isStudentAssignment &&
          !isClassesPage &&
          !isLecturerAssignmentDetail &&
          !isLecturerDashboard &&
          !isStudentStreak &&
          !location.pathname.startsWith('/student/flashcards') &&
          !location.pathname.startsWith('/lecturer/flashcards') &&
          !isFocusRoom &&
          !isStudyPlan &&
          !isAdminDashboard &&
          !isAdminUsers &&
          !isAdminClasses &&
          !isAdminNotifications &&
          !isAdminSemesters &&
          !isAdminSubjects &&
          !isAdminReports &&
          !isAdminProfile && (
            <footer
              style={{
                background: 'var(--color-surface)',
                borderTop: '1px solid var(--color-border)',
                padding: '16px 24px',
                transition: 'background 0.3s',
              }}
            >
              <div
                style={{
                  maxWidth: '1600px',
                  margin: '0 auto',
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    fontSize: '0.75rem',
                  }}
                >
                  <span
                    style={{
                      fontWeight: 800,
                      color: 'var(--color-primary-dark)',
                    }}
                  >
                    EDUX • {schoolName}
                  </span>

                  <span style={{ color: 'var(--color-border-medium)' }}>
                    •
                  </span>

                  <span style={{ color: 'var(--color-ink-muted)' }}>
                    {t?.layout?.footer}
                  </span>
                </div>

                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '16px',
                    fontSize: '0.75rem',
                    color: 'var(--color-ink-soft)',
                  }}
                >
                  <span>
                    {t?.layout?.hotline}: (024) 7300 1866
                  </span>
                  <span>itsupport@fpt.edu.vn</span>
                  <span>{t?.layout?.copyright}</span>
                </div>
              </div>
            </footer>
          )}

        {/* Click outside overlay */}
        {effectiveRole === ROLES.STUDENT &&
          schoolStatus === "ready" &&
          !isFocusRoom && (
            <AIChatBox />
          )}

        {showUserMenu && (
          <div
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 39,
            }}
            onClick={() => setShowUserMenu(false)}
          />
        )}
      </div>
    </div>
  );

}
