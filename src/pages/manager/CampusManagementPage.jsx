import React, { useEffect, useRef, useState } from "react";
import {
  ArrowLeft, ArrowRight, Building2, CreditCard, FileCheck, GraduationCap, Hash, History, LifeBuoy, Lock, Mail, MapPin,
  Package, Pencil, Phone, Plus, RefreshCw, Search, Send, ShieldAlert, Unlock, UserCog, X,
} from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import EduxAlert from "../../components/common/EduxAlert";
import CampusSupportPanel from "../../components/platform/CampusSupportPanel";
import ManagerLayout from "../../components/platform/ManagerLayout";
import SuperadminLayout from "../../components/platform/SuperadminLayout";
import { useLanguage } from "../../contexts/LanguageContext";
import {
  assignCampusManager, createSchool, editCampus, getCampusAssignments, getManagers, getPlans, getSchools,
  inviteSchoolAdmin, lockSchool, proposeCampusPlan, resendCampusConfirmationEmail, resendCampusVerification,
  suspendSchool, unlockSchool, unsuspendSchool, updateCampusContact,
} from "../../services/platformApi";

// Cùng bảng màu với Dashboard SuperAdmin. Dùng biến CSS cho nền/viền/chữ để vẫn chạy chế độ tối.
const card = "min-w-0 rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-xs sm:p-6";
const tile = "min-w-0 rounded-2xl border border-[var(--color-border)] bg-[var(--color-primary-bg)] p-3 text-left";
const control = "h-10 w-full min-w-0 rounded-xl border border-[var(--color-border-medium)] bg-[var(--color-surface)] px-3 text-sm text-[var(--color-ink)] shadow-xs focus:border-[#f27024] focus:outline-none focus:ring-1 focus:ring-[#f27024]";
const buttonBase = "inline-flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-4 py-2 text-sm font-semibold shadow-xs transition disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-[#f27024]";
const button = `${buttonBase} border-[var(--color-border-medium)] bg-[var(--color-surface)] text-[var(--color-ink)] hover:border-[#f27024] hover:text-[#EA580C]`;
const primary = `${buttonBase} border-transparent bg-[#EA580C] text-white hover:bg-[#C2410C]`;
const heroButton = `${buttonBase} border-orange-200/80 bg-white/95 text-slate-800 hover:bg-white hover:text-[#EA580C]`;
const statusTone = {
  active: "bg-emerald-50 text-emerald-700 border-emerald-200",
  pending_setup: "bg-amber-50 text-amber-700 border-amber-200",
  suspended: "bg-red-50 text-red-700 border-red-200",
  locked: "bg-red-50 text-red-700 border-red-200",
  archived: "bg-stone-100 text-stone-600 border-stone-200",
};
const localeText = (lang) => (vi, en) => lang === "en" ? en : vi;
const campusStatuses = ["active", "pending_setup", "suspended", "locked", "archived"];


// Ô thông tin: có onEdit thì bấm vào để sửa, không có thì chỉ xem.
function InfoTile({ icon: Icon, label, children, onEdit, editLabel, wide = false }) {
  const Tag = onEdit ? "button" : "div";
  return (
    <Tag
      {...(onEdit ? { type: "button", onClick: onEdit, title: editLabel } : {})}
      className={`${tile} ${wide ? "col-span-full" : ""} group flex items-start gap-3 ${onEdit ? "cursor-pointer transition motion-safe:hover:-translate-y-0.5 hover:border-[#f27024] hover:shadow-md focus-visible:outline-2 focus-visible:outline-[#f27024]" : ""}`}
    >
      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[var(--color-surface)] text-[#f27024] shadow-xs">
        <Icon className="size-4" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[11px] font-semibold text-[var(--color-ink-soft)]">{label}</span>
        <span className="mt-0.5 block [overflow-wrap:anywhere] text-sm font-bold text-[var(--color-ink)]">{children || "—"}</span>
      </span>
      {onEdit && <Pencil className="size-3.5 shrink-0 text-[var(--color-ink-soft)] group-hover:text-[#EA580C]" aria-hidden="true" />}
    </Tag>
  );
}

function StudentMeter({ count, limit }) {
  const percent = limit ? Math.min(100, Math.round((count / limit) * 100)) : 0;
  return (
    <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-[var(--color-border-medium)]/50" aria-hidden="true">
      <span className="block h-full rounded-full bg-gradient-to-r from-[#FDBA74] to-[#EA580C]" style={{ width: `${percent}%` }} />
    </span>
  );
}

function Field({ label, name, defaultValue, type = "text", required = true, readOnly = false, children, hint, placeholder, wide = false, optionalLabel = "" }) {
  return (
    <label className={`grid min-w-0 content-start gap-2 text-sm font-semibold text-[var(--color-ink-muted)] ${wide ? "col-span-full" : ""}`}>
      <span>{label} {required ? <span className="text-[#EA580C]">*</span> : optionalLabel}</span>
      {children
        ? <select name={name} className={control} defaultValue={defaultValue} required={required}>{children}</select>
        : <input name={name} placeholder={placeholder} className={control} type={type} min={type === "number" ? 1 : undefined} max={type === "number" ? 10000000 : undefined} defaultValue={defaultValue} required={required} readOnly={readOnly} />}
      {hint && <span className="text-xs font-normal leading-relaxed text-[var(--color-ink-muted)]">{hint}</span>}
    </label>
  );
}

function CreateCampusFields({ tr, busy }) {
  const form = useRef(null);
  const [preset, setPreset] = useState("");
  const [size, setSize] = useState("");
  const suggestions = [["DN", "Đà Nẵng", "Da Nang"], ["HN", "Hà Nội", "Hanoi"], ["HCM", "TP. Hồ Chí Minh", "Ho Chi Minh City"], ["CT", "Cần Thơ", "Can Tho"], ["QN", "Quy Nhơn", "Quy Nhon"]];
  return <fieldset ref={form} disabled={busy} className="grid min-w-0 gap-5">
    <p className="text-xs text-[var(--color-ink-muted)]">{tr("Các trường có dấu * là bắt buộc. Kiểm tra email trước khi gửi.", "Fields marked * are required. Verify the email before sending.")}</p>
    <section className="grid gap-4 rounded-2xl border border-[var(--color-border)] p-4 sm:p-5">
      <div><h3 className="font-bold text-[var(--color-ink)]">01 · {tr("Thông tin định danh", "Campus identity")}</h3><p className="text-xs text-[var(--color-ink-muted)]">{tr("Chọn gợi ý hoặc nhập thông tin chính thức.", "Choose a suggestion or enter official details.")}</p></div>
      <div className="flex flex-wrap gap-2">{suggestions.map(([id,vi,en]) => <button key={id} type="button" aria-pressed={preset===id} className={`${button} !min-h-9 !px-3 ${preset===id ? "!border-[#EA580C] !text-[#EA580C]" : ""}`} onClick={()=>{const f=form.current; f.querySelector('[name=code]').value=`FPT-${id}`; f.querySelector('[name=name]').value=`FPT University ${tr(vi,en)}`;setPreset(id);}}>{tr(vi,en)}</button>)}</div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field name="code" label={tr("Mã cơ sở", "Campus code")} placeholder="FPT-DN" hint={tr("Mã ngắn, duy nhất; kiểm tra trước khi lưu.", "Use a short, unique code; verify before saving.")} />
        <Field name="name" label={tr("Tên cơ sở", "Campus name")} placeholder="FPT University" hint={tr("Tên chính thức của cơ sở.", "Official campus name.")} />
        <Field wide name="address" label={tr("Địa chỉ", "Address")} placeholder={tr("Số nhà, đường, phường, tỉnh/thành phố", "Street, ward, city/province")} />
      </div>
    </section>
    <section className="grid gap-4 rounded-2xl border border-[var(--color-border)] p-4 sm:p-5">
      <div><h3 className="font-bold">{tr("Người đại diện và quy mô", "Representative and capacity")}</h3></div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field name="representativeEmail" type="email" label={tr("Email đại diện và đăng nhập School Admin", "Representative and School Admin sign-in email")} hint={tr("EDUX gửi thỏa thuận, liên kết xác nhận và lời mời quản trị đến địa chỉ này.", "EDUX sends the agreement, verification link and School Admin invitation to this address.")} />
        <div className="grid content-start gap-2"><Field name="projectedStudentCount" type="number" label={tr("Số sinh viên dự kiến", "Projected student count")} placeholder="5000" hint={tr("Dùng để tư vấn gói dịch vụ.", "Used to recommend a service plan.")} />
        <div className="flex flex-wrap gap-1.5">{[1000,2000,5000,10000].map(n=><button key={n} type="button" aria-pressed={size===String(n)} className={`${button} !min-h-8 !px-2 !text-xs ${size===String(n)?"!border-[#EA580C] !text-[#EA580C]":""}`} onClick={()=>{form.current.querySelector('[name=projectedStudentCount]').value=n;setSize(String(n));}}>{n.toLocaleString(tr("vi-VN","en-US"))}</button>)}</div></div>
      </div>
    </section>
    <p className="rounded-2xl border border-[#f27024]/40 bg-[var(--color-primary-bg)] p-4 text-sm">{tr("Sau khi xác nhận qua email, người đại diện nhận lời mời đăng nhập School Admin để thiết lập cơ sở và chọn gói. Superadmin có thể phân công Manager hỗ trợ.", "After confirming by email, the representative receives the School Admin invitation to complete setup and choose a plan. A Superadmin can assign a Manager to support the campus.")}</p>
  </fieldset>;
}

export default function CampusManagementPage({ superadmin = false }) {
  const { lang } = useLanguage();
  const tr = localeText(lang);
  const Layout = superadmin ? SuperadminLayout : ManagerLayout;
  const [params, setParams] = useSearchParams();
  const search = params.get("search") || "";
  const status = params.get("status") || "";
  const page = Math.max(1, Math.min(1000000, Math.floor(Number(params.get("page"))) || 1));
  const [items, setItems] = useState([]);
  const [managers, setManagers] = useState([]);
  const [plans, setPlans] = useState([]);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [refresh, setRefresh] = useState(0);
  const [editor, setEditor] = useState(null);
  const [selected, setSelected] = useState(null);
  const [tab, setTab] = useState("overview");
  const [history, setHistory] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState(false);
  const [optionsLoading, setOptionsLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const dialog = useRef(null);
  const editAction = editor?.action;

  function updateFilters(filters) {
    const next = { search, status, page: 1, ...filters };
    setParams(Object.fromEntries(Object.entries(next).filter(([, value]) => value)));
  }

  useEffect(() => {
    let live = true;
    setLoading(true);
    setListError(false);
    getSchools({ search, page, limit: 20, status: status || undefined }).then((schools) => {
      if (!live) return;
      setItems(schools.data.items);
      setPages(schools.data.pagination.totalPages);
      setTotal(schools.data.pagination.total);
    }).catch(() => {
      if (live) setListError(true);
    }).finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [search, status, page, refresh, superadmin]);

  const needsManagers = editAction === "assign";
  const needsPlans = editAction === "propose";
  useEffect(() => {
    if (!needsManagers && !needsPlans) return;
    let live = true;
    setOptionsLoading(true);
    setManagers([]);
    setPlans([]);
    const request = needsManagers ? getManagers({ limit: 1000, status: true }) : getPlans(false);
    request.then(({ data }) => {
      if (!live) return;
      if (needsManagers) setManagers(data.items.filter((manager) => manager.is_active));
      else setPlans(data);
    }).catch(() => {
      if (live) setFeedback({ type: "error", message: localeText(lang)("Không tải được dữ liệu biểu mẫu.", "Could not load form options.") });
    }).finally(() => { if (live) setOptionsLoading(false); });
    return () => { live = false; };
  }, [needsManagers, needsPlans, lang]);

  // Đồng bộ cơ sở đang mở với dữ liệu mới sau khi lưu.
  useEffect(() => {
    setSelected((current) => current && (items.find((item) => item.id === current.id) || current));
  }, [items]);

  const dialogOpen = Boolean(editor || selected);
  useEffect(() => {
    const node = dialog.current;
    if (!node) return;
    if (dialogOpen && !node.open) node.showModal();
    else if (!dialogOpen && node.open) node.close();
  }, [dialogOpen]);

  async function submit(event) {
    event.preventDefault();
    const input = Object.fromEntries(new FormData(event.currentTarget));
    const id = editor.school?.id;
    setBusy(true);
    setFeedback(null);
    try {
      let invitation;
      let verification;
      let confirmationEmail;
      switch (editor.action) {
        case "create": {
          const { data } = await createSchool(input);
          verification = data.verification;
          break;
        }
        case "verify": verification = (await resendCampusVerification(id)).data; break;
        case "confirmationEmail": confirmationEmail = (await resendCampusConfirmationEmail(id)).data; break;
        case "edit": await editCampus(id, input); break;
        case "contact": await updateCampusContact(id, input); break;
        case "assign": await assignCampusManager(id, { managerId: input.managerId, approveExisting: input.approved === "on" }); break;
        case "invite": invitation = (await inviteSchoolAdmin(id, input.adminEmail)).data; break;
        case "propose": await proposeCampusPlan(id, input.planId); break;
        case "lock": await lockSchool(id, input.reason); break;
        case "unlock": await unlockSchool(id); break;
        case "suspend": await suspendSchool(id, input.reason); break;
        case "restore": await unsuspendSchool(id); break;
      }
      setEditor(null);
      setRefresh((value) => value + 1);
      setFeedback({
        type: [verification, invitation, confirmationEmail].some((email) => email && !email.emailSent) ? "error" : "success",
        message: confirmationEmail
          ? confirmationEmail.emailSent
            ? tr("Đã gửi email xác nhận đến ", "Confirmation email sent to ") + confirmationEmail.recipientEmail
            : tr("Chưa gửi được email xác nhận. Kiểm tra địa chỉ người nhận và thử lại.", "Could not send the confirmation email. Check the recipient address and try again.")
          : verification
          ? verification.emailSent
            ? tr("Đã gửi liên kết xác nhận triển khai đến ", "Deployment confirmation link sent to ") + verification.recipientEmail
            : tr("Đã lưu hồ sơ. Hãy dùng Gửi lại xác minh để thử lại email.", "Campus saved. Use Resend verification to retry delivery.")
          : invitation
          ? invitation.emailSent
            ? tr("Đã gửi lời mời đến ", "Invitation sent to ") + invitation.recipientEmail
            : tr("Đã lưu cơ sở. Chưa gửi được email, hãy dùng nút gửi lại lời mời.", "Campus saved. Email delivery failed. Use the invitation action to retry.")
          : tr("Đã lưu thay đổi.", "Changes saved."),
      });
    } catch (error) {
      setFeedback({ type: "error", message: error.response?.data?.message || tr("Thao tác không thành công.", "The request failed.") });
    } finally {
      setBusy(false);
    }
  }

  const labels = {
    create: tr("Thêm cơ sở được phê duyệt", "Add approved campus"),
    edit: tr("Sửa danh mục", "Edit catalogue"),
    contact: tr("Cập nhật liên hệ", "Update contact details"),
    assign: tr("Phân công Manager", "Assign Manager"),
    propose: tr("Đề xuất gói", "Propose plan"),
    invite: tr("Gửi lời mời School Admin", "Send School Admin invitation"),
    verify: tr("Gửi lại xác minh", "Resend verification"),
    confirmationEmail: tr("Gửi email xác nhận", "Send confirmation email"),
    lock: tr("Khóa cơ sở", "Lock campus"),
    unlock: tr("Mở khóa", "Unlock"),
    suspend: tr("Đình chỉ", "Suspend"),
    restore: tr("Khôi phục", "Restore"),
  };
  const states = {
    active: tr("Đang hoạt động", "Active"),
    pending_setup: tr("Chờ kích hoạt", "Pending activation"),
    suspended: tr("Đình chỉ", "Suspended"),
    locked: tr("Đã khóa", "Locked"),
    accepted: tr("Đã tiếp nhận", "Accepted"),
    pending: tr("Đang chờ", "Pending"),
    expired: tr("Hết hạn", "Expired"),
    cancelled: tr("Đã thu hồi", "Revoked"),
    success: tr("Đã thanh toán", "Paid"),
    failed: tr("Thất bại", "Failed"),
    refunded: tr("Đã hoàn tiền", "Refunded"),
    archived: tr("Đã lưu trữ", "Archived"),
    new: tr("Mới", "New"),
    confirmed: tr("Đã xác nhận", "Confirmed"),
    revoked: tr("Đã thu hồi", "Revoked"),
    not_sent: tr("Chưa gửi", "Not sent"),
    not_required: tr("Cơ sở có trước luồng xác nhận", "Campus predates verification"),
  };
  const openEditor = (action, school) => {
    setFeedback(null);
    setEditor({ action, school });
  };
  const openCampus = (campus) => {
    setFeedback(null);
    setEditor(null);
    setTab("overview");
    setSelected(campus);
  };
  const closeDialog = () => {
    setEditor(null);
    setSelected(null);
  };
  const statusBadge = (campus) => (
    <span className={`max-w-full rounded-full border px-2.5 py-1 text-center text-xs font-semibold [overflow-wrap:anywhere] ${statusTone[campus.fpt_approved_at ? campus.status : "pending_setup"] || statusTone.archived}`}>
      {campus.deployment_representative_email && !campus.deployment_verified_at ? tr("Chờ xác nhận triển khai", "Awaiting deployment confirmation")
        : !campus.fpt_approved_at ? tr("Chờ xác minh FPT", "Awaiting FPT verification")
        : superadmin && !campus.campus_initialized_at && campus.status === "pending_setup" ? tr("Chờ triển khai", "Awaiting setup")
        : states[campus.status] || campus.status}
    </span>
  );
  const school = editor?.school;
  const subtitle = superadmin
    ? tr("Theo dõi triển khai, phân công và tình trạng dịch vụ của từng cơ sở.", "Track deployment, assignments and service status across campuses.")
    : tr("Theo dõi hồ sơ, lời mời và gói dịch vụ của các cơ sở bạn phụ trách.", "Track profiles, invitations and plans for your assigned campuses.");
  const locale = lang === "en" ? "en-US" : "vi-VN";
  const money = new Intl.NumberFormat(locale, { style: "currency", currency: "VND" });

  async function showHistory(campus) {
    setTab("history");
    setHistory({ campus, entries: null });
    try {
      const result = await getCampusAssignments(campus.id);
      setHistory((current) => current?.campus.id === campus.id ? { campus, entries: result.data } : current);
    } catch (error) {
      setHistory((current) => current?.campus.id === campus.id ? null : current);
      setFeedback({ type: "error", message: error.response?.data?.message || tr("Không tải được lịch sử phân công.", "Could not load assignment history.") });
    }
  }

  const workflow = selected ? [
    ...(selected.deployment_representative_email ? [{ label: tr("Xác nhận triển khai", "Deployment confirmation"), done: Boolean(selected.deployment_verified_at) }] : []),
    { label: tr("Phân công Manager", "Manager assignment"), done: Boolean(selected.manager_email) },
    ...(superadmin ? [{ label: tr("Khởi tạo cơ sở", "Campus setup"), done: Boolean(selected.campus_initialized_at) }] : []),
    { label: tr("Tiếp nhận quyền School Admin", "School Admin acceptance"), done: selected.invitation_status === "accepted" },
    { label: tr("Hoàn tất hồ sơ", "Complete profile"), done: Boolean(selected.setup_completed) },
    { label: tr("Chấp thuận điều khoản", "Accept terms"), done: Boolean(selected.accepted_terms_version) },
    { label: tr("Thanh toán", "Payment"), done: selected.latest_payment_status === "success" },
    { label: tr("Kích hoạt dịch vụ", "Activate service"), done: selected.status === "active" },
  ] : [];
  const alertBox = feedback && <div role="status"><EduxAlert type={feedback.type} message={feedback.message} onClose={() => setFeedback(null)} /></div>;

  // Quyền thao tác trên cơ sở đang mở
  const isOpenStatus = Boolean(selected) && ["active", "pending_setup"].includes(selected.status);
  const canEdit = superadmin && Boolean(selected?.fpt_approved_at);
  const awaitingVerification = Boolean(selected?.deployment_representative_email && !selected.deployment_verified_at);
  const canManage = !superadmin && isOpenStatus && Boolean(selected?.fpt_approved_at) && !awaitingVerification;
  const canAssign = superadmin && !awaitingVerification;
  const canResendVerification = superadmin && awaitingVerification && selected.status === "pending_setup";
  const canSendConfirmationEmail = superadmin && Boolean(selected?.deployment_verified_at && selected.deployment_representative_email);
  const canInvite = superadmin
    ? isOpenStatus && !selected?.deployment_representative_email && Boolean(selected?.campus_initialized_at)
    : canManage && (!selected.deployment_representative_email || selected.invitation_status !== "accepted");
  const inviteAction = canInvite ? "invite" : null;
  const edit = (action, allowed) => allowed ? () => openEditor(action, selected) : undefined;

  const nextStep = !selected ? null
    : canResendVerification ? { action: "verify", text: tr("Đang chờ người đại diện xác nhận triển khai.", "Waiting for the representative to confirm deployment.") }
    : canAssign && !selected.manager_email ? { action: "assign", text: tr("Hãy phân công Manager phụ trách cơ sở.", "Assign a Manager to handle this campus.") }
    : null;

  const tabs = [
    { id: "overview", label: tr("Tổng quan", "Overview"), icon: Building2 },
    { id: "actions", label: tr("Thao tác", "Actions"), icon: UserCog },
    superadmin
      ? { id: "history", label: tr("Lịch sử phân công", "Assignment history"), icon: History }
      : { id: "support", label: tr("Yêu cầu hỗ trợ", "Support requests"), icon: LifeBuoy },
  ];

  const actionCards = !selected ? [] : (superadmin ? [
    ...(canAssign ? ["assign"] : []),
    ...(canResendVerification ? ["verify"] : []),
    ...(canSendConfirmationEmail ? ["confirmationEmail"] : []),
    ...(inviteAction ? [inviteAction] : []),
    ...(canEdit ? ["edit"] : []),
    ...(selected.status === "locked" ? ["unlock"] : selected.status === "suspended" ? ["restore"] : selected.status === "archived" ? [] : ["lock", "suspend"]),
  ] : [
    ...(inviteAction ? [inviteAction] : []),
    ...(canManage ? ["contact", "propose"] : []),
  ]);
  const actionMeta = {
    assign: [UserCog, tr("Chọn Manager phụ trách cơ sở.", "Choose the Manager for this campus.")],
    edit: [Pencil, tr("Đổi mã, tên, địa chỉ cơ sở.", "Change code, name and address.")],
    lock: [Lock, tr("Khóa cơ sở, cần nhập lý do.", "Lock this campus. A reason is required.")],
    suspend: [ShieldAlert, tr("Đình chỉ dịch vụ, cần nhập lý do.", "Suspend service. A reason is required.")],
    unlock: [Unlock, tr("Mở khóa cơ sở.", "Unlock this campus.")],
    restore: [RefreshCw, tr("Khôi phục cơ sở đã đình chỉ.", "Restore the suspended campus.")],
    invite: [Send, tr("Gửi hoặc gửi lại lời mời.", "Send or resend the invitation.")],
    verify: [Send, tr("Cấp liên kết xác nhận mới và thu hồi liên kết cũ.", "Issue a new confirmation link and revoke the previous one.")],
    confirmationEmail: [Mail, tr("Gửi lại thông báo đã xác nhận cho người đại diện cơ sở.", "Resend the deployment confirmation to the campus representative.")],
    contact: [Phone, tr("Địa chỉ, email, điện thoại.", "Address, email and phone.")],
    propose: [Package, tr("Chọn gói đề xuất cho cơ sở.", "Pick a plan to propose.")],
  };

  return (
    <Layout>
      <section className="mx-auto flex w-full max-w-[1800px] min-w-0 flex-col gap-5 px-3 py-4 sm:px-5 sm:py-6 lg:px-6 xl:px-8">
        <header className="flex flex-col gap-4 rounded-2xl border border-orange-300/80 bg-gradient-to-r from-[#FFEDD5] via-[#FED7AA]/90 to-[#FDBA74]/85 px-5 py-4 shadow-xs xl:flex-row xl:items-center xl:justify-between">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1 rounded-full border border-orange-200 bg-white px-2.5 py-0.5 text-xs font-semibold text-[#EA580C]">
              <Building2 className="size-3.5" aria-hidden="true" />
              {superadmin ? tr("Cổng Điều Hành Cấp Cao (SuperAdmin)", "Executive Portal (SuperAdmin)") : tr("Cổng Quản lý (Manager)", "Manager Portal")}
            </span>
            <h1 className="m-0 mt-1.5 text-[clamp(1.25rem,2.4vw,1.8rem)] font-bold tracking-tight !text-slate-900">{superadmin ? tr("Danh mục cơ sở FPT", "FPT campus catalogue") : tr("Cơ sở được phân công", "Assigned campuses")}</h1>
            <p className="m-0 mt-0.5 text-sm font-medium text-slate-700">{subtitle}</p>
          </div>
          <div className="flex min-w-0 flex-wrap gap-2.5 [&>button]:flex-auto sm:[&>button]:flex-none">
            <button type="button" className={heroButton} disabled={loading} onClick={() => setRefresh((value) => value + 1)}>
              <RefreshCw className={`size-4 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />{tr("Làm mới", "Refresh")}
            </button>
            {superadmin && <button type="button" className={primary} onClick={() => openEditor("create")}><Plus className="size-4" aria-hidden="true" />{labels.create}</button>}
          </div>
        </header>
        {!dialogOpen && alertBox}
        <section className={`${card} !rounded-2xl`}>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div><h2 className="text-base font-bold">{tr("Danh sách cơ sở", "Campus directory")}</h2><p className="text-xs text-[var(--color-ink-muted)]">{tr("Tìm kiếm, lọc trạng thái và chọn cơ sở để xem chi tiết.", "Search, filter and select a campus to view details.")}</p></div>
            <span className="rounded-xl bg-[var(--color-primary-bg)] px-3 py-2 text-sm font-bold text-[#EA580C]">{loading || listError ? "—" : total} {tr("cơ sở", "campuses")}</span>
          </div>
          <div className="flex flex-col gap-3">
          <form className="flex flex-wrap items-center gap-2.5" key={search} onSubmit={(event) => {
            event.preventDefault();
            updateFilters({ search: new FormData(event.currentTarget).get("search").trim() });
          }}>
            <div className="relative min-w-0 basis-full flex-1 sm:basis-48">
              <Search className="pointer-events-none absolute left-3 top-3 size-4 text-[var(--color-ink-soft)]" aria-hidden="true" />
              <input name="search" type="text" className={`${control} !pl-9`} defaultValue={search}
                placeholder={tr("Tìm tên hoặc mã cơ sở", "Search by campus name or code")} aria-label={tr("Tìm tên hoặc mã cơ sở", "Search by campus name or code")} />
            </div>
            <button type="submit" className={primary}><Search className="size-4" aria-hidden="true" />{tr("Tìm kiếm", "Search")}</button>
            {(search || status) && <button type="button" className={button} onClick={()=>updateFilters({search:"",status:""})}>{tr("Xóa bộ lọc", "Clear filters")}</button>}
          </form>
          <div className="flex flex-wrap gap-2" role="group" aria-label={tr("Trạng thái cơ sở", "Campus status")}>
            {["", ...campusStatuses].map((value) => (
              <button type="button" key={value || "all"} aria-pressed={status === value} onClick={() => updateFilters({ status: value })}
                className={`cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${status === value ? "border-transparent bg-[#EA580C] text-white shadow-xs" : "border-[var(--color-border-medium)] bg-[var(--color-surface)] text-[var(--color-ink-muted)] hover:border-[#f27024] hover:text-[#EA580C]"}`}>
                {value ? states[value] : tr("Tất cả", "All")}
              </button>
            ))}
          </div>
        </div>
        </section>
        {!loading && !listError && <p className="text-xs font-semibold text-[var(--color-ink-soft)]" role="status">
          {lang === "en" ? `${total} matching campuses` : `${total} cơ sở phù hợp`}
        </p>}
        {loading ? <p className={card} role="status">{tr("Đang tải cơ sở…", "Loading campuses…")}</p> : listError
          ? <EduxAlert type="error" message={tr("Không tải được danh sách cơ sở. Hãy bấm Làm mới để thử lại.", "Could not load campuses. Select Refresh to retry.")} />
          : items.length === 0
          ? <div className={`${card} grid justify-items-center gap-3 text-center`}><Building2 className="size-10 text-[#EA580C]"/><h3 className="font-bold">{tr("Chưa có cơ sở phù hợp", "No matching campuses")}</h3><p className="text-sm text-[var(--color-ink-muted)]">{tr("Thử đổi bộ lọc hoặc tìm theo mã cơ sở.", "Try changing filters or searching by campus code.")}</p>{(search || status) ? <button className={button} onClick={()=>updateFilters({search:"",status:""})}>{tr("Xóa bộ lọc", "Clear filters")}</button> : superadmin && <button className={primary} onClick={()=>openEditor("create")}>{labels.create}</button>}</div>
          : <div className="grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,19rem),1fr))] gap-4">
            {items.map((campus) => (
              <button type="button" key={campus.id} onClick={() => openCampus(campus)} aria-haspopup="dialog"
                className={`${card} group flex cursor-pointer flex-col gap-4 text-left transition motion-safe:hover:-translate-y-1 hover:border-[#f27024] hover:shadow-lg focus-visible:outline-2 focus-visible:outline-[#f27024]`}>
                <span className="flex w-full flex-wrap items-start justify-between gap-3">
                  <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--color-primary-bg)] text-[#f27024] transition group-hover:bg-[#EA580C] group-hover:text-white">
                    <Building2 className="size-6" aria-hidden="true" />
                  </span>
                  {statusBadge(campus)}
                </span>
                <span className="block">
                  <span className="block [overflow-wrap:anywhere] text-lg font-extrabold tracking-tight text-[var(--color-ink)]">{campus.name || campus.code}</span>
                  <span className="mt-0.5 block [overflow-wrap:anywhere] text-xs text-[var(--color-ink-muted)]">{campus.code}{campus.address ? ` · ${campus.address}` : ""}</span>
                </span>
                <span className="block">
                  <span className="flex justify-between gap-2 text-xs text-[var(--color-ink-muted)]">
                    <span>{tr("Sinh viên đang hoạt động", "Active students")}</span>
                    <strong className="text-[var(--color-ink)]">{campus.student_count ?? 0}{campus.student_limit != null ? ` / ${campus.student_limit}` : ""}</strong>
                  </span>
                  <StudentMeter count={campus.student_count ?? 0} limit={campus.student_limit} />
                </span>
                <span className="grid gap-1.5 text-xs text-[var(--color-ink-muted)]">
                  <span className="flex min-w-0 items-center gap-2"><UserCog className="size-3.5 shrink-0 text-[#f27024]" aria-hidden="true" /><span className="min-w-0 [overflow-wrap:anywhere]">{campus.manager_email || tr("Chưa có Manager", "No Manager")}</span></span>
                  <span className="flex min-w-0 items-center gap-2"><Package className="size-3.5 shrink-0 text-[#f27024]" aria-hidden="true" /><span className="min-w-0 [overflow-wrap:anywhere]">{campus.plan_name || tr("Chưa có gói", "No plan")}</span></span>
                </span>
                <span className="mt-auto flex w-full items-center justify-end gap-1 border-t border-[var(--color-border)] pt-3 text-xs font-bold text-[#EA580C]">
                  {tr("Xem và điều chỉnh", "View and manage")}<ArrowRight className="size-3.5 transition group-hover:translate-x-1" aria-hidden="true" />
                </span>
              </button>
            ))}
          </div>}
        {!listError && pages > 1 && <nav className="flex flex-wrap items-center justify-center gap-3 rounded-2xl border border-[var(--color-border)] p-3" aria-label={tr("Phân trang", "Pagination")}>
          <button className={button} disabled={loading || page <= 1} onClick={() => updateFilters({ page: page - 1 })}>{tr("Trước", "Previous")}</button>
          <span>{page} / {pages}</span>
          <button className={button} disabled={loading || page >= pages} onClick={() => updateFilters({ page: page + 1 })}>{tr("Sau", "Next")}</button>
        </nav>}
        <dialog ref={dialog} aria-labelledby="campus-dialog-title"
          onCancel={(event) => { event.preventDefault(); if (!busy) { if (editor && selected) setEditor(null); else closeDialog(); } }}
          onClose={closeDialog}
          onMouseDown={(event) => { if (event.target === event.currentTarget && !editor) closeDialog(); }}
          className={`m-auto max-h-[96dvh] w-[calc(100%_-_1rem)] ${editor ? "max-w-[760px]" : "max-w-[1000px]"} sm:max-h-[92dvh] sm:w-[calc(100%_-_3rem)] overflow-hidden rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface)] p-0 text-[var(--color-ink)] shadow-2xl backdrop:bg-slate-900/50 backdrop:backdrop-blur-sm outline-none`}>
          {dialogOpen && <div className="flex max-h-[96dvh] min-w-0 flex-col sm:max-h-[92dvh]">
            <div className="flex shrink-0 items-start gap-3 border-b border-orange-300/80 bg-gradient-to-r from-[#FFEDD5] via-[#FED7AA] to-[#FDBA74] px-5 py-4">
              {editor && selected && <button type="button" className={`${heroButton} !px-2.5`} disabled={busy} onClick={() => setEditor(null)} aria-label={tr("Quay lại", "Back")}><ArrowLeft className="size-4" aria-hidden="true" /></button>}
              <div className="min-w-0 flex-1">
                <h2 id="campus-dialog-title" className="[overflow-wrap:anywhere] text-lg font-extrabold !text-slate-900">{editor ? labels[editor.action] : selected.name || selected.code}</h2>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs font-medium text-slate-700">
                  {selected ? <>{editor && <span>{selected.name}</span>}<span>{selected.code}</span>{statusBadge(selected)}</> : <span>{tr("Điền thông tin cơ sở mới", "Enter the new campus details")}</span>}
                </div>
              </div>
              <button type="button" className={`${heroButton} !px-2.5`} disabled={busy} onClick={closeDialog} aria-label={tr("Đóng", "Close")}><X className="size-4" aria-hidden="true" /></button>
            </div>

            {!editor && <div className="flex shrink-0 gap-1 overflow-x-auto border-b border-[var(--color-border)] px-4" role="tablist">
              {tabs.map(({ id, label, icon: Icon }) => (
                <button type="button" role="tab" key={id} aria-selected={tab === id}
                  onClick={() => { setFeedback(null); if (id === "history") showHistory(selected); else setTab(id); }}
                  className={`flex shrink-0 cursor-pointer items-center gap-1.5 border-b-2 px-3 py-3 text-sm font-semibold transition ${tab === id ? "border-[#EA580C] text-[#EA580C]" : "border-transparent text-[var(--color-ink-muted)] hover:text-[#EA580C]"}`}>
                  <Icon className="size-4" aria-hidden="true" />{label}
                </button>
              ))}
            </div>}

            <div className="min-h-0 min-w-0 flex-1 space-y-5 overflow-y-auto overscroll-contain p-3 sm:p-5 lg:p-6">
              {alertBox}
              {editor ? (
              <form onSubmit={submit} className="grid gap-4" key={`${editAction}-${school?.id}`}>
            {editAction === "create" ? <CreateCampusFields tr={tr} busy={busy} /> : <div className="grid min-w-0 gap-4 sm:grid-cols-2">
              {editAction === "edit" && <>
                <Field name="code" label={tr("Mã cơ sở", "Campus code")} defaultValue={school?.code} readOnly={Boolean(school?.campus_initialized_at)} />
                <Field name="name" label={tr("Tên cơ sở", "Campus name")} defaultValue={school?.name} />
              </>}
              {["edit", "contact"].includes(editAction) && <Field name="address" label={tr("Địa chỉ", "Address")} defaultValue={school?.address || ""} />}
              {editAction === "contact" && <>
                <Field name="contactEmail" type="email" label={tr("Email liên hệ", "Contact email")} defaultValue={school.contact_email || ""} />
                <Field name="contactPhone" type="tel" label={tr("Điện thoại liên hệ", "Contact phone")} required={false} defaultValue={school.contact_phone || ""} />
              </>}
              {editAction === "invite" && <Field name="adminEmail" type="email" label={tr("Email School Admin", "School Admin email")} defaultValue={school?.deployment_representative_email || school?.onboarding_admin_email || ""} readOnly={Boolean(school?.deployment_representative_email)} />}
              {editAction === "confirmationEmail" && <p className="sm:col-span-2 [overflow-wrap:anywhere]">{tr("Gửi thông báo đã xác nhận đến", "Send the deployment confirmation to")} <strong>{school.deployment_representative_email}</strong>.</p>}
              {editAction === "verify" && <p className="break-words sm:col-span-2">{tr("Gửi liên kết mới đến", "Send a new link to")} <strong>{school.deployment_representative_email}</strong>.</p>}
              {needsPlans && !optionsLoading && (
                <Field name="planId" label={tr("Gói đề xuất", "Proposed plan")} defaultValue={school.proposed_plan_id || ""}>
                  <option value="">{tr("Chọn gói", "Select a plan")}</option>
                  {plans.map((plan) => <option key={plan.id} value={plan.id}>{plan.name} · {plan.student_limit ?? "—"}</option>)}
                </Field>
              )}
              {needsManagers && !optionsLoading && (
                <Field name="managerId" label="Manager" defaultValue={managers.some((manager) => manager.id === school.manager_user_id) ? school.manager_user_id : ""}>
                  <option value="">{tr("Chọn Manager đang hoạt động", "Select an active Manager")}</option>
                  {managers.map((manager) => <option key={manager.id} value={manager.id}>{manager.full_name || manager.email}</option>)}
                </Field>
              )}
              {editAction === "assign" && !school.fpt_approved_at && (
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" name="approved" className="size-4 accent-[#EA580C]" required />
                  {tr("Xác nhận đây là cơ sở FPT được phép triển khai", "Confirm that this FPT campus is approved for deployment")}
                </label>
              )}
              {["lock", "suspend"].includes(editAction) && <Field name="reason" label={tr("Lý do", "Reason")} />}
            </div>}
            {(needsManagers || needsPlans) && optionsLoading && <p role="status">{tr("Đang tải lựa chọn…", "Loading options…")}</p>}
            <div className="sticky bottom-0 z-10 flex flex-wrap justify-end gap-2 border-t border-[var(--color-border)] bg-[var(--color-surface)] py-3 [&>button]:flex-auto sm:[&>button]:flex-none">
              <button type="submit" className={primary} disabled={busy || (needsManagers && (optionsLoading || !managers.length)) || (needsPlans && (optionsLoading || !plans.length))}>{busy ? tr("Đang lưu…", "Saving…") : editAction === "create" ? tr("Tạo hồ sơ và gửi xác minh", "Create and send verification") : labels[editAction]}</button>
              <button type="button" className={button} disabled={busy} onClick={() => selected ? setEditor(null) : closeDialog()}>{tr("Hủy", "Cancel")}</button>
            </div>
          </form>
              ) : tab === "overview" ? <>
                <section className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 sm:p-5">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <div><h3 className="text-base font-bold">{tr("Tiến độ triển khai", "Deployment checklist")}</h3><p className="text-xs text-[var(--color-ink-muted)]">{tr("Theo dõi từng điều kiện từ hồ sơ đến kích hoạt.", "Track each condition from registration to activation.")}</p></div>
                    <span className="rounded-full bg-[var(--color-primary-bg)] px-3 py-1 text-xs font-bold text-[#EA580C]">{workflow.filter(step => step.done).length}/{workflow.length}</span>
                  </div>
                  <ol className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,10rem),1fr))] gap-2">
                    {workflow.map((step, index) => <li key={index} className="flex min-w-0 items-center gap-2 rounded-xl border border-[var(--color-border)] p-3 text-xs font-semibold">
                      <span className={`flex size-7 shrink-0 items-center justify-center rounded-full ${step.done ? "bg-emerald-100 text-emerald-700" : "bg-[var(--color-primary-bg)] text-[#EA580C]"}`}>{step.done ? <FileCheck className="size-4" /> : index + 1}</span>
                      <span className="min-w-0 [overflow-wrap:anywhere]">{step.label}<span className="mt-1 block font-normal text-[var(--color-ink-muted)]">{step.done ? tr("Hoàn tất", "Complete") : tr("Chưa hoàn tất", "Incomplete")}</span></span>
                    </li>)}
                  </ol>
                </section>
                {nextStep && <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#f27024]/40 bg-[var(--color-primary-bg)] p-4">
                  <p className="text-sm font-semibold">{nextStep.text}</p>
                  <button type="button" className={primary} onClick={() => openEditor(nextStep.action, selected)}>{labels[nextStep.action]}</button>
                </div>}
                {!superadmin && selected.invitation_status === "accepted" && <Link className={`${button} min-h-11`} to={`/manager/notifications?schoolId=${encodeURIComponent(selected.id)}`}>
                  <Send className="size-4 shrink-0" aria-hidden="true" />{tr("Gửi thông báo cho School Admin", "Notify the School Admin")}
                </Link>}
                {(canEdit || canManage || superadmin) && <p className="flex items-center gap-1.5 text-xs text-[var(--color-ink-soft)]"><Pencil className="size-3" aria-hidden="true" />{tr("Bấm vào ô có biểu tượng bút để chỉnh sửa.", "Select a tile with a pencil to edit it.")}</p>}
                <div className="grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,16rem),1fr))] gap-3">
                  <InfoTile icon={Hash} label={tr("Mã cơ sở", "Campus code")} onEdit={edit("edit", canEdit)} editLabel={labels.edit}>{selected.code}</InfoTile>
                  <InfoTile icon={Building2} label={tr("Tên cơ sở", "Campus name")} onEdit={edit("edit", canEdit)} editLabel={labels.edit}>{selected.name}</InfoTile>
                  <InfoTile wide icon={MapPin} label={tr("Địa chỉ", "Address")} onEdit={superadmin ? edit("edit", canEdit) : edit("contact", canManage)} editLabel={superadmin ? labels.edit : labels.contact}>{selected.address}</InfoTile>
                  {selected.deployment_representative_email && <InfoTile icon={Mail} label={tr("Email đăng nhập School Admin", "School Admin sign-in email")}>{selected.deployment_representative_email}</InfoTile>}
                  <InfoTile icon={Mail} label={tr("Email liên hệ", "Contact email")} onEdit={edit("contact", canManage)} editLabel={labels.contact}>{selected.contact_email}</InfoTile>
                  <InfoTile icon={Phone} label={tr("Điện thoại liên hệ", "Contact phone")} onEdit={edit("contact", canManage)} editLabel={labels.contact}>{selected.contact_phone}</InfoTile>
                  <InfoTile icon={FileCheck} label={tr("Xác nhận triển khai", "Deployment verification")} onEdit={edit("verify", canResendVerification)} editLabel={labels.verify}>
                    {states[selected.deployment_verification_status]}
                  </InfoTile>
                  {canSendConfirmationEmail && <div className="flex items-center">
                    <button type="button" className={`${button} min-h-11`} onClick={() => openEditor("confirmationEmail", selected)}>
                      <Mail className="size-4 shrink-0" aria-hidden="true" />{labels.confirmationEmail}
                    </button>
                  </div>}
                  <InfoTile icon={UserCog} label="Manager" onEdit={edit("assign", canAssign)} editLabel={labels.assign}>
                    {selected.manager_email && <>{selected.manager_email}{selected.manager_active === false && <span className="block text-xs">{tr("Đã vô hiệu hóa", "Inactive")}</span>}</>}
                  </InfoTile>
                  <InfoTile icon={Send} label={tr("Lời mời School Admin", "School Admin invitation")} onEdit={edit(inviteAction, Boolean(inviteAction))} editLabel={inviteAction && labels[inviteAction]}>{states[selected.invitation_status]}</InfoTile>
                  <InfoTile icon={GraduationCap} label={tr("Sinh viên đang hoạt động", "Active students")}>
                    {selected.student_count ?? 0}{selected.student_limit != null ? ` / ${selected.student_limit}` : ""}
                    <StudentMeter count={selected.student_count ?? 0} limit={selected.student_limit} />
                  </InfoTile>
                  <InfoTile icon={FileCheck} label={tr("Hồ sơ cơ sở", "Campus profile")}>{selected.setup_completed ? tr("Đã hoàn tất", "Completed") : tr("Chưa hoàn tất", "Incomplete")}</InfoTile>
                  <InfoTile icon={Package} label={tr("Gói hợp đồng", "Subscription plan")}>
                    {selected.plan_name && <>{selected.plan_name}{selected.subscription_end_date && <span className="block text-xs font-medium text-[var(--color-ink-muted)]">
                      {selected.subscription_status === "expired" ? tr("Đã hết hạn", "Expired") : tr("Hạn đến", "Ends")} · {new Date(selected.subscription_end_date).toLocaleDateString(locale, { timeZone: "Asia/Ho_Chi_Minh" })}
                    </span>}</>}
                  </InfoTile>
                  <InfoTile icon={Package} label={tr("Gói đề xuất", "Proposed plan")} onEdit={edit("propose", canManage)} editLabel={labels.propose}>{selected.proposed_plan_name}</InfoTile>
                  <InfoTile icon={CreditCard} label={tr("Giao dịch gần nhất", "Latest transaction")}>
                    {selected.latest_payment_status && <>{states[selected.latest_payment_status] || selected.latest_payment_status}{selected.latest_payment_amount != null &&
                      <span className="block text-xs tabular-nums">{money.format(Number(selected.latest_payment_amount))}</span>}</>}
                  </InfoTile>
                  <InfoTile icon={FileCheck} label={tr("Điều khoản đã chấp thuận", "Accepted terms")}>{selected.accepted_terms_version && `v${selected.accepted_terms_version}`}</InfoTile>
                </div>
              </> : tab === "actions" ? (
                actionCards.length === 0 ? <p className="py-8 text-center text-sm text-[var(--color-ink-muted)]">{tr("Không có thao tác khả dụng cho cơ sở này.", "No actions are available for this campus.")}</p>
                : <div className="grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,16rem),1fr))] gap-3">
                  {actionCards.map((action) => {
                    const [Icon, hint] = actionMeta[action];
                    const danger = ["lock", "suspend"].includes(action);
                    return (
                      <button type="button" key={action} onClick={() => openEditor(action, selected)}
                        className={`${tile} flex cursor-pointer items-center gap-3 transition motion-safe:hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-2 focus-visible:outline-[#f27024] ${danger ? "hover:border-red-400" : "hover:border-[#f27024]"}`}>
                        <span className={`flex size-10 shrink-0 items-center justify-center rounded-xl shadow-xs ${danger ? "bg-red-50 text-red-600" : "bg-[var(--color-surface)] text-[#f27024]"}`}><Icon className="size-5" aria-hidden="true" /></span>
                        <span className="min-w-0"><span className="block text-sm font-bold">{labels[action]}</span><span className="block text-xs text-[var(--color-ink-muted)]">{hint}</span></span>
                      </button>
                    );
                  })}
                </div>
              ) : tab === "support" ? (
                <CampusSupportPanel key={selected.id} campusId={selected.id} onClose={() => setTab("overview")} />
              ) : history?.campus.id !== selected.id ? (
                <button type="button" className={button} onClick={() => showHistory(selected)}>{tr("Tải lại lịch sử", "Reload history")}</button>
              ) : history.entries === null ? <p role="status">{tr("Đang tải…", "Loading…")}</p>
                : history.entries.length === 0 ? <p className="py-8 text-center text-sm text-[var(--color-ink-muted)]">{tr("Chưa có lần phân công nào.", "No assignments yet.")}</p>
                : <ol className="ml-2 border-l-2 border-[var(--color-border-medium)]">
                  {history.entries.map((entry) => (
                    <li className="relative pb-4 pl-5 last:pb-0" key={entry.id}>
                      <span className={`absolute -left-[7px] top-1.5 size-3 rounded-full ${entry.ended_at ? "bg-[var(--color-border-medium)]" : "bg-[#EA580C]"}`} aria-hidden="true" />
                      <p className="[overflow-wrap:anywhere] text-sm font-bold">{entry.email}</p>
                      <p className="text-xs text-[var(--color-ink-muted)]">
                        {new Date(entry.assigned_at).toLocaleString(locale)}{" — "}{entry.ended_at ? new Date(entry.ended_at).toLocaleString(locale) : tr("Hiện tại", "Current")}
                      </p>
                    </li>
                  ))}
                </ol>}
            </div>
          </div>}
        </dialog>
      </section>
    </Layout>
  );
}
