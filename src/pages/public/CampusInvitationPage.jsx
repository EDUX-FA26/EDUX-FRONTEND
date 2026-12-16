import React, { useEffect, useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import EduxAlert from "../../components/common/EduxAlert";
import SettingsToggle from "../../components/common/SettingsToggle";
import api from "../../config/axios.config";
import { useAuth } from "../../contexts/AuthContext";
import { useLanguage } from "../../contexts/LanguageContext";
import { useSchool } from "../../contexts/SchoolContext";

const input = "min-h-11 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2";
const primary = "inline-flex min-h-11 items-center justify-center rounded-xl bg-orange-700 px-4 py-2 font-semibold text-white hover:bg-orange-800 disabled:opacity-50";

export default function CampusInvitationPage() {
  const [params] = useSearchParams();
  const token = params.get("token");
  const { isAuthenticated, user, logout } = useAuth();
  const { refreshSchools } = useSchool();
  const { lang } = useLanguage();
  const navigate = useNavigate();
  const tr = (vi, en) => lang === "en" ? en : vi;
  const [invitation, setInvitation] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    if (!/^[a-f0-9]{64}$/.test(token || "")) {
      setError(lang === "en" ? "The invitation link is invalid." : "Liên kết mời không hợp lệ.");
      return;
    }
    setError("");
    api.get("/public/campus-invitations", { params: { token } })
      .then(({ data }) => { if (live) setInvitation(data.data); })
      .catch(() => {
        if (live) setError(lang === "en" ? "This invitation is unavailable or has expired." : "Lời mời không còn hiệu lực hoặc đã hết hạn.");
      });
    return () => { live = false; };
  }, [token, lang]);

  async function accept(event) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError("");
    try {
      if (isAuthenticated) {
        await api.post("/schools/invitations/accept", { token });
        refreshSchools();
        navigate("/select-school", { replace: true });
      } else {
        await api.post("/public/campus-invitations", { token, ...fields });
        navigate("/login", { replace: true });
      }
    } catch (requestError) {
      const code = requestError.response?.data?.message;
      if (code === "INVITATION_ACCOUNT_LOGIN_REQUIRED") {
        setInvitation((current) => ({ ...current, accountExists: true }));
        setError(tr("Email này đã có tài khoản. Hãy đăng nhập để tiếp nhận cơ sở.", "Sign in to the existing account to accept the invitation."));
      } else {
        setError(code === "INVITATION_RECIPIENT_MISMATCH"
          ? tr("Hãy đăng nhập bằng email nhận lời mời.", "Sign in with the invited email address.")
          : tr("Không thể tiếp nhận lời mời. Vui lòng thử lại hoặc liên hệ Manager.", "Could not accept the invitation. Retry or contact your Manager."));
      }
    } finally {
      setBusy(false);
    }
  }

  if (isAuthenticated && user?.must_change_password && /^[a-f0-9]{64}$/.test(token || "")) {
    return <Navigate to="/first-login/change-password" replace state={{ campusInvitationToken: token }} />;
  }

  return (
    <main className="min-h-screen bg-[var(--color-surface)] px-4 py-8 text-[var(--color-ink)] sm:py-16">
      <div className="mx-auto grid max-w-lg gap-5 rounded-2xl border border-[var(--color-border)] p-5 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold">{tr("Tiếp nhận cơ sở EDUX", "Accept an EDUX campus")}</h1>
          <SettingsToggle localized />
        </div>
        {error && <EduxAlert type="error" message={error} />}
        {!invitation && !error && <p role="status">{tr("Đang kiểm tra lời mời…", "Checking your invitation…")}</p>}
        {invitation && <>
          <p className="break-words font-semibold">{invitation.schoolName || invitation.schoolCode}</p>
          {invitation.accountExists && !isAuthenticated ? (
            <Link className={primary} to="/login" state={{ campusInvitationToken: token }}>
              {tr("Đăng nhập để tiếp nhận", "Sign in to accept")}
            </Link>
          ) : (
            <form onSubmit={accept} className="grid gap-4">
              {isAuthenticated ? <p className="break-all text-sm">{user?.email}</p> : <>
                <label className="grid gap-1">{tr("Họ và tên", "Full name")}
                  <input className={input} name="fullName" autoComplete="name" maxLength={150} required />
                </label>
                <label className="grid gap-1">{tr("Mật khẩu mới", "New password")}
                  <input className={input} name="password" type="password" autoComplete="new-password" minLength={8} maxLength={72} required />
                </label>
              </>}
              <button className={primary} type="submit" disabled={busy}>{busy ? tr("Đang xử lý…", "Please wait…") : tr("Tiếp nhận cơ sở", "Accept campus")}</button>
              {isAuthenticated && <button type="button" className="min-h-11 underline" onClick={logout} disabled={busy}>{tr("Đổi tài khoản", "Switch account")}</button>}
            </form>
          )}
        </>}
        {!invitation && error && <Link className="min-h-11 underline" to="/login">{tr("Về trang đăng nhập", "Back to sign in")}</Link>}
      </div>
    </main>
  );
}
