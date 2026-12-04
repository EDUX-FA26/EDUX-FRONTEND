import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { useLanguage } from '../../contexts/LanguageContext';
import {
  getUsers,
  createUser,
  updateUser,
  toggleUserStatus,
  importUsers,
  getDepartments,
} from '../../services/admin.service';
import EduxAlert from '../../components/common/EduxAlert';

function writeErrorMessage(error, fallback, tr) {
  const data = error.response?.data;
  if (data?.code === 'SCHOOL_WRITE_BUSY') return tr('Trường đang xử lý một thay đổi khác. Vui lòng thử lại sau ít giây.');
  if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
    return tr('Máy chủ phản hồi quá lâu. Hãy làm mới danh sách để kiểm tra kết quả trước khi thử lại.');
  }
  if (data?.errors?.length) {
    const fields = { full_name: 'Họ và tên *', email: 'Email đăng nhập *', password: 'Mật khẩu khởi tạo *',
      role: 'Vai trò hệ thống *', student_code: 'Mã số sinh viên (MSSV)', department_id: 'Khoa / Bộ môn' };
    return data.errors.map(({ field, message }) => [tr(fields[field] || field), tr(message)].filter(Boolean).join(' · ')).join('\n');
  }
  return data?.message ? tr(data.message) : fallback;
}

function UserRow({ user: u, onEdit, onToggleStatus }) {
  const { lang, t } = useLanguage();
  const tr = (text) => lang === 'en' ? (t.schoolAdmin.usersText[text] || text) : text;
  const isSuspended = u.is_active === false;

  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 0', borderBottom: '1px solid var(--color-border)', opacity: isSuspended ? 0.65 : 1 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }} className="min-w-0 flex-1 pr-3">
        <div style={{ width: '40px', height: '40px', borderRadius: '12px', background: u.role === 'student' ? '#fff1e7' : (u.role === 'admin' ? '#f3e8ff' : 'var(--color-accent-teal-light)'), display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
          <span className="material-symbols-outlined" style={{ fontSize: '20px', color: u.role === 'student' ? 'var(--color-primary)' : (u.role === 'admin' ? '#7c3aed' : 'var(--color-accent-teal)') }}>
            {u.role === 'student' ? 'school' : (u.role === 'admin' ? 'shield' : 'person_book')}
          </span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate" style={{ fontSize: '0.875rem', fontWeight: 700, color: 'var(--color-ink)', margin: '0 0 2px' }}>
            {u.full_name || '—'} {u.student_code && <span style={{ fontSize: '0.75rem', color: 'var(--color-ink-muted)', fontWeight: 500 }}>({u.student_code})</span>} {u.department_name && <span style={{ fontSize: '0.72rem', padding: '2px 7px', borderRadius: '10px', background: 'var(--color-surface-hover)', color: 'var(--color-ink-muted)', fontWeight: 600, marginLeft: '4px' }}>{u.department_code ? `${u.department_code} • ` : ''}{u.department_name}</span>} {isSuspended && <span style={{ color: '#ef4444', fontSize: '0.75rem', fontWeight: 600 }}>{tr("• Bị tạm khóa")}</span>}
          </p>
          <p className="truncate" style={{ fontSize: '0.75rem', color: 'var(--color-ink-muted)', margin: 0, fontFamily: 'var(--font-mono)' }}>{u.email}</p>
        </div>
      </div>
      <div style={{ textAlign: 'right', flexShrink: 0, display: 'flex', alignItems: 'center', gap: '14px' }}>
        <div>
          <span className={`badge ${u.role === 'student' ? 'badge-orange' : (u.role === 'admin' ? 'badge-purple' : 'badge-teal')}`} style={u.role === 'admin' ? { background: '#f3e8ff', color: '#7c3aed' } : {}}>
            {u.role === 'student' ? tr("Sinh viên") : (u.role === 'lecturer' ? tr("Giảng viên") : tr("Quản trị viên"))}
          </span>
          <p style={{ fontSize: '0.6875rem', color: 'var(--color-ink-soft)', marginTop: '4px' }}>{new Date(u.created_at || Date.now()).toLocaleDateString(lang === 'en' ? 'en-US' : 'vi-VN')}</p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {/* Nút Chỉnh sửa User (SRS 3.7.6) */}
          <button
            type="button"
            onClick={() => onEdit(u)}
            style={{
              background: 'none', border: '1px solid var(--color-border)', borderRadius: '8px',
              padding: '6px 10px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px',
              color: 'var(--color-ink)', transition: 'all 0.2s'
            }}
            title={tr("Chỉnh sửa thông tin")}
            onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--color-surface-hover)'; e.currentTarget.style.borderColor = 'var(--color-primary)'; }}
            onMouseLeave={(e) => { e.currentTarget.style.background = 'none'; e.currentTarget.style.borderColor = 'var(--color-border)'; }}
          >
            <span className="material-symbols-outlined" style={{ fontSize: '18px', color: 'var(--color-primary)' }}>edit</span>
          </button>

          {/* Nút Khóa / Mở khóa User (SRS 3.7.6) */}
          {u.role !== 'admin' && (
            <button
              type="button"
              onClick={() => onToggleStatus(u.id, !isSuspended, u.full_name || u.email)}
              style={{
                background: 'none', border: '1px solid var(--color-border)', borderRadius: '8px',
                padding: '6px 10px', cursor: 'pointer', display: 'flex', alignItems: 'center',
                color: isSuspended ? '#10b981' : '#ef4444',
                transition: 'all 0.2s'
              }}
              title={isSuspended ? tr("Kích hoạt lại tài khoản") : tr("Tạm khóa tài khoản")}
              onMouseEnter={(e) => e.currentTarget.style.background = isSuspended ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)'}
              onMouseLeave={(e) => e.currentTarget.style.background = 'none'}
            >
              <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>
                {isSuspended ? 'lock_open' : 'lock'}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default function UserManagementPage() {
  const { t, lang } = useLanguage();
  const tr = (text) => lang === 'en' ? (t.schoolAdmin.usersText[text] || text) : text;
  const uLang = t?.schoolAdmin?.users;
  const [users, setUsers] = useState([]);
  const [quota, setQuota] = useState(null);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [alertState, setAlertState] = useState(null);
  const [roleFilter, setRoleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 8;
  const [showGuide, setShowGuide] = useState(false);

  // Modal Create state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createFormData, setCreateFormData] = useState({
    email: '',
    full_name: '',
    password: '',
    role: 'student',
    student_code: '',
    department_id: '',
  });
  const [createLoading, setCreateLoading] = useState(false);
  const [createError, setCreateError] = useState(null);

  // Modal Edit state (SRS 3.7.6)
  const [editingUser, setEditingUser] = useState(null);
  const [editFormData, setEditFormData] = useState({
    email: '',
    full_name: '',
    role: 'student',
    student_code: '',
    department_id: '',
  });
  const [editLoading, setEditLoading] = useState(false);

  // Import state (SRS 3.7.5)
  const fileInputRef = useRef(null);
  const [importing, setImporting] = useState(false);
  const [uploadPercent, setUploadPercent] = useState(null);
  const [importedResult, setImportedResult] = useState(null);

  const fetchUsers = () => {
    setLoading(true);
    setError(null);
    getUsers()
      .then((res) => {
        setUsers(res.data || []);
        if (res.quota) setQuota(res.quota);
      })
      .catch((err) => {
        setError(err.response?.data?.message || tr("Không thể tải danh sách người dùng."));
        setUsers([]);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchUsers();
    getDepartments()
      .then((res) => setDepartments(res.data || []))
      .catch(() => {});
  }, []);

  // Suspend / Activate User (SRS 3.7.6)
  const handleToggleStatus = async (id, suspend, name) => {
    const actionText = suspend ? tr("tạm khóa") : tr("kích hoạt lại");
    if (!window.confirm((lang === 'en' ? `Are you sure you want to ${actionText} the account for "${name}"?\n(A suspended user cannot sign in).` : `Bạn có chắc muốn ${actionText} tài khoản của "${name}"?\n(Người dùng bị tạm khóa sẽ không thể đăng nhập vào hệ thống).`))) return;
    try {
      await toggleUserStatus(id, suspend);
      fetchUsers();
      setAlertState({
        type: 'success',
        title: tr("Thành công!"),
        message: (lang === 'en' ? `The account for "${name}" was ${suspend ? 'suspended' : 'reactivated'} successfully!` : `Đã ${actionText} tài khoản "${name}" thành công!`),
      });
    } catch (err) {
      setAlertState({
        type: 'error',
        title: tr("Đã xảy ra lỗi!"),
        message: err.response?.data?.message || tr("Lỗi khi cập nhật trạng thái tài khoản!"),
      });
    }
  };

  // Create User Handler (SRS 3.7.5 / UC 86)
  const handleCreateUser = async (e) => {
    e.preventDefault();
    if (createLoading || importing) return;
    setCreateError(null);
    setAlertState(null);
    setCreateLoading(true);
    try {
      const payload = {
        email: createFormData.email.trim(),
        full_name: createFormData.full_name.trim(),
        password: createFormData.password,
        role: createFormData.role,
        student_code: createFormData.role === 'student' && createFormData.student_code ? createFormData.student_code.trim() : undefined,
        department_id: createFormData.role !== 'admin' && createFormData.department_id ? createFormData.department_id : null,
      };
      const { data } = await createUser(payload);
      if (data?.id) setUsers(current => [data, ...current.filter(user => user.id !== data.id)]);
      setAlertState({
        type: 'success',
        title: tr("Thành công!"),
        message: tr(data?.linked_existing_user ? 'Đã thêm tài khoản có sẵn vào trường.' : 'Tạo tài khoản người dùng mới thành công!'),
      });
      setShowCreateModal(false);
      setCreateFormData({ email: '', full_name: '', password: '', role: 'student', student_code: '', department_id: '' });
      setCurrentPage(1);
      fetchUsers();
    } catch (err) {
      setCreateError(writeErrorMessage(err, tr('Lỗi khi tạo người dùng'), tr));
    } finally {
      setCreateLoading(false);
    }
  };

  // Open Edit User Modal (SRS 3.7.6)
  const handleOpenEdit = (user) => {
    setEditingUser(user);
    setEditFormData({
      email: user.email || '',
      full_name: user.full_name || '',
      role: user.role || 'student',
      student_code: user.student_code || '',
      department_id: user.department_id || '',
    });
  };

  // Submit Edit User (SRS 3.7.6)
  const handleUpdateUser = async (e) => {
    e.preventDefault();
    if (!editingUser) return;
    setEditLoading(true);
    try {
      const payload = {
        email: editFormData.email.trim(),
        full_name: editFormData.full_name.trim(),
        role: editFormData.role,
        student_code: editFormData.role === 'student' && editFormData.student_code ? editFormData.student_code.trim() : null,
        department_id: editFormData.role !== 'admin' && editFormData.department_id ? editFormData.department_id : null,
      };
      const res = await updateUser(editingUser.id, payload);
      const updated = res.data || { ...editingUser, ...payload };

      setUsers(prev => prev.map(u => (u.id === editingUser.id ? { ...u, ...updated } : u)));
      setEditingUser(null);
      fetchUsers();
      setAlertState({
        type: 'success',
        title: tr("Thành công!"),
        message: tr("Cập nhật thông tin người dùng thành công!"),
      });
    } catch (err) {
      setAlertState({
        type: 'error',
        title: tr("Đã xảy ra lỗi!"),
        message: err.response?.data?.message || tr("Lỗi khi cập nhật thông tin người dùng"),
      });
    } finally {
      setEditLoading(false);
    }
  };

  // Import User List via Excel / CSV (SRS 3.7.5)
  const handleImportExcel = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || importing || createLoading) return;

    setAlertState(null);
    setImportedResult(null);
    setUploadPercent(null);
    setImporting(true);
    try {
      const { data } = await importUsers(file, ({ progress }) => {
        if (typeof progress === 'number') setUploadPercent(Math.round(progress * 100));
      });
      setImportedResult(data);
      setCurrentPage(1);
      setAlertState({
        type: data.skippedUsers ? 'warning' : 'success',
        title: tr(data.importedUsers ? 'Đã xử lý file import' : 'Không có thành viên nào được thêm'),
        message: lang === 'en'
          ? `Added ${data.importedUsers} · Skipped ${data.skippedUsers}`
          : `Đã thêm ${data.importedUsers} · Bỏ qua ${data.skippedUsers}`,
      });
      fetchUsers();
    } catch (err) {
      setAlertState({
        type: 'error',
        title: tr('Không thể nhập file'),
        message: writeErrorMessage(err, tr('Lỗi khi import file Excel!'), tr),
      });
    } finally {
      setImporting(false);
    }
  };

  // Filter & Search & Pagination logic (SRS 3.7.8)
  const filteredUsers = users.filter(u => {
    const matchRole = roleFilter === 'all' || u.role === roleFilter;
    const matchStatus = statusFilter === 'all' ||
      (statusFilter === 'active' && u.is_active !== false) ||
      (statusFilter === 'suspended' && u.is_active === false);
    const matchSearch = searchQuery === '' ||
      u.full_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.student_code?.toLowerCase().includes(searchQuery.toLowerCase());
    return matchRole && matchStatus && matchSearch;
  });

  const totalPages = Math.ceil(filteredUsers.length / itemsPerPage);
  const paginatedUsers = filteredUsers.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  // Reset page when filter changes
  useEffect(() => {
    setCurrentPage(1);
  }, [roleFilter, statusFilter, searchQuery]);

  return (
    <div
      className="w-full max-w-[1600px] mx-auto min-w-0 h-[calc(100vh-var(--dashboard-header-height,64px))] overflow-hidden flex flex-col px-4 sm:px-5 lg:px-6 xl:px-8 pt-4 sm:pt-5 pb-4 box-border animate-fade-in"
      style={{
        height: 'calc(100vh - var(--dashboard-header-height, 64px))',
        maxHeight: 'calc(100vh - var(--dashboard-header-height, 64px))',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        boxSizing: 'border-box',
        position: 'relative',
      }}
    >
      {/* Header Section */}
      <div className="shrink-0 bg-gradient-to-r from-[#FFEDD5] via-[#FED7AA]/90 to-[#FDBA74]/85 border border-orange-300/80 rounded-2xl px-5 py-4 shadow-xs mb-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-xl font-bold text-slate-900 m-0 tracking-tight">
              {uLang?.title || tr("Quản lý Người dùng")}
            </h1>
            <span className="bg-white text-[#EA580C] border border-orange-200 text-xs font-semibold px-2.5 py-0.5 rounded-full shadow-2xs">
              {users.length} {lang === "en" ? "accounts" : tr("tài khoản")}
            </span>
          </div>
          <p className="text-sm text-slate-700 font-medium mt-1 m-0">
            {uLang?.subtitle || tr("Xem, phân quyền và quản lý tài khoản người dùng trong hệ thống")}
          </p>
        </div>
        <div className="flex items-center gap-2 sm:gap-2.5 flex-wrap shrink-0">
          <button
            type="button"
            onClick={() => setShowGuide(!showGuide)}
            className="h-9.5 px-3.5 rounded-xl bg-white hover:bg-orange-50 border border-orange-200/80 text-xs font-semibold text-slate-700 hover:text-[#EA580C] shadow-2xs shrink-0 transition inline-flex items-center gap-1.5 cursor-pointer"
          >
            <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>info</span>
            <span>{lang === "en" ? "Import Template" : tr("Mẫu file Import")}</span>
          </button>

          <input
            type="file"
            accept=".xlsx,.csv"
            style={{ display: 'none' }}
            ref={fileInputRef}
            onChange={handleImportExcel}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={importing || createLoading}
            className="h-9.5 px-3.5 rounded-xl bg-white hover:bg-orange-50 border border-orange-200/80 text-xs font-semibold text-slate-700 hover:text-[#EA580C] shadow-2xs shrink-0 transition inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>upload_file</span>
            <span>{uLang?.btnImport || 'Import Excel'}</span>
          </button>

          <button
            type="button"
            onClick={() => { setCreateError(null); setShowCreateModal(true); }}
            disabled={importing}
            className="h-9.5 px-4 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold shadow-xs shrink-0 transition inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>person_add</span>
            <span>{uLang?.btnCreate || tr("Thêm Người Dùng")}</span>
          </button>

          <button
            type="button"
            onClick={fetchUsers}
            className="h-9.5 px-3.5 rounded-xl bg-white hover:bg-orange-50 border border-orange-200/80 text-xs font-semibold text-slate-700 hover:text-[#EA580C] shadow-2xs shrink-0 transition inline-flex items-center gap-1.5 cursor-pointer"
            title={lang === "en" ? "Refresh list" : tr("Làm mới danh sách")}
          >
            <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>refresh</span>
          </button>
        </div>
      </div>

      {importing && (
        <div role="status" className="mb-3 flex shrink-0 items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3 text-sm text-[var(--color-ink)]">
          <span aria-hidden="true" className="size-4 shrink-0 animate-spin rounded-full border-2 border-current border-r-transparent" />
          {uploadPercent === 100 ? tr('Đang xử lý dữ liệu người dùng…') :
            `${tr('Đang tải file lên…')}${uploadPercent == null ? '' : ` ${uploadPercent}%`}`}
        </div>
      )}

      {alertState && !importedResult && (
        <div className="shrink-0 mb-3">
          <EduxAlert {...alertState} onClose={() => setAlertState(null)} className="whitespace-pre-line break-words" />
        </div>
      )}

      {/* Student Subscription Quota Bar */}
      {quota && quota.student_limit !== null && quota.student_limit !== undefined && (
        <div
          className={`shrink-0 mb-3 rounded-xl border px-4 py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${
            quota.is_limit_reached || quota.is_expired
              ? "border-rose-200 bg-rose-50/90 text-rose-900"
              : quota.student_usage_percent >= 80
              ? "border-amber-200 bg-amber-50/90 text-amber-900"
              : "border-slate-200 bg-white text-slate-700"
          }`}
        >
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2 flex-wrap text-xs font-semibold">
              <span className="flex items-center gap-1.5">
                <span className="material-symbols-outlined" style={{ fontSize: "17px" }}>
                  {quota.is_limit_reached || quota.is_expired ? "warning" : "group"}
                </span>
                <span>
                  {quota.plan_name || tr("Gói dịch vụ")} {tr("· Hạn mức sinh viên:")}{" "}
                  <strong>
                    {Number(quota.active_students).toLocaleString("vi-VN")} /{" "}
                    {Number(quota.student_limit).toLocaleString("vi-VN")}
                  </strong>{" "}
                  ({quota.student_usage_percent}%)
                </span>
              </span>
              <span className="text-xs font-bold">
                {quota.is_expired
                  ? tr("Gói dịch vụ đã hết hạn")
                  : quota.is_limit_reached
                  ? tr("Đã đạt giới hạn (còn 0 suất). Vui lòng nâng cấp gói để thêm sinh viên.")
                  : (lang === 'en' ? `${Number(quota.remaining_student_slots).toLocaleString("vi-VN")} student slots remaining` : `Còn lại ${Number(quota.remaining_student_slots).toLocaleString("vi-VN")} suất`)}
              </span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-slate-200/70 overflow-hidden mt-1.5">
              <div
                className={`h-full rounded-full transition-all ${
                  quota.is_limit_reached || quota.is_expired
                    ? "bg-rose-500"
                    : quota.student_usage_percent >= 80
                    ? "bg-amber-500"
                    : "bg-emerald-500"
                }`}
                style={{ width: `${quota.student_usage_percent}%` }}
              />
            </div>
          </div>

          <Link
            to="/admin/profile"
            className={`shrink-0 inline-flex items-center gap-1 px-3 h-8 rounded-lg text-xs font-bold transition no-underline ${
              quota.is_limit_reached || quota.is_expired
                ? "bg-rose-600 hover:bg-rose-700 text-white"
                : "bg-orange-50 hover:bg-orange-100 text-orange-700 border border-orange-200"
            }`}
          >
            <span>{quota.is_limit_reached || quota.is_expired ? tr("Nâng cấp gói ngay") : tr("Xem gói & nâng cấp")}</span>
          </Link>
        </div>
      )}

      {/* Guide Card (SRS 3.7.5) */}
      {showGuide && (
        <div className="shrink-0 mb-3 card animate-fade-in" style={{ padding: '16px 20px', background: 'rgba(234, 88, 12, 0.05)', border: '1px solid rgba(234, 88, 12, 0.2)', borderRadius: '14px' }}>
          <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--color-primary)', margin: '0 0 8px 0', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span className="material-symbols-outlined">lightbulb</span> {tr("Cấu trúc File Import Danh Sách Người Dùng (.xlsx, .csv)")}
          </h3>
          <p style={{ color: 'var(--color-ink-muted)', marginBottom: '12px', fontSize: '0.875rem', lineHeight: '1.5' }}>
            {tr("Hệ thống hỗ trợ các cột tiêu đề ở dòng 1 (không phân biệt hoa thường/dấu). Mật khẩu tạm thời sẽ được tự động khởi tạo và hiển thị sau khi import:")}
          </p>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            {[
              { col: tr("Full Name / Họ và tên"), req: true },
              { col: 'Email', req: true },
              { col: tr("Role / Vai trò (student / lecturer)"), req: true },
              { col: 'Student Code / MSSV', req: false },
              { col: 'Department ID / Khoa', req: false }
            ].map((item, idx) => (
              <span key={idx} style={{ padding: '6px 14px', background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: '20px', fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-ink)' }}>
                {item.col} {item.req ? <strong style={{ color: '#ef4444' }}>*</strong> : <span style={{ color: 'var(--color-ink-muted)' }}>{tr("(tùy chọn)")}</span>}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Main Table Card (SRS 3.7.8) */}
      <div className="card flex-1 min-h-0 bg-white rounded-2xl border border-slate-200 flex flex-col overflow-hidden" style={{ padding: '0', display: 'flex', flexDirection: 'column' }}>
        {/* Toolbar */}
        <div className="shrink-0 p-3.5 sm:p-4 border-b border-slate-200 flex flex-wrap gap-2.5 sm:gap-3 items-center justify-between bg-slate-50/50">
          <div className="flex items-center gap-2.5 flex-1 min-w-[200px] flex-wrap">
            <div className="relative flex-1 min-w-[180px] max-w-sm">
              <span className="material-symbols-outlined" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--color-ink-muted)', fontSize: '20px' }}>search</span>
              <input
                type="text"
                placeholder={uLang?.searchPlaceholder || tr("Tìm theo tên, email hoặc MSSV...")}
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                style={{ width: '100%', padding: '9px 12px 9px 38px', borderRadius: '8px', border: '1px solid var(--color-border)', background: 'var(--color-surface)', color: 'var(--color-ink)', outline: 'none', fontSize: '0.875rem' }}
              />
            </div>
            <select
              value={roleFilter}
              onChange={e => setRoleFilter(e.target.value)}
              className="h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 cursor-pointer focus:outline-none shrink-0"
            >
              <option value="all">{uLang?.filterRoleAll || tr("Tất cả vai trò")}</option>
              <option value="student">{uLang?.filterRoleStudent || tr("Sinh viên")}</option>
              <option value="lecturer">{uLang?.filterRoleLecturer || tr("Giảng viên")}</option>
              <option value="admin">{uLang?.filterRoleAdmin || tr("Quản trị viên")}</option>
            </select>
            <select
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
              className="h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 cursor-pointer focus:outline-none shrink-0"
            >
              <option value="all">{uLang?.filterStatusAll || tr("Tất cả trạng thái")}</option>
              <option value="active">{uLang?.filterStatusActive || tr("Đang hoạt động")}</option>
              <option value="suspended">{uLang?.filterStatusSuspended || tr("Bị tạm khóa")}</option>
            </select>
          </div>
          <div style={{ fontSize: '0.8125rem', color: 'var(--color-ink-muted)', fontWeight: 600 }} className="shrink-0">
            {lang === "en" ? "Showing" : tr("Hiển thị")} <strong>{filteredUsers.length}</strong> {lang === "en" ? "results" : tr("kết quả")}
          </div>
        </div>

        {/* List Content */}
        <div
          className="flex-1 min-h-0 overflow-y-auto divide-y divide-slate-100 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-slate-300 hover:[&::-webkit-scrollbar-thumb]:bg-slate-400"
          style={{ padding: '0 20px' }}
        >
          {loading ? (
            [1,2,3,4,5].map(i => (
              <div key={i} style={{ display: 'flex', gap: '12px', paddingBottom: '14px', borderBottom: '1px solid var(--color-border)', marginBottom: '14px' }}>
                <div className="skeleton" style={{ width: '40px', height: '40px', borderRadius: '12px', flexShrink: 0 }} />
                <div style={{ flex: 1 }}>
                  <div className="skeleton" style={{ width: '180px', height: '14px', marginBottom: '8px' }} />
                  <div className="skeleton" style={{ width: '220px', height: '12px' }} />
                </div>
              </div>
            ))
          ) : error && users.length === 0 ? (
            <div style={{ padding: '24px', borderRadius: '14px', background: 'rgba(220,38,38,0.08)', color: '#ef4444', textAlign: 'center', fontWeight: 600 }}>
              <span className="material-symbols-outlined" style={{ verticalAlign: 'middle', marginRight: '8px' }}>error</span>
              {error}
            </div>
          ) : (
            <div>
              {paginatedUsers.map(u => (
                <UserRow
                  key={u.id}
                  user={u}
                  onEdit={handleOpenEdit}
                  onToggleStatus={handleToggleStatus}
                />
              ))}
              {paginatedUsers.length === 0 && (
                <div style={{ textAlign: 'center', padding: '48px 20px', color: 'var(--color-ink-muted)' }}>
                  <span className="material-symbols-outlined" style={{ fontSize: '48px', opacity: 0.4, marginBottom: '12px' }}>person_off</span>
                  <div style={{ fontSize: '1rem', fontWeight: 600 }}>{tr("Không tìm thấy người dùng nào phù hợp với bộ lọc.")}</div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Pagination (SRS 3.7.8) */}
        {!loading && filteredUsers.length > 0 && (
          <div className="shrink-0" style={{ padding: '14px 20px', borderTop: '1px solid var(--color-border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'var(--color-surface-hover)' }}>
            <span style={{ fontSize: '0.875rem', color: 'var(--color-ink-muted)', fontWeight: 600 }}>
              Trang {currentPage} / {totalPages || 1}
            </span>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="button"
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="btn btn-outline"
                style={{ padding: '6px 12px', border: '1px solid var(--color-border)', borderRadius: '6px', fontSize: '0.85rem' }}
              >
                {tr("Trước")}
              </button>
              <div style={{ display: 'flex', gap: '4px' }}>
                {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => {
                  if (page === 1 || page === totalPages || (page >= currentPage - 1 && page <= currentPage + 1)) {
                    return (
                      <button
                        key={page}
                        type="button"
                        onClick={() => setCurrentPage(page)}
                        style={{
                          width: '32px', height: '32px', borderRadius: '6px', border: 'none', cursor: 'pointer',
                          background: currentPage === page ? 'var(--color-primary)' : 'transparent',
                          color: currentPage === page ? 'white' : 'var(--color-ink)',
                          fontWeight: currentPage === page ? 700 : 500,
                          transition: 'all 0.2s'
                        }}
                      >
                        {page}
                      </button>
                    );
                  }
                  if (page === currentPage - 2 || page === currentPage + 2) {
                    return <span key={page} style={{ padding: '4px', color: 'var(--color-ink-muted)' }}>...</span>;
                  }
                  return null;
                })}
              </div>
              <button
                type="button"
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="btn btn-outline"
                style={{ padding: '6px 12px', border: '1px solid var(--color-border)', borderRadius: '6px', fontSize: '0.85rem' }}
              >
                {tr("Sau")}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Modal Thêm Người Dùng (SRS 3.7.5 / UC 86) */}
      {showCreateModal && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[9999] bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6"
          style={{ position: 'fixed', inset: 0, zIndex: 9999, background: 'rgba(15, 23, 42, 0.5)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          onClick={(e) => { if (!createLoading && e.target === e.currentTarget) setShowCreateModal(false); }}
        >
          <div
            className="w-full max-w-lg max-h-[88vh] bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-fade-in border border-slate-200"
            style={{ width: '100%', maxWidth: '500px', maxHeight: '88vh', background: 'var(--color-surface, #ffffff)', borderRadius: '16px', display: 'flex', flexDirection: 'column', overflow: 'hidden', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)' }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header cố định */}
            <div className="shrink-0 px-6 py-5 border-b border-slate-100 flex items-center justify-between" style={{ padding: '18px 24px', borderBottom: '1px solid var(--color-border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ fontSize: '1.25rem', fontWeight: 800, margin: 0, color: 'var(--color-primary)' }}>{tr("Thêm Người Dùng Mới")}</h2>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                disabled={createLoading}
                style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--color-ink-muted)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              >
                <span className="material-symbols-outlined" style={{ fontSize: '24px' }}>close</span>
              </button>
            </div>

            {createError && (
              <EduxAlert type="error" title={tr('Lỗi khi tạo người dùng')} message={createError}
                className="mx-4 mt-3 shrink-0 whitespace-pre-line break-words" />
            )}

            {/* Form */}
            <form onSubmit={handleCreateUser} className="flex-1 min-h-0 flex flex-col overflow-hidden" style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, margin: 0 }}>
              {/* Thân cuộn nội bộ */}
              <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5 space-y-4" style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div>
                  <label style={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-ink-muted)', marginBottom: '6px', display: 'block' }}>{tr("Họ và tên *")}</label>
                  <input required value={createFormData.full_name} onChange={e => setCreateFormData({...createFormData, full_name: e.target.value})} type="text" placeholder={tr("Nguyễn Văn A")} style={{ width: '100%', padding: '10px 14px', borderRadius: '8px', border: '1px solid var(--color-border)', background: 'var(--color-surface)', color: 'var(--color-ink)', boxSizing: 'border-box' }} />
                </div>
                <div>
                  <label style={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-ink-muted)', marginBottom: '6px', display: 'block' }}>{tr("Email đăng nhập *")}</label>
                  <input required value={createFormData.email} onChange={e => setCreateFormData({...createFormData, email: e.target.value})} type="email" placeholder="user@edu.vn" style={{ width: '100%', padding: '10px 14px', borderRadius: '8px', border: '1px solid var(--color-border)', background: 'var(--color-surface)', color: 'var(--color-ink)', boxSizing: 'border-box' }} />
                </div>
                <div>
                  <label style={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-ink-muted)', marginBottom: '6px', display: 'block' }}>{tr("Mật khẩu khởi tạo *")}</label>
                  <input required minLength={6} value={createFormData.password} onChange={e => setCreateFormData({...createFormData, password: e.target.value})} type="password" placeholder={tr("Tối thiểu 6 ký tự")} style={{ width: '100%', padding: '10px 14px', borderRadius: '8px', border: '1px solid var(--color-border)', background: 'var(--color-surface)', color: 'var(--color-ink)', boxSizing: 'border-box' }} />
                </div>
                <div>
                  <label style={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-ink-muted)', marginBottom: '6px', display: 'block' }}>{tr("Vai trò hệ thống *")}</label>
                  <select value={createFormData.role} onChange={e => setCreateFormData({...createFormData, role: e.target.value})} style={{ width: '100%', padding: '10px 14px', borderRadius: '8px', border: '1px solid var(--color-border)', background: 'var(--color-surface)', color: 'var(--color-ink)', fontWeight: 600, boxSizing: 'border-box' }}>
                    <option value="student">{tr("Sinh viên (Student)")}</option>
                    <option value="lecturer">{tr("Giảng viên (Lecturer)")}</option>
                    <option value="admin">{tr("Quản trị viên (Admin)")}</option>
                  </select>
                </div>
                {createFormData.role === 'student' && (quota?.is_limit_reached || quota?.is_expired) && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800 font-medium">
                    {quota.is_expired
                      ? tr("Gói dịch vụ của trường đã hết hạn. Không thể thêm sinh viên mới cho tới khi gia hạn.")
                      : (lang === 'en' ? `The school has reached its limit of ${quota.active_students}/${quota.student_limit} students under "${quota.plan_name}". Student additions will be rejected; you can still add lecturers or upgrade the plan.` : `Trường đã đạt giới hạn ${quota.active_students}/${quota.student_limit} sinh viên của "${quota.plan_name}". Yêu cầu thêm sinh viên sẽ bị từ chối — bạn vẫn có thể thêm Giảng viên hoặc nâng cấp gói.`)}
                  </div>
                )}
                {createFormData.role === 'student' && (
                  <div>
                    <label style={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-ink-muted)', marginBottom: '6px', display: 'block' }}>{tr("Mã số sinh viên (MSSV)")}</label>
                    <input value={createFormData.student_code} onChange={e => setCreateFormData({...createFormData, student_code: e.target.value})} type="text" placeholder="SE170001" style={{ width: '100%', padding: '10px 14px', borderRadius: '8px', border: '1px solid var(--color-border)', background: 'var(--color-surface)', color: 'var(--color-ink)', boxSizing: 'border-box' }} />
                  </div>
                )}
                {createFormData.role !== 'admin' && (
                  <div>
                    <label style={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-ink-muted)', marginBottom: '6px', display: 'block' }}>{tr("Khoa / Bộ môn")}</label>
                    <select value={createFormData.department_id} onChange={e => setCreateFormData({...createFormData, department_id: e.target.value})} style={{ width: '100%', padding: '10px 14px', borderRadius: '8px', border: '1px solid var(--color-border)', background: 'var(--color-surface)', color: 'var(--color-ink)', boxSizing: 'border-box' }}>
                      <option value="">{tr("-- Chưa chọn khoa --")}</option>
                      {departments.map(dept => (
                        <option key={dept.id} value={dept.id}>{dept.code} — {dept.name}</option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Hàng nút cố định ở đáy */}
              <div className="shrink-0 px-6 py-4 border-t border-slate-100 flex items-center justify-end gap-3 bg-slate-50/50" style={{ padding: '16px 24px', borderTop: '1px solid var(--color-border)', display: 'flex', justifyContent: 'flex-end', gap: '12px', background: 'var(--color-surface-hover)' }}>
                <button type="button" onClick={() => setShowCreateModal(false)} className="btn btn-outline" disabled={createLoading}>{tr("Hủy")}</button>
                <button type="submit" disabled={createLoading} className="btn btn-primary">
                  <span role="status">{createLoading ? tr('Đang tạo...') : tr('Tạo Tài Khoản')}</span>
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* Modal Chỉnh Sửa Thông Tin User (SRS 3.7.6 / UC 87) */}
      {editingUser && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[9999] bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6"
          style={{ position: 'fixed', inset: 0, zIndex: 9999, background: 'rgba(15, 23, 42, 0.5)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          onClick={(e) => { if (e.target === e.currentTarget) setEditingUser(null); }}
        >
          <div
            className="w-full max-w-lg max-h-[88vh] bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-fade-in border border-slate-200"
            style={{ width: '100%', maxWidth: '500px', maxHeight: '88vh', background: 'var(--color-surface, #ffffff)', borderRadius: '16px', display: 'flex', flexDirection: 'column', overflow: 'hidden', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)' }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header cố định */}
            <div className="shrink-0 px-6 py-5 border-b border-slate-100 flex items-center justify-between" style={{ padding: '18px 24px', borderBottom: '1px solid var(--color-border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ fontSize: '1.25rem', fontWeight: 800, margin: 0, color: 'var(--color-primary)' }}>
                {tr("Chỉnh Sửa Người Dùng")}
              </h2>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--color-ink-muted)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              >
                <span className="material-symbols-outlined" style={{ fontSize: '24px' }}>close</span>
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleUpdateUser} className="flex-1 min-h-0 flex flex-col overflow-hidden" style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, margin: 0 }}>
              {/* Thân cuộn nội bộ */}
              <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5 space-y-4" style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div>
                  <label style={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-ink-muted)', marginBottom: '6px', display: 'block' }}>{tr("Họ và tên *")}</label>
                  <input required value={editFormData.full_name} onChange={e => setEditFormData({...editFormData, full_name: e.target.value})} type="text" style={{ width: '100%', padding: '10px 14px', borderRadius: '8px', border: '1px solid var(--color-border)', background: 'var(--color-surface)', color: 'var(--color-ink)', boxSizing: 'border-box' }} />
                </div>
                <div>
                  <label style={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-ink-muted)', marginBottom: '6px', display: 'block' }}>Email *</label>
                  <input required value={editFormData.email} onChange={e => setEditFormData({...editFormData, email: e.target.value})} type="email" style={{ width: '100%', padding: '10px 14px', borderRadius: '8px', border: '1px solid var(--color-border)', background: 'var(--color-surface)', color: 'var(--color-ink)', boxSizing: 'border-box' }} />
                </div>
                <div>
                  <label style={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-ink-muted)', marginBottom: '6px', display: 'block' }}>{tr("Vai trò hệ thống *")}</label>
                  <select value={editFormData.role} onChange={e => setEditFormData({...editFormData, role: e.target.value})} style={{ width: '100%', padding: '10px 14px', borderRadius: '8px', border: '1px solid var(--color-border)', background: 'var(--color-surface)', color: 'var(--color-ink)', fontWeight: 600, boxSizing: 'border-box' }}>
                    <option value="student">{tr("Sinh viên (Student)")}</option>
                    <option value="lecturer">{tr("Giảng viên (Lecturer)")}</option>
                    <option value="admin">{tr("Quản trị viên (Admin)")}</option>
                  </select>
                </div>
                {editFormData.role === 'student' && (
                  <div>
                    <label style={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-ink-muted)', marginBottom: '6px', display: 'block' }}>{tr("Mã số sinh viên (MSSV)")}</label>
                    <input value={editFormData.student_code} onChange={e => setEditFormData({...editFormData, student_code: e.target.value})} type="text" style={{ width: '100%', padding: '10px 14px', borderRadius: '8px', border: '1px solid var(--color-border)', background: 'var(--color-surface)', color: 'var(--color-ink)', boxSizing: 'border-box' }} />
                  </div>
                )}
                {editFormData.role !== 'admin' && (
                  <div>
                    <label style={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-ink-muted)', marginBottom: '6px', display: 'block' }}>{tr("Khoa / Bộ môn")}</label>
                    <select value={editFormData.department_id} onChange={e => setEditFormData({...editFormData, department_id: e.target.value})} style={{ width: '100%', padding: '10px 14px', borderRadius: '8px', border: '1px solid var(--color-border)', background: 'var(--color-surface)', color: 'var(--color-ink)', boxSizing: 'border-box' }}>
                      <option value="">{tr("-- Chưa chọn khoa --")}</option>
                      {departments.map(dept => (
                        <option key={dept.id} value={dept.id}>{dept.code} — {dept.name}</option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Hàng nút cố định ở đáy */}
              <div className="shrink-0 px-6 py-4 border-t border-slate-100 flex items-center justify-end gap-3 bg-slate-50/50" style={{ padding: '16px 24px', borderTop: '1px solid var(--color-border)', display: 'flex', justifyContent: 'flex-end', gap: '12px', background: 'var(--color-surface-hover)' }}>
                <button type="button" onClick={() => setEditingUser(null)} className="btn btn-outline" disabled={editLoading}>{tr("Hủy")}</button>
                <button type="submit" disabled={editLoading} className="btn btn-primary">{editLoading ? tr("Đang lưu...") : tr("Lưu Thay Đổi")}</button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* Modal Kết Quả Import (SRS 3.7.5) */}
      {importedResult && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[9999] bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6"
          style={{ position: 'fixed', inset: 0, zIndex: 9999, background: 'rgba(15, 23, 42, 0.5)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          onClick={(e) => { if (e.target === e.currentTarget) setImportedResult(null); }}
        >
          <div
            className="w-full max-w-2xl max-h-[88vh] bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-fade-in border border-slate-200"
            style={{ width: '100%', maxWidth: '700px', maxHeight: '88vh', background: 'var(--color-surface, #ffffff)', borderRadius: '16px', display: 'flex', flexDirection: 'column', overflow: 'hidden', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)' }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header cố định */}
            <div className="shrink-0 px-6 py-5 border-b border-slate-100 flex items-center justify-between" style={{ padding: '18px 24px', borderBottom: '1px solid var(--color-border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ fontSize: '1.25rem', fontWeight: 800, margin: 0, color: 'var(--color-primary)' }}>{tr("Kết Quả Import Người Dùng")}</h2>
              <button
                type="button"
                onClick={() => setImportedResult(null)}
                style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--color-ink-muted)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              >
                <span className="material-symbols-outlined" style={{ fontSize: '24px' }}>close</span>
              </button>
            </div>

            {/* Thân cuộn nội bộ */}
            <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5 space-y-5" style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '24px' }}>
              <EduxAlert type={importedResult.skippedUsers ? 'warning' : 'success'}
                title={tr(importedResult.importedUsers ? 'Đã xử lý file import' : 'Không có thành viên nào được thêm')}
                message={importedResult.skippedUsers ? tr('Xem lý do ở phần chi tiết từng dòng.') : undefined} />
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '16px', marginBottom: '20px' }}>
                <div style={{ background: 'var(--color-surface-hover)', padding: '16px', borderRadius: '12px', textAlign: 'center' }}>
                  <div style={{ fontSize: '2rem', fontWeight: 800, color: '#10b981' }}>{importedResult.importedUsers || 0}</div>
                  <div style={{ fontSize: '0.875rem', color: 'var(--color-ink-muted)' }}>{tr('Thành viên đã thêm')}</div>
                </div>
                <div style={{ background: 'var(--color-surface-hover)', padding: '16px', borderRadius: '12px', textAlign: 'center' }}>
                  <div style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--color-ink-muted)' }}>{importedResult.skippedUsers || 0}</div>
                  <div style={{ fontSize: '0.875rem', color: 'var(--color-ink-muted)' }}>{tr('Dòng bị bỏ qua')}</div>
                </div>
              </div>

              {importedResult.credentials?.length > 0 && (
                <section style={{ marginBottom: '20px' }}>
                  <h3 style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: '8px', color: 'var(--color-ink)' }}>{tr("Mật khẩu tạm thời khởi tạo — chỉ hiển thị lần này")}</h3>
                  <p style={{ color: 'var(--color-danger, #ef4444)', fontSize: '0.875rem', marginBottom: '12px' }}>
                    {tr("Hãy sao lưu và bàn giao tài khoản an toàn cho người dùng. Đóng cửa sổ sẽ không thể xem lại mật khẩu này.")}
                  </p>
                  <div style={{ overflowX: 'auto', maxHeight: '240px', border: '1px solid var(--color-border)', borderRadius: '10px' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                      <thead>
                        <tr style={{ background: 'var(--color-surface-hover)' }}>
                          <th style={{ padding: '10px 12px' }}>Email</th>
                          <th style={{ padding: '10px 12px' }}>{tr("Vai trò")}</th>
                          <th style={{ padding: '10px 12px' }}>{tr("Mật khẩu tạm")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {importedResult.credentials.map((credential) => (
                          <tr key={credential.email} style={{ borderTop: '1px solid var(--color-border)' }}>
                            <td style={{ padding: '10px 12px', fontSize: '0.875rem' }}>{credential.email}</td>
                            <td style={{ padding: '10px 12px', fontSize: '0.875rem' }}>{credential.role}</td>
                            <td style={{ padding: '10px 12px', fontFamily: 'var(--font-mono)', userSelect: 'all', fontSize: '0.875rem', color: 'var(--color-primary)', fontWeight: 600 }}>{credential.password}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}

              {importedResult.results?.length > 0 && (
                <section>
                  <h3 style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: '12px', color: 'var(--color-ink)' }}>{tr("Chi tiết xử lý từng dòng")}</h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '200px', overflowY: 'auto' }}>
                    {importedResult.results.map((row) => (
                      <div key={`${row.row}-${row.email || 'invalid'}`} style={{ padding: '10px 12px', borderRadius: '8px', background: 'var(--color-surface-hover)', fontSize: '0.875rem' }}>
                        {tr("Dòng")} {row.row}: {row.email || tr("Không có email")} — {row.status === 'created' ? tr("✅ Đã tạo") : (lang === 'en' ? `⚠️ Skipped: ${row.reason}` : `⚠️ Bỏ qua: ${row.reason}`)}
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>

            {/* Hàng nút cố định ở đáy */}
            <div className="shrink-0 px-6 py-4 border-t border-slate-100 flex items-center justify-end bg-slate-50/50" style={{ padding: '16px 24px', borderTop: '1px solid var(--color-border)', display: 'flex', justifyContent: 'flex-end', background: 'var(--color-surface-hover)' }}>
              <button onClick={() => setImportedResult(null)} className="btn btn-primary" style={{ padding: '10px 24px', fontWeight: 600 }}>{tr("Đóng")}</button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
