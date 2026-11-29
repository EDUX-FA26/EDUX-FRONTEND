import React, { useCallback, useEffect, useState } from "react";
import ManagerLayout from "../../components/platform/ManagerLayout";
import { useLanguage } from "../../contexts/LanguageContext";
import { useSocket } from "../../contexts/SocketContext";
import { getPlatformNotifications, markPlatformNotificationRead, markAllPlatformNotificationsRead } from "../../services/platformNotificationApi";

export default function ManagerInboxPage() {
  const { lang } = useLanguage();
  const { socket } = useSocket() || {};
  const en = lang === "en";
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const limit = 20;
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await getPlatformNotifications({ page, limit });
      setItems(Array.isArray(result.data) ? result.data : []);
      setTotal(result.pagination?.total ?? 0);
      setUnread(result.unread_count ?? 0);
      setError(false);
    } catch (_) { setError(true); } finally { setLoading(false); }
  }, [page]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (!socket) return undefined;
    const receive = (item) => { if (item.notification_scope === "platform" && item.school_id == null) load(); };
    socket.on("new_notification", receive);
    return () => socket.off("new_notification", receive);
  }, [socket, load]);
  const mark = async (id) => { try { await markPlatformNotificationRead(id); window.dispatchEvent(new Event("platform-notifications-updated")); await load(); } catch (_) { setError(true); } };
  const markAll = async () => { try { await markAllPlatformNotificationsRead(); window.dispatchEvent(new Event("platform-notifications-updated")); await load(); } catch (_) { setError(true); } };
  return (
    <ManagerLayout><main className="w-full max-w-5xl mx-auto px-4 sm:px-6 py-6">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
        <div><h1 className="text-2xl font-bold text-[var(--color-ink)]">{en ? "Notifications" : "Thông báo"}</h1>
          <p className="text-sm text-[var(--color-ink-muted)] mt-1">{unread} {en ? "unread" : "thông báo chưa đọc"}</p></div>
        <div className="flex flex-wrap gap-2"><button type="button" onClick={load} className="rounded-lg border border-[var(--color-border)] px-3 py-2 text-sm">{en ? "Refresh" : "Làm mới"}</button>
          <button type="button" disabled={!unread} onClick={markAll} className="rounded-lg bg-orange-500 text-white px-3 py-2 text-sm disabled:opacity-50">{en ? "Mark all as read" : "Đánh dấu tất cả đã đọc"}</button></div>
      </div>
      {error && <p role="alert" className="rounded-lg bg-red-50 text-red-700 p-3 mb-4">{en ? "Unable to load or update notifications. Try again." : "Không thể tải hoặc cập nhật thông báo. Vui lòng thử lại."}</p>}
      <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] overflow-hidden">
        {loading ? <p className="p-8 text-center">{en ? "Loading..." : "Đang tải..."}</p> : !items.length && !error ? <p className="p-8 text-center text-[var(--color-ink-muted)]">{en ? "No notifications yet." : "Chưa có thông báo."}</p> : items.map((item) =>
          <article key={item.id} className="p-4 sm:p-5 border-b border-[var(--color-border)] last:border-0">
            <h2 className="font-semibold text-[var(--color-ink)] break-words">{item.title}{!item.is_read && <span className="inline-block ml-2 w-2 h-2 rounded-full bg-orange-500" />}</h2>
            <p className="text-sm text-[var(--color-ink-muted)] whitespace-pre-wrap break-words mt-1">{item.message}</p>
            <div className="flex flex-wrap items-center gap-3 mt-2 text-xs text-[var(--color-ink-muted)]"><time>{new Date(item.created_at).toLocaleString(en ? "en-US" : "vi-VN")}</time>
              {!item.is_read && <button type="button" onClick={() => mark(item.id)} className="text-orange-600 font-semibold">{en ? "Mark as read" : "Đánh dấu đã đọc"}</button>}</div>
          </article>)}
      </div>
      <div className="flex justify-between items-center gap-2 mt-4 text-sm"><button type="button" disabled={page <= 1 || loading} onClick={() => setPage((p) => p - 1)} className="disabled:opacity-40">{en ? "Previous" : "Trang trước"}</button>
        <span>{en ? "Page" : "Trang"} {page} / {Math.max(1, Math.ceil(total / limit))}</span><button type="button" disabled={page * limit >= total || loading} onClick={() => setPage((p) => p + 1)} className="disabled:opacity-40">{en ? "Next" : "Trang sau"}</button></div>
    </main></ManagerLayout>
  );
}
