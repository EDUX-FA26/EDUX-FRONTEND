import React, { useEffect, useState } from "react";
import EduxAlert from "../common/EduxAlert";
import { useLocation } from "react-router-dom";
import api from "../../config/axios.config";
import { useLanguage } from "../../contexts/LanguageContext";

const field = "min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2";
const action = "min-h-11 rounded-xl border border-[var(--color-border)] px-4 py-2 font-semibold hover:border-orange-500 disabled:opacity-50";

export default function CampusSupportPanel({ campusId, onClose }) {
  const { lang } = useLanguage();
  const tr = (vi, en) => lang === "en" ? en : vi;
  const [requests, setRequests] = useState([]);
  const { hash } = useLocation();
  const linkedSupport = hash === "#campus-support";
  const [open, setOpen] = useState(Boolean(campusId) || linkedSupport);
  const [category, setCategory] = useState("support");
  const [feedback, setFeedback] = useState("");
  useEffect(() => { if (linkedSupport) setOpen(true); }, [linkedSupport]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const path = campusId ? `/platform/schools/${campusId}/support` : "/schools/support";

  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoading(true);
    api.get(path, { schoolScoped: !campusId }).then(({ data }) => {
      if (active) setRequests(data.data);
    }).catch((err) => {
      if (active) setError(err.response?.data?.message || (lang === "en" ? "Could not load support requests." : "Không tải được yêu cầu hỗ trợ."));
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [path, open, campusId, lang]);

  async function save(event, requestId) {
    event.preventDefault();
    const form = event.currentTarget;
    setError("");
    setFeedback("");
    setSaving(true);
    try {
      const payload = Object.fromEntries(new FormData(form));
      const { data } = requestId
        ? await api.patch(`${path}/${requestId}`, payload)
        : await api.post(path, payload, { schoolScoped: true });
      setRequests((items) => requestId ? items.map((item) => item.id === requestId ? data.data : item) : [data.data, ...items]);
      if (requestId) {
        setFeedback(tr("Đã lưu phản hồi và gửi thông báo cho School Admin.", "Response saved and School Admin notified."));
      } else {
        form.reset();
        setCategory("support");
        setFeedback(data.data.managerNotified
          ? tr("Đã gửi yêu cầu và thông báo cho Manager phụ trách.", "Request sent and the assigned Manager notified.")
          : tr("Đã lưu yêu cầu. Cơ sở đang chờ Superadmin phân công Manager.", "Request saved. The campus is awaiting Manager assignment."));
      }
    } catch (err) {
      setError(err.response?.data?.message || tr("Không lưu được yêu cầu hỗ trợ.", "Could not save the support request."));
    } finally {
      setSaving(false);
    }
  }

  const statuses = {
    open: tr("Mới", "Open"),
    in_progress: tr("Đang xử lý", "In progress"),
    resolved: tr("Đã xử lý", "Resolved"),
  };
  return (
    <section id="campus-support" className="mb-4 grid gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-bold">{tr("Hỗ trợ cơ sở", "Campus support")}</h2>
        <div className="flex flex-wrap gap-2">
          {!campusId && <button className={`${action} bg-orange-700 text-white`} type="button" onClick={() => { setCategory("plan_upgrade"); setOpen(true); }}>
            {tr("Yêu cầu nâng cấp gói", "Request a plan upgrade")}
          </button>}
          <button className={action} type="button" aria-expanded={open} onClick={onClose || (() => setOpen(!open))}>
            {open ? tr("Đóng", "Close") : tr("Xem yêu cầu hỗ trợ", "View support requests")}
          </button>
        </div>
      </div>
      {open && <>
        {error && <EduxAlert type="error" message={error} />}
        {feedback && <div role="status"><EduxAlert type="success" message={feedback} /></div>}
        {!campusId && <form className="grid gap-2" onSubmit={save}>
          <label className="grid gap-1">{tr("Loại yêu cầu", "Request type")}
            <select className={field} name="category" value={category} onChange={(event) => setCategory(event.target.value)}>
              <option value="support">{tr("Hỗ trợ vận hành", "Operational support")}</option>
              <option value="plan_upgrade">{tr("Yêu cầu nâng cấp gói", "Request a plan upgrade")}</option>
            </select>
          </label>
          {category === "support" && <label className="grid gap-1">{tr("Tiêu đề", "Subject")}<input className={field} name="subject" maxLength={200} required /></label>}
          <label className="grid gap-1">{tr("Nội dung", "Message")}<textarea className={field} name="message" maxLength={5000} rows={3} placeholder={category === "plan_upgrade" ? tr("Nhập gói hoặc số sinh viên cần quản lý", "Enter the plan or student capacity you need") : undefined} required /></label>
          <button className={`${action} justify-self-start bg-orange-700 text-white`} disabled={saving}>{tr("Gửi yêu cầu", "Send request")}</button>
        </form>}
        {loading ? <p role="status">{tr("Đang tải…", "Loading…")}</p> : requests.length
          ? requests.map((item) => (
            <details key={item.id} className="rounded-xl border border-[var(--color-border)] p-3">
              <summary className="cursor-pointer break-words font-semibold">{item.subject} · {statuses[item.status]}</summary>
              <p className="mt-2 whitespace-pre-wrap break-words">{item.message}</p>
              {item.resolution && <p className="mt-2 whitespace-pre-wrap break-words">{tr("Phản hồi", "Response")} · {item.resolution}</p>}
              {campusId && item.status !== "resolved" && <form className="mt-3 grid gap-2" onSubmit={(event) => save(event, item.id)}>
                <label className="grid gap-1">{tr("Trạng thái", "Status")}<select className={field} name="status">
                  <option value="in_progress">{statuses.in_progress}</option>
                  <option value="resolved">{statuses.resolved}</option>
                </select></label>
                <label className="grid gap-1">{tr("Phản hồi", "Response")}<textarea className={field} name="resolution" defaultValue={item.resolution || ""} maxLength={5000} rows={3} required /></label>
                <button type="submit" className={`${action} justify-self-start`} disabled={saving}>{tr("Cập nhật", "Update")}</button>
              </form>}
            </details>
          )) : <p>{tr("Chưa có yêu cầu hỗ trợ.", "No support requests yet.")}</p>}
      </>}
    </section>
  );
}
