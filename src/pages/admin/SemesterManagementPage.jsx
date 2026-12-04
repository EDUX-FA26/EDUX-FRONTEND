import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import {
  activateSemester,
  closeSemester,
  createSemester,
  getSemesterCalendar,
  getSemesters,
  lockSemester,
  reopenSemester,
  updateSemester,
} from '../../services/semester.service';
import EduxAlert from '../../components/common/EduxAlert';
import { useLanguage } from '../../contexts/LanguageContext';
import semesterEnglish from './semesterEnglish';
import '../module-pages.css';

const EMPTY_FORM = {
  code: '',
  name: '',
  academic_year: '',
  start_date: '',
  end_date: '',
};

const toLocalInput = (value) => {
  if (!value) return '';
  const date = new Date(value);
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60_000).toISOString().slice(0, 16);
};

const toPayload = (form) => ({
  code: form.code.trim(),
  name: form.name.trim(),
  academic_year: form.academic_year.trim(),
  start_date: new Date(form.start_date).toISOString(),
  end_date: new Date(form.end_date).toISOString(),
});

const errorMessage = (error, fallback) => error.response?.data?.message || fallback;

function SemesterModal({ semester, saving, error, onClose, onSubmit }) {
  const { lang } = useLanguage();
  const tr = (text) => lang === 'en' ? (semesterEnglish[text] || text) : text;
  const [form, setForm] = useState(() => semester ? {
    code: semester.code,
    name: semester.name,
    academic_year: semester.academic_year,
    start_date: toLocalInput(semester.start_date),
    end_date: toLocalInput(semester.end_date),
  } : EMPTY_FORM);

  const change = (event) => {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  };

  const submit = (event) => {
    event.preventDefault();
    if (new Date(form.start_date) >= new Date(form.end_date)) return;
    onSubmit(toPayload(form));
  };

  const invalidDates = form.start_date && form.end_date
    && new Date(form.start_date) >= new Date(form.end_date);

  return typeof document !== 'undefined' ? createPortal(
    <div className="module-modal school-admin-semester-modal" style={{ zIndex: 9999, backdropFilter: 'blur(4px)' }} role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section className="module-modal__panel card" role="dialog" aria-modal="true" aria-labelledby="semester-modal-title">
        <div className="module-modal__header">
          <div>
            <h2 id="semester-modal-title">{semester ? tr("Cập nhật học kỳ") : tr("Tạo học kỳ mới")}</h2>
          </div>
          <button className="module-icon-button" type="button" onClick={onClose} aria-label={tr("Đóng biểu mẫu")}>
            <span className="material-symbols-outlined" aria-hidden="true">close</span>
          </button>
        </div>

        <form onSubmit={submit}>
          <div className="module-form-grid">
            <div className="module-field">
              <label htmlFor="semester-code">{tr("Mã học kỳ *")}</label>
              <input id="semester-code" className="module-input" name="code" value={form.code} onChange={change} maxLength={100} required autoFocus />
            </div>
            <div className="module-field">
              <label htmlFor="semester-year">{tr("Năm học *")}</label>
              <input id="semester-year" className="module-input" name="academic_year" value={form.academic_year} onChange={change} placeholder="2026-2027" maxLength={100} required />
            </div>
            <div className="module-field module-field--full">
              <label htmlFor="semester-name">{tr("Tên học kỳ *")}</label>
              <input id="semester-name" className="module-input" name="name" value={form.name} onChange={change} placeholder="Fall 2026" maxLength={255} required />
            </div>
            <div className="module-field">
              <label htmlFor="semester-start">{tr("Ngày bắt đầu *")}</label>
              <input id="semester-start" className="module-input" type="datetime-local" name="start_date" value={form.start_date} onChange={change} required />
            </div>
            <div className="module-field">
              <label htmlFor="semester-end">{tr("Ngày kết thúc *")}</label>
              <input id="semester-end" className="module-input" type="datetime-local" name="end_date" value={form.end_date} onChange={change} required />
              {invalidDates && <p className="module-field__hint" style={{ color: 'var(--color-danger)' }}>{tr("Ngày kết thúc phải sau ngày bắt đầu.")}</p>}
            </div>
          </div>

          {error && <div className="mt-4"><EduxAlert type="error" message={error} /></div>}

          <div className="module-modal__actions">
            <button className="btn btn-secondary" type="button" onClick={onClose}>{tr("Hủy")}</button>
            <button className="btn btn-primary" type="submit" disabled={saving || invalidDates}>
              {saving ? tr("Đang lưu...") : semester ? tr("Lưu thay đổi") : tr("Tạo học kỳ")}
            </button>
          </div>
        </form>
      </section>
    </div>,
    document.body
  ) : null;
}

export default function SemesterManagementPage() {
  const { lang } = useLanguage();
  const tr = (text) => lang === 'en' ? (semesterEnglish[text] || text) : text;
  const navigate = useNavigate();
  const [semesters, setSemesters] = useState([]);
  const [allSemesters, setAllSemesters] = useState([]);
  const [calendar, setCalendar] = useState(null);
  const [notice, setNotice] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [draftSearch, setDraftSearch] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modal, setModal] = useState(null);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState('');
  const limit = 10;

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { page, limit };
      if (search) params.search = search;
      if (status === 'active') params.is_active = 'true';
      if (status === 'closed') {
        params.is_active = 'false';
        params.is_locked = 'false';
      }
      if (status === 'current') params.in_session = 'true';
      if (status === 'locked') params.is_locked = 'true';
      const [response, summaryResponse, schoolCalendar] = await Promise.all([
        getSemesters(params),
        getSemesters({ page: 1, limit: 100 }),
        getSemesterCalendar(),
      ]);
      setSemesters(response.data || []);
      setTotal(response.pagination?.total ?? response.total ?? 0);
      setAllSemesters(summaryResponse.data || []);
      setCalendar(schoolCalendar);
    } catch (requestError) {
      setError(errorMessage(requestError, tr("Không thể tải danh sách học kỳ.")));
      setSemesters([]);
    } finally {
      setLoading(false);
    }
  }, [page, search, status, lang]);

  useEffect(() => { load(); }, [load]);

  const notifySemesterChanged = () => {
    window.dispatchEvent(new CustomEvent('edux:semester-updated'));
  };

  const openCreate = () => {
    setNotice('');
    setFormError('');
    setModal({ type: 'create', semester: null });
  };

  const openEdit = (semester) => {
    setFormError('');
    setModal({ type: 'edit', semester });
  };

  const submitForm = async (payload) => {
    setSaving(true);
    setFormError('');
    try {
      if (modal.type === 'edit') await updateSemester(modal.semester.id, payload);
      else await createSemester(payload);
      setNotice(modal.type === 'edit' ? tr('Đã cập nhật học kỳ.') : tr('Đã tạo học kỳ.'));
      setModal(null);
      await load();
      notifySemesterChanged();
    } catch (requestError) {
      setFormError(errorMessage(requestError, tr("Không thể lưu học kỳ.")));
    } finally {
      setSaving(false);
    }
  };

  const transition = async (semester, action) => {
    const labels = {
      activate: tr("kích hoạt"),
      close: tr("đóng"),
      reopen: tr("mở lại"),
      lock: tr("khóa vĩnh viễn"),
    };
    const notes = {
      activate: tr("Học kỳ này được ưu tiên hiển thị nếu các học kỳ của trường trùng thời gian."),
      close: tr("Học kỳ sẽ ngừng hoạt động và không còn là học kỳ hiện tại."),
      reopen: tr("Học kỳ sẽ được mở lại để tiếp tục quản lý lớp học hoặc đặt làm học kỳ hiện tại."),
      lock: tr("Học kỳ đã khóa không thể chỉnh sửa, mở lại hoặc kích hoạt lại."),
    };
    if (!window.confirm(lang === 'en' ? `Are you sure you want to ${labels[action]} “${semester.name}”?\n\n${notes[action]}` : `Bạn có chắc muốn ${labels[action]} “${semester.name}”?\n\n${notes[action]}`)) return;

    setBusyId(`${semester.id}:${action}`);
    setError('');
    try {
      if (action === 'activate') await activateSemester(semester.id);
      if (action === 'close') await closeSemester(semester.id);
      if (action === 'reopen') await reopenSemester(semester.id);
      if (action === 'lock') await lockSemester(semester.id);
      await load();
      notifySemesterChanged();
    } catch (requestError) {
      setError(errorMessage(requestError, lang === 'en' ? `Unable to ${labels[action]} the semester.` : `Không thể ${labels[action]} học kỳ.`));
    } finally {
      setBusyId('');
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / limit));
  const currentSemester = calendar?.current;
  const headerSemester = currentSemester || calendar?.upcoming;
  const openCount = allSemesters.filter((item) => item.is_active && !item.is_locked).length;
  const lockedCount = allSemesters.filter((item) => item.is_locked).length;

  return (
    <div className="w-full max-w-[1600px] mx-auto min-w-0 h-[calc(100vh-var(--dashboard-header-height,64px))] overflow-hidden flex flex-col px-4 sm:px-5 lg:px-6 xl:px-8 pt-4 pb-4 box-border animate-fade-in">
      {/* 2. Page Header */}
      <header className="shrink-0 bg-gradient-to-r from-[#FFEDD5] via-[#FED7AA]/90 to-[#FDBA74]/85 border border-orange-300/80 rounded-2xl px-5 py-4 shadow-xs mb-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 m-0 tracking-tight">{tr("Quản lý học kỳ")}</h1>
          <p className="text-sm text-slate-700 font-medium mt-1 m-0">{tr("Thiết lập lịch và quản lý vòng đời các học kỳ.")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            className="h-10 px-4 rounded-xl bg-white/95 hover:bg-white border border-orange-200/80 text-xs sm:text-sm font-semibold text-slate-800 hover:text-[#EA580C] shadow-2xs transition inline-flex items-center gap-2 cursor-pointer"
            type="button"
            onClick={() => navigate('/admin/classes')}
          >
            <span className="material-symbols-outlined text-lg" aria-hidden="true">school</span>
            <span>{tr("Quản lý Lớp học")}</span>
          </button>
          <button
            className="h-10 px-4 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs sm:text-sm font-semibold shadow-xs transition inline-flex items-center gap-2 cursor-pointer"
            type="button"
            onClick={openCreate}
          >
            <span className="material-symbols-outlined text-lg" aria-hidden="true">add</span>
            <span>{tr("Thêm học kỳ")}</span>
          </button>
        </div>
      </header>

      {/* 3. 4 thẻ thống kê mảnh (Compact KPI Strip - cao ~56px) */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 shrink-0 mb-3">
        <div className="bg-white rounded-xl border border-slate-200 py-2.5 px-4 flex flex-col justify-center min-h-[56px] shadow-2xs">
          <div className="text-xs font-medium text-slate-500">{tr("Học kỳ hiện tại")}</div>
          <div className="text-sm sm:text-base font-bold text-slate-900 truncate mt-0.5" title={headerSemester?.name}>
            {headerSemester ? `${currentSemester ? '' : tr('Sắp tới') + ' · '}${headerSemester.code}` : tr("Chưa có học kỳ đang diễn ra")}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 py-2.5 px-4 flex flex-col justify-center min-h-[56px] shadow-2xs">
          <div className="text-xs font-medium text-slate-500">{tr("Tổng số học kỳ")}</div>
          <div className="text-base sm:text-lg font-bold text-slate-900 mt-0.5">
            {allSemesters.length || total}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 py-2.5 px-4 flex flex-col justify-center min-h-[56px] shadow-2xs">
          <div className="text-xs font-medium text-slate-500">{tr("Học kỳ đang mở")}</div>
          <div className="text-base sm:text-lg font-bold text-emerald-600 mt-0.5">
            {openCount}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 py-2.5 px-4 flex flex-col justify-center min-h-[56px] shadow-2xs">
          <div className="text-xs font-medium text-slate-500">{tr("Học kỳ đã khóa")}</div>
          <div className="text-base sm:text-lg font-bold text-rose-600 mt-0.5">
            {lockedCount}
          </div>
        </div>
      </section>

      {/* 4. Gọn hóa thanh tìm kiếm & lọc */}
      <form
        className="shrink-0 flex flex-wrap items-center gap-2.5 mb-3"
        onSubmit={(event) => {
          event.preventDefault();
          setPage(1);
          setSearch(draftSearch.trim());
        }}
      >
        <div className="relative flex-1 min-w-[180px] sm:min-w-[220px]">
          <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none text-base" style={{ fontSize: '18px' }} aria-hidden="true">
            search
          </span>
          <label className="sr-only" htmlFor="semester-search">{tr("Tìm học kỳ")}</label>
          <input
            id="semester-search"
            className="h-9 w-full bg-white border border-slate-200 rounded-xl pl-9 pr-3.5 text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100 transition"
            value={draftSearch}
            onChange={(event) => setDraftSearch(event.target.value)}
            placeholder={tr("Tìm theo mã, tên hoặc năm học")}
            maxLength={100}
          />
        </div>
        <label className="sr-only" htmlFor="semester-status">{tr("Lọc trạng thái")}</label>
        <select
          id="semester-status"
          className="h-9 bg-white border border-slate-200 rounded-xl px-3 text-sm font-medium text-slate-700 focus:outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100 transition cursor-pointer shrink-0"
          value={status}
          onChange={(event) => { setStatus(event.target.value); setPage(1); }}
        >
          <option value="all">{tr("Tất cả trạng thái")}</option>
          <option value="current">{tr("Đang diễn ra")}</option>
          <option value="active">{tr("Đang mở")}</option>
          <option value="closed">{tr("Đã đóng (chưa khóa)")}</option>
          <option value="locked">{tr("Đã khóa")}</option>
        </select>
        <button className="btn btn-secondary h-9 px-4 rounded-xl text-sm font-medium shrink-0" type="submit">
          {tr("Lọc dữ liệu")}
        </button>
      </form>

      {/* Alert Error */}
      {error && <div className="shrink-0 mb-3"><EduxAlert type="error" message={error} /></div>}
      {notice && <EduxAlert className="shrink-0 mb-3" type="success" message={notice} onClose={() => setNotice('')} />}

      {/* 5. Bảng danh sách học kỳ (cuộn nội bộ + sticky header) */}
      <section className="flex-1 min-h-0 bg-white rounded-2xl border border-slate-200 flex flex-col overflow-hidden shadow-xs" aria-label={tr("Danh sách học kỳ")}>
        {loading ? (
          <div className="module-state"><div><div className="module-state__icon"><span className="material-symbols-outlined">progress_activity</span></div><h2>{tr("Đang tải học kỳ...")}</h2></div></div>
        ) : semesters.length === 0 ? (
          <div className="module-state"><div><div className="module-state__icon"><span className="material-symbols-outlined">calendar_month</span></div><h2>{tr("Chưa có học kỳ phù hợp")}</h2><p>{tr("Thay đổi bộ lọc hoặc tạo học kỳ mới để bắt đầu quản lý lịch đào tạo.")}</p></div></div>
        ) : (
          <div className="flex-1 min-h-0 overflow-y-auto overflow-x-auto [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-slate-300 hover:[&::-webkit-scrollbar-thumb]:bg-slate-400">
            <table className="module-table w-full">
              <thead className="sticky top-0 bg-white z-10 border-b border-slate-200">
                <tr>
                  <th className="sticky top-0 bg-slate-50 z-10 border-b border-slate-200">{tr("Học kỳ")}</th>
                  <th className="sticky top-0 bg-slate-50 z-10 border-b border-slate-200 whitespace-nowrap">{tr("Thời gian")}</th>
                  <th className="sticky top-0 bg-slate-50 z-10 border-b border-slate-200 whitespace-nowrap">{tr("Quy mô lớp học")}</th>
                  <th className="sticky top-0 bg-slate-50 z-10 border-b border-slate-200 whitespace-nowrap">{tr("Trạng thái")}</th>
                  <th className="sticky top-0 bg-slate-50 z-10 border-b border-slate-200 text-right whitespace-nowrap" aria-label={tr("Thao tác")} />
                </tr>
              </thead>
              <tbody>
                {semesters.map((semester) => (
                  <tr key={semester.id}>
                    <td><div className="module-code">{semester.code}</div><div className="module-primary-text">{semester.name}</div><div className="module-secondary-text">{tr("Năm học")} {semester.academic_year}</div></td>
                    <td><div className="module-primary-text">{new Date(semester.start_date).toLocaleDateString(lang === 'en' ? 'en-US' : 'vi-VN')} – {new Date(semester.end_date).toLocaleDateString(lang === 'en' ? 'en-US' : 'vi-VN')}</div><div className="module-secondary-text">{tr("Cập nhật")} {new Date(semester.updated_at).toLocaleDateString(lang === 'en' ? 'en-US' : 'vi-VN')}</div></td>
                    <td>
                      <div className="module-badges">
                        <button
                          type="button"
                          className="module-badge"
                          style={{ cursor: 'pointer', background: 'var(--color-primary-light)', color: 'var(--color-primary)', border: '1px solid rgba(37, 99, 235, 0.2)' }}
                          onClick={() => navigate(`/admin/classes?semester=${encodeURIComponent(semester.code)}`)}
                          title={lang === 'en' ? `View classes for semester ${semester.code}` : `Xem các lớp thuộc học kỳ ${semester.code}`}
                        >
                          <span className="material-symbols-outlined" style={{ fontSize: 15 }}>class</span>
                          {semester.class_count ?? 0} {tr("lớp học")}
                        </button>
                        <span className="module-badge module-badge--muted">
                          <span className="material-symbols-outlined" style={{ fontSize: 15 }}>groups</span>
                          {semester.student_count ?? 0} {tr("SV")}
                        </span>
                      </div>
                    </td>
                    <td><div className="module-badges">
                      {semester.is_in_session && <span className="module-badge module-badge--success"><span className="material-symbols-outlined" style={{ fontSize: 15 }}>check_circle</span>{tr("Đang diễn ra")}</span>}
                      {semester.id === calendar?.upcoming?.id && <span className="module-badge">{tr('Sắp tới')}</span>}
                      <span className={`module-badge ${semester.is_active ? '' : 'module-badge--muted'}`}>{semester.is_active ? tr("Đang mở") : tr("Đã đóng")}</span>
                      {semester.is_locked && <span className="module-badge module-badge--danger"><span className="material-symbols-outlined" style={{ fontSize: 15 }}>lock</span>{tr("Đã khóa")}</span>}
                    </div></td>
                    <td><div className="module-row__actions">
                      <button className="module-icon-button" type="button" onClick={() => openEdit(semester)} disabled={semester.is_locked} aria-label={lang === 'en' ? `Edit ${semester.name}` : `Sửa ${semester.name}`} title={tr("Sửa học kỳ")}><span className="material-symbols-outlined">edit</span></button>
                      {semester.is_active && !semester.is_current && <button className="module-icon-button" type="button" onClick={() => transition(semester, 'activate')} disabled={busyId !== '' || semester.is_locked} aria-label={lang === 'en' ? `Activate ${semester.name}` : `Kích hoạt ${semester.name}`} title={tr("Đặt làm học kỳ hiện tại")}><span className="material-symbols-outlined">play_circle</span></button>}
                      {semester.is_active && <button className="module-icon-button" type="button" onClick={() => transition(semester, 'close')} disabled={busyId !== '' || semester.is_locked} aria-label={lang === 'en' ? `Close ${semester.name}` : `Đóng ${semester.name}`} title={tr("Đóng học kỳ")}><span className="material-symbols-outlined">event_busy</span></button>}
                      {!semester.is_active && !semester.is_locked && (
                        <>
                          <button className="module-icon-button" type="button" onClick={() => transition(semester, 'reopen')} disabled={busyId !== ''} aria-label={lang === 'en' ? `Reopen ${semester.name}` : `Mở lại ${semester.name}`} title={tr("Mở lại học kỳ")}><span className="material-symbols-outlined">restart_alt</span></button>
                          <button className="module-icon-button module-icon-button--danger" type="button" onClick={() => transition(semester, 'lock')} disabled={busyId !== ''} aria-label={lang === 'en' ? `Lock ${semester.name}` : `Khóa ${semester.name}`} title={tr("Khóa vĩnh viễn học kỳ")}><span className="material-symbols-outlined">lock</span></button>
                        </>
                      )}
                    </div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {!loading && total > 0 && (
          <div className="shrink-0 module-pagination border-t border-slate-100 bg-slate-50/50 p-3 px-5 flex items-center justify-between">
            <span>{tr("Hiển thị")} {(page - 1) * limit + 1}–{Math.min(page * limit, total)} {tr("trong")} {total} {tr("học kỳ")}</span>
            <div className="module-pagination__buttons flex gap-2">
              <button className="btn btn-secondary h-8 px-3 text-xs" type="button" disabled={page === 1} onClick={() => setPage((value) => value - 1)}>{tr("Trước")}</button>
              <button className="btn btn-secondary h-8 px-3 text-xs" type="button" disabled={page >= totalPages} onClick={() => setPage((value) => value + 1)}>{tr("Sau")}</button>
            </div>
          </div>
        )}
      </section>

      {modal && <SemesterModal semester={modal.semester} saving={saving} error={formError} onClose={() => !saving && setModal(null)} onSubmit={submitForm} />}
    </div>
  );
}
