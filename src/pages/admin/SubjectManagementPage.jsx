import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import {
  createSubject,
  deleteSubject,
  getSubjects,
  restoreSubject,
  updateSubject,
} from '../../services/subject.service';
import {
  createDepartment,
  deleteDepartment,
  getDepartments,
  updateDepartment,
} from '../../services/admin.service';
import TopicRepositoryModal from '../../components/admin/TopicRepositoryModal';
import EduxAlert from '../../components/common/EduxAlert';
import { useLanguage } from '../../contexts/LanguageContext';
import '../module-pages.css';

const EMPTY_FORM = {
  code: '',
  name: '',
  description: '',
  department_id: '',
  credits: '3',
};

const EMPTY_DEPT_FORM = {
  code: '',
  name: '',
  is_active: true,
};

const errorMessage = (error, fallback) => error.response?.data?.message || fallback;

function SubjectModal({ subject, departments, saving, error, onClose, onSubmit, onQuickCreateDepartment }) {
  const { lang, t } = useLanguage();
  const tr = (text) => lang === 'en' ? (t.schoolAdmin.subjectsText[text] || text) : text;
  const [form, setForm] = useState(() => subject ? {
    code: subject.code,
    name: subject.name,
    description: subject.description || '',
    department_id: subject.department_id || '',
    credits: String(subject.credits ?? 0),
  } : EMPTY_FORM);
  const [showQuickDept, setShowQuickDept] = useState(false);
  const [newDeptCode, setNewDeptCode] = useState('');
  const [newDeptName, setNewDeptName] = useState('');
  const [creatingDept, setCreatingDept] = useState(false);
  const [deptError, setDeptError] = useState('');

  const change = (event) => {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  };

  const handleQuickDeptCreate = async () => {
    if (!newDeptCode.trim() || !newDeptName.trim()) {
      setDeptError(tr("Vui lòng nhập cả mã khoa và tên khoa."));
      return;
    }
    setCreatingDept(true);
    setDeptError('');
    try {
      const created = await onQuickCreateDepartment({
        code: newDeptCode.trim().toUpperCase(),
        name: newDeptName.trim(),
      });
      if (created?.id) {
        setForm((current) => ({ ...current, department_id: created.id }));
      }
      setNewDeptCode('');
      setNewDeptName('');
      setShowQuickDept(false);
    } catch (requestError) {
      setDeptError(errorMessage(requestError, tr("Không thể tạo khoa mới.")));
    } finally {
      setCreatingDept(false);
    }
  };

  const submit = (event) => {
    event.preventDefault();
    onSubmit({
      code: form.code.trim().toUpperCase(),
      name: form.name.trim(),
      description: form.description.trim(),
      department_id: form.department_id.trim() || null,
      credits: Number(form.credits),
    });
  };

  return typeof document !== 'undefined' ? createPortal(
    <div
      className="module-modal"
      role="presentation"
      style={{ zIndex: 9999, backdropFilter: 'blur(4px)' }}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section className="module-modal__panel card" role="dialog" aria-modal="true" aria-labelledby="subject-modal-title">
        <div className="module-modal__header">
          <div>
            <p className="module-page__eyebrow">{tr("Danh mục Môn học")}</p>
            <h2 id="subject-modal-title">{subject ? tr("Cập nhật môn học") : tr("Tạo môn học mới")}</h2>
          </div>
          <button className="module-icon-button" type="button" onClick={onClose} aria-label={tr("Đóng biểu mẫu")}>
            <span className="material-symbols-outlined" aria-hidden="true">close</span>
          </button>
        </div>

        <form onSubmit={submit}>
          <div className="module-form-grid">
            <div className="module-field">
              <label htmlFor="subject-code">{tr("Mã môn học *")}</label>
              <input id="subject-code" className="module-input" name="code" value={form.code} onChange={change} placeholder="VD: SWP391" maxLength={100} required autoFocus />
            </div>
            <div className="module-field">
              <label htmlFor="subject-credits">{tr("Số tín chỉ *")}</label>
              <input id="subject-credits" className="module-input" type="number" name="credits" value={form.credits} onChange={change} min="0" step="1" required />
            </div>
            <div className="module-field module-field--full">
              <label htmlFor="subject-name">{tr("Tên môn học *")}</label>
              <input id="subject-name" className="module-input" name="name" value={form.name} onChange={change} placeholder="VD: Software Development Project" maxLength={255} required />
            </div>
            <div className="module-field module-field--full">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <label htmlFor="subject-department">{tr("Khoa / Bộ môn phụ trách")}</label>
                <button
                  type="button"
                  onClick={() => { setShowQuickDept((val) => !val); setDeptError(''); }}
                  style={{ background: 'none', border: 'none', color: 'var(--color-primary)', fontWeight: 700, fontSize: '0.82rem', cursor: 'pointer' }}
                >
                  {showQuickDept ? tr("Đóng tạo nhanh") : tr("+ Tạo khoa mới")}
                </button>
              </div>
              <select
                id="subject-department"
                className="module-select"
                name="department_id"
                value={form.department_id}
                onChange={change}
                style={{ width: '100%' }}
              >
                <option value="">{tr("-- Chưa phân khoa / Môn đại cương --")}</option>
                {departments.map((dept) => (
                  <option key={dept.id} value={dept.id}>
                    {dept.code} — {dept.name}{dept.is_active === false ? (lang === 'en' ? ' (Inactive)' : ' (Ngừng HĐ)') : ''}
                  </option>
                ))}
              </select>

              {showQuickDept && (
                <div style={{ marginTop: 10, padding: 12, borderRadius: 10, border: '1px solid var(--color-border)', background: 'var(--color-surface-muted)' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr auto', gap: 8, alignItems: 'center' }}>
                    <input
                      className="module-input"
                      placeholder={tr("Mã khoa (VD: SE)")}
                      value={newDeptCode}
                      onChange={(e) => setNewDeptCode(e.target.value)}
                      maxLength={50}
                    />
                    <input
                      className="module-input"
                      placeholder={tr("Tên khoa (VD: Kỹ thuật Phần mềm)")}
                      value={newDeptName}
                      onChange={(e) => setNewDeptName(e.target.value)}
                      maxLength={255}
                    />
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={creatingDept}
                      onClick={handleQuickDeptCreate}
                    >
                      {creatingDept ? tr("Đang tạo...") : tr("Lưu khoa")}
                    </button>
                  </div>
                  {deptError && <p className="module-field__hint" style={{ color: 'var(--color-danger)', marginTop: 6 }}>{deptError}</p>}
                </div>
              )}
            </div>
            <div className="module-field module-field--full">
              <label htmlFor="subject-description">{tr("Mô tả học phần")}</label>
              <textarea id="subject-description" className="module-textarea" name="description" value={form.description} onChange={change} maxLength={10000} placeholder={tr("Mô tả ngắn về mục tiêu, nội dung hoặc điều kiện tiên quyết của môn học")} />
            </div>
          </div>

          {error && <div className="mt-4"><EduxAlert type="error" message={error} /></div>}

          <div className="module-modal__actions">
            <button className="btn btn-secondary" type="button" onClick={onClose}>{tr("Hủy")}</button>
            <button className="btn btn-primary" type="submit" disabled={saving}>
              {saving ? tr("Đang lưu...") : subject ? tr("Lưu thay đổi") : tr("Tạo môn học")}
            </button>
          </div>
        </form>
      </section>
    </div>,
    document.body
  ) : null;
}

function DepartmentModal({ department, saving, error, onClose, onSubmit }) {
  const { lang, t } = useLanguage();
  const tr = (text) => lang === 'en' ? (t.schoolAdmin.subjectsText[text] || text) : text;
  const [form, setForm] = useState(() => department ? {
    code: department.code || '',
    name: department.name || '',
    is_active: department.is_active !== false,
  } : EMPTY_DEPT_FORM);

  const submit = (event) => {
    event.preventDefault();
    onSubmit({
      code: form.code.trim().toUpperCase(),
      name: form.name.trim(),
      is_active: Boolean(form.is_active),
    });
  };

  return typeof document !== 'undefined' ? createPortal(
    <div
      className="module-modal"
      role="presentation"
      style={{ zIndex: 9999, backdropFilter: 'blur(4px)' }}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section className="module-modal__panel card" role="dialog" aria-modal="true" aria-labelledby="dept-modal-title">
        <div className="module-modal__header">
          <div>
            <p className="module-page__eyebrow">{tr("Quản lý Khoa / Bộ môn")}</p>
            <h2 id="dept-modal-title">{department ? tr("Cập nhật Khoa / Bộ môn") : tr("Thêm Khoa / Bộ môn mới")}</h2>
          </div>
          <button className="module-icon-button" type="button" onClick={onClose} aria-label={tr("Đóng biểu mẫu")}>
            <span className="material-symbols-outlined" aria-hidden="true">close</span>
          </button>
        </div>

        <form onSubmit={submit}>
          <div className="module-form-grid">
            <div className="module-field">
              <label htmlFor="dept-code">{tr("Mã Khoa / Bộ môn *")}</label>
              <input
                id="dept-code"
                className="module-input"
                value={form.code}
                onChange={(e) => setForm((curr) => ({ ...curr, code: e.target.value }))}
                placeholder="VD: SE, AI, IA, IB"
                maxLength={100}
                required
                autoFocus
              />
            </div>
            <div className="module-field">
              <label htmlFor="dept-status">{tr("Trạng thái hoạt động")}</label>
              <select
                id="dept-status"
                className="module-select"
                value={form.is_active ? 'true' : 'false'}
                onChange={(e) => setForm((curr) => ({ ...curr, is_active: e.target.value === 'true' }))}
                style={{ width: '100%' }}
              >
                <option value="true">{tr("Đang hoạt động")}</option>
                <option value="false">{tr("Ngừng hoạt động")}</option>
              </select>
            </div>
            <div className="module-field module-field--full">
              <label htmlFor="dept-name">{tr("Tên Khoa / Bộ môn *")}</label>
              <input
                id="dept-name"
                className="module-input"
                value={form.name}
                onChange={(e) => setForm((curr) => ({ ...curr, name: e.target.value }))}
                placeholder={tr("VD: Khoa Kỹ thuật Phần mềm")}
                maxLength={255}
                required
              />
            </div>
          </div>

          {error && <div className="mt-4"><EduxAlert type="error" message={error} /></div>}

          <div className="module-modal__actions">
            <button className="btn btn-secondary" type="button" onClick={onClose}>{tr("Hủy")}</button>
            <button className="btn btn-primary" type="submit" disabled={saving}>
              {saving ? tr("Đang lưu...") : department ? tr("Lưu thay đổi") : tr("Tạo Khoa")}
            </button>
          </div>
        </form>
      </section>
    </div>,
    document.body
  ) : null;
}

export default function SubjectManagementPage() {
  const { lang, t } = useLanguage();
  const tr = (text) => lang === 'en' ? (t.schoolAdmin.subjectsText[text] || text) : text;
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('subjects');
  const [subjects, setSubjects] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [draftSearch, setDraftSearch] = useState('');
  const [search, setSearch] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [includeInactive, setIncludeInactive] = useState(false);
  const [deptSearch, setDeptSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [modal, setModal] = useState(null);
  const [deptModal, setDeptModal] = useState(null);
  const [topicSubject, setTopicSubject] = useState(null);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState('');
  const limit = 10;

  const loadDepartments = useCallback(async () => {
    try {
      const response = await getDepartments();
      setDepartments(response.data || []);
    } catch {
      // ignore non-critical error when loading departments
    }
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { page, limit, include_inactive: String(includeInactive) };
      if (search) params.search = search;
      if (departmentFilter) params.department_id = departmentFilter;
      const [response] = await Promise.all([
        getSubjects(params),
        loadDepartments(),
      ]);
      setSubjects(response.data || []);
      setTotal(response.pagination?.total ?? response.total ?? 0);
    } catch (requestError) {
      setError(errorMessage(requestError, tr("Không thể tải danh sách môn học.")));
      setSubjects([]);
    } finally {
      setLoading(false);
    }
  }, [page, search, departmentFilter, includeInactive, loadDepartments, lang]);

  useEffect(() => { load(); }, [load]);

  const submitForm = async (payload) => {
    setSaving(true);
    setFormError('');
    setNotice('');
    try {
      if (modal.type === 'edit') await updateSubject(modal.subject.id, payload);
      else await createSubject(payload);
      setNotice(modal.type === 'edit'
        ? (lang === 'en' ? 'Subject updated.' : 'Đã cập nhật môn học.')
        : (lang === 'en' ? 'Subject created.' : 'Đã tạo môn học.'));
      setModal(null);
      await load();
    } catch (requestError) {
      setFormError(errorMessage(requestError, tr("Không thể lưu môn học.")));
    } finally {
      setSaving(false);
    }
  };

  const handleQuickCreateDepartment = async (payload) => {
    const response = await createDepartment(payload);
    await loadDepartments();
    return response.data;
  };

  const submitDepartmentForm = async (payload) => {
    setSaving(true);
    setFormError('');
    try {
      if (deptModal.type === 'edit') await updateDepartment(deptModal.department.id, payload);
      else await createDepartment(payload);
      setDeptModal(null);
      await load();
    } catch (requestError) {
      setFormError(errorMessage(requestError, tr("Không thể lưu thông tin khoa.")));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (subject) => {
    if (!window.confirm((lang === 'en' ? `Are you sure you want to deactivate “${subject.name}”?\n\nThe subject will be marked inactive to preserve related data.` : `Bạn có chắc muốn ngừng sử dụng môn “${subject.name}”?\n\nMôn học sẽ được đánh dấu không hoạt động để giữ nguyên dữ liệu liên quan.`))) return;
    setDeletingId(subject.id);
    setError('');
    try {
      await deleteSubject(subject.id);
      await load();
    } catch (requestError) {
      setError(errorMessage(requestError, tr("Không thể ngừng sử dụng môn học.")));
    } finally {
      setDeletingId('');
    }
  };

  const restore = async (subject) => {
    setDeletingId(subject.id);
    setError('');
    try {
      await restoreSubject(subject.id);
      await load();
    } catch (requestError) {
      setError(errorMessage(requestError, tr("Không thể khôi phục môn học.")));
    } finally {
      setDeletingId('');
    }
  };

  const handleToggleDepartment = async (dept) => {
    if (dept.is_active) {
      if (!window.confirm((lang === 'en' ? `Are you sure you want to deactivate department “${dept.name} (${dept.code})”?` : `Bạn có chắc muốn ngừng hoạt động khoa “${dept.name} (${dept.code})”?`))) return;
      setDeletingId(dept.id);
      setError('');
      try {
        await deleteDepartment(dept.id);
        await load();
      } catch (requestError) {
        setError(errorMessage(requestError, tr("Không thể ngừng hoạt động khoa.")));
      } finally {
        setDeletingId('');
      }
    } else {
      setDeletingId(dept.id);
      setError('');
      try {
        await updateDepartment(dept.id, { is_active: true });
        await load();
      } catch (requestError) {
        setError(errorMessage(requestError, tr("Không thể kích hoạt lại khoa.")));
      } finally {
        setDeletingId('');
      }
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / limit));
  const deptMap = Object.fromEntries(departments.map((d) => [d.id, d]));
  const filteredDepartments = departments.filter((dept) => {
    if (!deptSearch.trim()) return true;
    const q = deptSearch.trim().toLowerCase();
    return dept.code?.toLowerCase().includes(q) || dept.name?.toLowerCase().includes(q);
  });

  return (
    <div className="w-full max-w-[1600px] mx-auto min-w-0 h-[calc(100vh-var(--dashboard-header-height,64px))] overflow-hidden flex flex-col px-4 sm:px-5 lg:px-6 xl:px-8 pt-4 pb-4 box-border">
      {/* 1. Header */}
      <header className="shrink-0 bg-gradient-to-r from-[#FFEDD5] via-[#FED7AA]/90 to-[#FDBA74]/85 border border-orange-300/80 rounded-2xl px-5 py-4 shadow-xs mb-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 m-0 tracking-tight">{tr("Quản lý Môn học & Khoa")}</h1>
          <p className="text-sm text-slate-700 font-medium mt-1 m-0">{tr("Quản lý danh mục Khoa/Bộ môn, học phần và số tín chỉ.")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            className="h-10 px-4 rounded-xl bg-white/95 hover:bg-white border border-orange-200/80 text-xs sm:text-sm font-semibold text-slate-800 hover:text-[#EA580C] shadow-2xs transition inline-flex items-center gap-2 cursor-pointer"
            type="button"
            onClick={() => { setFormError(''); setDeptModal({ type: 'create', department: null }); }}
          >
            <span className="material-symbols-outlined text-lg" aria-hidden="true">domain_add</span>
            <span>{tr("Thêm Khoa / Bộ môn")}</span>
          </button>
          <button
            className="h-10 px-4 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs sm:text-sm font-semibold shadow-xs transition inline-flex items-center gap-2 cursor-pointer"
            type="button"
            onClick={() => { setFormError(''); setModal({ type: 'create', subject: null }); }}
          >
            <span className="material-symbols-outlined text-lg" aria-hidden="true">add</span>
            <span>{tr("Thêm môn học")}</span>
          </button>
        </div>
      </header>

      {/* 2. 3 Thẻ thống kê KPI strip (~48px) */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-3 shrink-0 mb-3">
        <div className="bg-white rounded-xl border border-slate-200/80 py-2.5 px-4 flex items-center justify-between min-h-[48px] shadow-2xs">
          <div className="text-xs font-medium text-slate-500">{tr("Tổng số Khoa / Bộ môn")}</div>
          <div className="text-lg font-bold text-slate-900">{departments.length}</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200/80 py-2.5 px-4 flex items-center justify-between min-h-[48px] shadow-2xs">
          <div className="text-xs font-medium text-slate-500">{tr("Danh mục Môn học")}</div>
          <div className="text-lg font-bold text-slate-900">{total}</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200/80 py-2.5 px-4 flex items-center justify-between min-h-[48px] shadow-2xs">
          <div className="text-xs font-medium text-slate-500">{tr("Tổng lớp học đang mở")}</div>
          <div className="text-lg font-bold text-primary">
            {departments.reduce((sum, d) => sum + Number(d.class_count || 0), 0)}
          </div>
        </div>
      </section>

      {/* 3. Toolbar gộp Tab và Search/Filter trên cùng 1 hàng */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 mb-3">
        <div className="p-1 bg-slate-100 rounded-xl flex items-center gap-1">
          <button
            type="button"
            className={`h-8 px-3 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
              activeTab === 'subjects'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
            onClick={() => setActiveTab('subjects')}
          >
            <span className="material-symbols-outlined text-base" aria-hidden="true">menu_book</span>
            <span>{tr("Danh mục Môn học (")}{total})</span>
          </button>
          <button
            type="button"
            className={`h-8 px-3 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
              activeTab === 'departments'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
            onClick={() => setActiveTab('departments')}
          >
            <span className="material-symbols-outlined text-base" aria-hidden="true">apartment</span>
            <span>{tr("Khoa / Bộ môn (")}{departments.length})</span>
          </button>
        </div>

        {activeTab === 'subjects' ? (
          <form
            className="flex items-center gap-2 flex-wrap"
            onSubmit={(event) => {
              event.preventDefault();
              setPage(1);
              setSearch(draftSearch.trim());
            }}
          >
            <div className="relative flex items-center">
              <span className="material-symbols-outlined absolute left-2.5 text-slate-400 text-base pointer-events-none">search</span>
              <label className="sr-only" htmlFor="subject-search">{tr("Tìm môn học")}</label>
              <input
                id="subject-search"
                className="h-9 w-44 sm:w-60 max-w-full bg-white border border-slate-200 rounded-xl pl-8 pr-3 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                value={draftSearch}
                onChange={(event) => setDraftSearch(event.target.value)}
                placeholder={tr("Tìm theo mã hoặc tên môn học")}
                maxLength={100}
              />
            </div>

            <label className="sr-only" htmlFor="subject-dept-filter">{tr("Lọc theo khoa")}</label>
            <select
              id="subject-dept-filter"
              className="h-9 max-w-[180px] sm:max-w-[220px] bg-white border border-slate-200 rounded-xl px-2.5 text-xs text-slate-700 focus:outline-none focus:border-primary shrink-0"
              value={departmentFilter}
              onChange={(event) => {
                setDepartmentFilter(event.target.value);
                setPage(1);
              }}
            >
              <option value="">{tr("Tất cả Khoa / Bộ môn")}</option>
              {departments.map((dept) => (
                <option key={dept.id} value={dept.id}>
                  {dept.code} — {dept.name}
                </option>
              ))}
            </select>

            <label className="text-xs text-slate-600 flex items-center gap-1.5 cursor-pointer select-none">
              <input
                type="checkbox"
                className="rounded border-slate-300 text-primary focus:ring-primary h-3.5 w-3.5"
                checked={includeInactive}
                onChange={(event) => { setIncludeInactive(event.target.checked); setPage(1); }}
              />
              <span>{tr("Hiện môn ngừng hoạt động")}</span>
            </label>

            <button
              className="h-9 px-3.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-medium transition-colors"
              type="submit"
            >
              {tr("Tìm kiếm")}
            </button>
          </form>
        ) : (
          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative flex items-center">
              <span className="material-symbols-outlined absolute left-2.5 text-slate-400 text-base pointer-events-none">search</span>
              <label className="sr-only" htmlFor="dept-search">{tr("Tìm khoa")}</label>
              <input
                id="dept-search"
                className="h-9 w-48 sm:w-72 max-w-full bg-white border border-slate-200 rounded-xl pl-8 pr-3 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                value={deptSearch}
                onChange={(event) => setDeptSearch(event.target.value)}
                placeholder={tr("Tìm theo mã khoa (SE, AI...) hoặc tên khoa")}
                maxLength={100}
              />
            </div>
            <button
              className="btn btn-primary h-9 px-3.5 text-xs inline-flex items-center gap-1.5 rounded-xl font-medium"
              type="button"
              onClick={() => { setFormError(''); setDeptModal({ type: 'create', department: null }); }}
            >
              <span className="material-symbols-outlined text-base" aria-hidden="true">add</span>
              <span>{tr("Tạo Khoa mới")}</span>
            </button>
          </div>
        )}
      </div>

      {error && <div className="shrink-0 mb-3"><EduxAlert type="error" message={error} /></div>}
      {notice && <EduxAlert className="shrink-0 mb-3" type="success" message={notice} onClose={() => setNotice('')} />}

      {/* 4. Table card với scroll nội bộ và phân trang cố định */}
      <section className="flex-1 min-h-0 bg-white rounded-2xl border border-slate-200 flex flex-col overflow-hidden shadow-xs" aria-label={activeTab === 'subjects' ? tr("Danh sách môn học") : tr("Danh sách Khoa / Bộ môn")}>
        {activeTab === 'subjects' ? (
          loading ? (
            <div className="flex-1 flex items-center justify-center p-8">
              <div className="text-center">
                <div className="inline-flex p-3 rounded-full bg-slate-100 text-slate-500 mb-2">
                  <span className="material-symbols-outlined text-2xl animate-spin">progress_activity</span>
                </div>
                <h2 className="text-sm font-semibold text-slate-700">{tr("Đang tải môn học...")}</h2>
              </div>
            </div>
          ) : subjects.length === 0 ? (
            <div className="flex-1 flex items-center justify-center p-8">
              <div className="text-center">
                <div className="inline-flex p-3 rounded-full bg-slate-100 text-slate-500 mb-2">
                  <span className="material-symbols-outlined text-2xl">menu_book</span>
                </div>
                <h2 className="text-sm font-semibold text-slate-700">{tr("Chưa có môn học phù hợp")}</h2>
                <p className="text-xs text-slate-500 mt-1">{tr("Thay đổi bộ lọc hoặc thêm môn học mới vào danh mục đào tạo.")}</p>
              </div>
            </div>
          ) : (
            <>
              <div className="flex-1 min-h-0 overflow-y-auto overflow-x-auto">
                <table className="module-table w-full">
                  <thead className="sticky top-0 bg-slate-50 z-10 border-b border-slate-200">
                    <tr>
                      <th className="sticky top-0 bg-slate-50 z-10 border-b border-slate-200">{tr("Môn học")}</th>
                      <th className="sticky top-0 bg-slate-50 z-10 border-b border-slate-200">{tr("Khoa / Bộ môn")}</th>
                      <th className="sticky top-0 bg-slate-50 z-10 border-b border-slate-200 whitespace-nowrap">{tr("Tín chỉ & Lớp học")}</th>
                      <th className="sticky top-0 bg-slate-50 z-10 border-b border-slate-200 whitespace-nowrap">{tr("Trạng thái")}</th>
                      <th className="sticky top-0 bg-slate-50 z-10 border-b border-slate-200 text-center whitespace-nowrap">Kho Topic</th>
                      <th className="sticky top-0 bg-slate-50 z-10 border-b border-slate-200 text-center whitespace-nowrap">{tr("Thao tác")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {subjects.map((subject) => {
                      const deptInfo = subject.department_id ? deptMap[subject.department_id] : null;
                      return (
                        <tr key={subject.id} style={{ opacity: subject.is_active ? 1 : 0.65 }}>
                          <td>
                            <div className="module-code">{subject.code}</div>
                            <div className="module-primary-text">{subject.name}</div>
                            <div className="module-secondary-text">{subject.description || tr("Chưa có mô tả")}</div>
                          </td>
                          <td>
                            {subject.department_name || deptInfo ? (
                              <>
                                {deptInfo?.code && <div className="module-code">{deptInfo.code}</div>}
                                <div className="module-primary-text">{subject.department_name || deptInfo?.name}</div>
                              </>
                            ) : (
                              <span className="module-secondary-text">{tr("Chưa phân khoa")}</span>
                            )}
                          </td>
                          <td>
                            <div className="module-badges">
                              <span className="module-badge">{subject.credits ?? 0} {tr("tín chỉ")}</span>
                              <button
                                type="button"
                                className="module-badge"
                                style={{ cursor: 'pointer', background: 'var(--color-primary-light)', color: 'var(--color-primary)', border: '1px solid rgba(37, 99, 235, 0.2)' }}
                                onClick={() => navigate(`/admin/classes?subject=${encodeURIComponent(subject.code)}`)}
                                title={(lang === 'en' ? `View classes for ${subject.code}` : `Xem các lớp học môn ${subject.code}`)}
                              >
                                <span className="material-symbols-outlined" style={{ fontSize: 15 }}>class</span>
                                {subject.class_count ?? 0} {tr("lớp")}
                              </button>
                            </div>
                          </td>
                          <td>
                            <span className={`module-badge ${subject.is_active ? 'module-badge--success' : 'module-badge--muted'}`}>
                              {subject.is_active ? tr("Đang hoạt động") : tr("Ngừng hoạt động")}
                            </span>
                          </td>
                          <td style={{ textAlign: 'center' }}>
                            <button
                              className="module-icon-button"
                              type="button"
                              onClick={() => setTopicSubject(subject)}
                              aria-label={(lang === 'en' ? `Topic repository for ${subject.name}` : `Kho Topic của ${subject.name}`)}
                              title={tr("Quản lý Kho Canonical Topic môn học")}
                              style={{ color: 'var(--color-primary)' }}
                            >
                              <span className="material-symbols-outlined">category</span>
                            </button>
                          </td>
                          {/* Cột Thao tác */}
                          <td>
                            <div className="module-row__actions" style={{ justifyContent: 'center' }}>
                              {subject.is_active ? (
                                <>
                                  <button className="module-icon-button" type="button" onClick={() => { setFormError(''); setModal({ type: 'edit', subject }); }} aria-label={(lang === 'en' ? `Edit ${subject.name}` : `Sửa ${subject.name}`)} title={tr("Sửa môn học")}><span className="material-symbols-outlined">edit</span></button>
                                  <button className="module-icon-button module-icon-button--danger" type="button" disabled={deletingId !== ''} onClick={() => remove(subject)} aria-label={(lang === 'en' ? `Deactivate ${subject.name}` : `Ngừng sử dụng ${subject.name}`)} title={tr("Ngừng sử dụng")}><span className="material-symbols-outlined">delete</span></button>
                                </>
                              ) : (
                                <button className="module-icon-button" type="button" disabled={deletingId !== ''} onClick={() => restore(subject)} aria-label={(lang === 'en' ? `Restore ${subject.name}` : `Khôi phục ${subject.name}`)} title={tr("Khôi phục môn học")}><span className="material-symbols-outlined">restore_from_trash</span></button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {!loading && total > 0 && (
                <div className="shrink-0 module-pagination border-t border-slate-100 bg-slate-50/50 p-3 px-5 flex items-center justify-between">
                  <span className="text-xs text-slate-500">{tr("Hiển thị")} {(page - 1) * limit + 1}–{Math.min(page * limit, total)} {tr("trong")} {total} {tr("môn học")}</span>
                  <div className="module-pagination__buttons flex items-center gap-2">
                    <button className="btn btn-secondary h-8 px-3 text-xs" type="button" disabled={page === 1} onClick={() => setPage((value) => value - 1)}>{tr("Trước")}</button>
                    <button className="btn btn-secondary h-8 px-3 text-xs" type="button" disabled={page >= totalPages} onClick={() => setPage((value) => value + 1)}>{tr("Sau")}</button>
                  </div>
                </div>
              )}
            </>
          )
        ) : (
          filteredDepartments.length === 0 ? (
            <div className="flex-1 flex items-center justify-center p-8">
              <div className="text-center">
                <div className="inline-flex p-3 rounded-full bg-slate-100 text-slate-500 mb-2">
                  <span className="material-symbols-outlined text-2xl">apartment</span>
                </div>
                <h2 className="text-sm font-semibold text-slate-700">{tr("Chưa có Khoa / Bộ môn phù hợp")}</h2>
                <p className="text-xs text-slate-500 mt-1">{tr("Thêm Khoa mới để gán cho môn học, giảng viên và sinh viên.")}</p>
              </div>
            </div>
          ) : (
            <div className="flex-1 min-h-0 overflow-y-auto overflow-x-auto">
              <table className="module-table w-full">
                <thead className="sticky top-0 bg-slate-50 z-10 border-b border-slate-200">
                  <tr>
                    <th className="sticky top-0 bg-slate-50 z-10 border-b border-slate-200">{tr("Khoa / Bộ môn")}</th>
                    <th className="sticky top-0 bg-slate-50 z-10 border-b border-slate-200 whitespace-nowrap">{tr("Môn học trực thuộc")}</th>
                    <th className="sticky top-0 bg-slate-50 z-10 border-b border-slate-200 whitespace-nowrap">{tr("Nhân sự & Sinh viên")}</th>
                    <th className="sticky top-0 bg-slate-50 z-10 border-b border-slate-200 whitespace-nowrap">{tr("Trạng thái")}</th>
                    <th className="sticky top-0 bg-slate-50 z-10 border-b border-slate-200 text-center whitespace-nowrap" aria-label={tr("Thao tác")}>{tr("Thao tác")}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredDepartments.map((dept) => (
                    <tr key={dept.id} style={{ opacity: dept.is_active === false ? 0.65 : 1 }}>
                      <td>
                        <div className="module-code">{dept.code}</div>
                        <div className="module-primary-text">{dept.name}</div>
                      </td>
                      <td>
                        <div className="module-badges">
                          <button
                            type="button"
                            className="module-badge"
                            style={{ cursor: 'pointer', background: 'var(--color-primary-light)', color: 'var(--color-primary)', border: '1px solid rgba(37, 99, 235, 0.2)' }}
                            onClick={() => {
                              setDepartmentFilter(dept.id);
                              setPage(1);
                              setActiveTab('subjects');
                            }}
                            title={(lang === 'en' ? `Filter subjects by department ${dept.code}` : `Lọc danh sách môn học thuộc khoa ${dept.code}`)}
                          >
                            <span className="material-symbols-outlined" style={{ fontSize: 15 }}>menu_book</span>
                            {dept.subject_count ?? 0} {tr("môn học")}
                          </button>
                          <button
                            type="button"
                            className="module-badge module-badge--muted"
                            style={{ cursor: 'pointer' }}
                            onClick={() => navigate(`/admin/classes?department=${encodeURIComponent(dept.code)}`)}
                            title={(lang === 'en' ? `View classes in department ${dept.code}` : `Xem các lớp học thuộc khoa ${dept.code}`)}
                          >
                            <span className="material-symbols-outlined" style={{ fontSize: 15 }}>class</span>
                            {dept.class_count ?? 0} {tr("lớp")}
                          </button>
                        </div>
                      </td>
                      <td>
                        <div className="module-badges">
                          <span className="module-badge">{dept.lecturer_count ?? 0} {tr("Giảng viên")}</span>
                          <span className="module-badge module-badge--muted">{dept.student_count ?? 0} {tr("Sinh viên")}</span>
                        </div>
                      </td>
                      <td>
                        <span className={`module-badge ${dept.is_active !== false ? 'module-badge--success' : 'module-badge--muted'}`}>
                          {dept.is_active !== false ? tr("Đang hoạt động") : tr("Ngừng hoạt động")}
                        </span>
                      </td>
                      <td>
                        <div className="module-row__actions" style={{ justifyContent: 'center' }}>
                          <button
                            className="module-icon-button"
                            type="button"
                            onClick={() => { setFormError(''); setDeptModal({ type: 'edit', department: dept }); }}
                            aria-label={(lang === 'en' ? `Edit ${dept.name}` : `Sửa ${dept.name}`)}
                            title={tr("Chỉnh sửa Khoa")}
                          >
                            <span className="material-symbols-outlined">edit</span>
                          </button>
                          <button
                            className={`module-icon-button ${dept.is_active !== false ? 'module-icon-button--danger' : ''}`}
                            type="button"
                            disabled={deletingId === dept.id}
                            onClick={() => handleToggleDepartment(dept)}
                            aria-label={dept.is_active !== false ? (lang === 'en' ? `Deactivate ${dept.name}` : `Ngừng hoạt động ${dept.name}`) : (lang === 'en' ? `Activate ${dept.name}` : `Kích hoạt ${dept.name}`)}
                            title={dept.is_active !== false ? tr("Ngừng hoạt động Khoa") : tr("Kích hoạt lại Khoa")}
                          >
                            <span className="material-symbols-outlined">
                              {dept.is_active !== false ? 'block' : 'restart_alt'}
                            </span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        )}
      </section>

      {/* 5. Modals */}
      {modal && (
        <SubjectModal
          subject={modal.subject}
          departments={departments}
          saving={saving}
          error={formError}
          onClose={() => !saving && setModal(null)}
          onSubmit={submitForm}
          onQuickCreateDepartment={handleQuickCreateDepartment}
        />
      )}

      {deptModal && (
        <DepartmentModal
          department={deptModal.department}
          saving={saving}
          error={formError}
          onClose={() => !saving && setDeptModal(null)}
          onSubmit={submitDepartmentForm}
        />
      )}

      {topicSubject && typeof document !== 'undefined' && createPortal(
        <TopicRepositoryModal
          subject={topicSubject}
          onClose={() => setTopicSubject(null)}
        />,
        document.body
      )}
    </div>
  );
}
