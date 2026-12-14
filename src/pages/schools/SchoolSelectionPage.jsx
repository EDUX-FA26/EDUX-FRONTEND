import React, { useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { School, GraduationCap, ShieldCheck, BookOpen, ArrowRight, CheckCircle2, LogOut, RefreshCw, LoaderCircle, Layers3, AlertCircle, LockKeyhole } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import { useLanguage } from "../../contexts/LanguageContext";
import { ROLE_HOME } from "../../config/constants";
import { useSchool } from "../../contexts/SchoolContext";
import SettingsToggle from "../../components/common/SettingsToggle";
import { getSchoolPaymentReturn } from "../../services/schoolPaymentReturn";
import "./SchoolSelectionPage.css";

const ROLE_ICONS = { student: GraduationCap, lecturer: BookOpen, school_admin: ShieldCheck };

export default function SchoolSelectionPage() {
  const { isAuthenticated, logout, user } = useAuth();
  const { t } = useLanguage();
  const copy = t.schoolSelection;
  const { schools = [], currentSchool, status, error, selectSchool, refreshSchools } = useSchool();
  const [selectingId, setSelectingId] = useState(null);
  const [selectError, setSelectError] = useState(false);
  const currentSchoolId = currentSchool?.schoolId || currentSchool?.id;
  const payment = getSchoolPaymentReturn(useLocation().state?.schoolPaymentReturn);
  const paymentFor = (schoolId) => payment && (!payment.schoolId || payment.schoolId === schoolId)
    && schools.some((school) => school.id === schoolId && ["school_admin", "admin"].includes(school.role))
    ? payment.href : "/";
  const isLoading = status === "loading" || status === "idle";

  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (user?.platform_role) return <Navigate to={ROLE_HOME[user.platform_role] || "/"} replace />;
  if (status === "ready" && schools.length === 1) return <Navigate to={paymentFor(currentSchoolId)} replace />;

  async function handleSelect(schoolId) {
    if (selectingId) return;
    setSelectingId(schoolId);
    setSelectError(false);
    try {
      const success = await selectSchool(schoolId);
      if (!success) {
        setSelectError(true);
        return;
      }
      // Reload to clear tenant-specific state and socket connections.
      window.location.replace(paymentFor(schoolId));
    } catch (err) {
      console.error("[SchoolSelection] Unable to select school:", err);
      setSelectError(true);
    } finally {
      setSelectingId(null);
    }
  }

  async function handleLogout() {
    await logout();
    window.location.replace("/login");
  }

  return (
    <div className="school-select">
      <header className="school-select__header">
        <div className="school-select__header-inner">
          <div className="school-select__brand">
            <span className="school-select__logo">EDUX</span>
            <div className="school-select__brand-copy">
              <strong>{copy.platform}</strong>
              <span>{copy.workspace}</span>
            </div>
          </div>
          <div className="school-select__header-actions">
            <SettingsToggle localized />
            <button type="button" onClick={handleLogout} className="school-select__logout">
              <LogOut size={17} aria-hidden="true" />
              <span>{copy.logout}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="school-select__main">
        <section className="school-select__hero">
          <div className="school-select__hero-content">
            <span className="school-select__eyebrow"><span />{copy.badge}</span>
            <h1>{copy.heroTitle}<span>{copy.heroAccent}</span></h1>
            <p>{copy.heroDescription}</p>
          </div>
          <div className="school-select__hero-count">
            <div className="school-select__hero-icon"><School size={24} aria-hidden="true" /></div>
            <div><strong>{schools.length}</strong><span>{copy.joinedSchools}</span></div>
          </div>
        </section>

        <section className="school-select__section" aria-labelledby="school-select-heading">
          <div className="school-select__section-head">
            <div>
              <div className="school-select__section-label"><Layers3 size={16} aria-hidden="true" />{copy.mySpaces}</div>
              <h2 id="school-select-heading">{copy.listTitle}</h2>
              <p>{copy.listDescription}</p>
            </div>
            {!isLoading && status !== "error" && <span className="school-select__count">{copy.accessCount(schools.length)}</span>}
          </div>

          {(selectError || (status !== "error" && error)) && (
            <div className="school-select__alert" role="alert">
              <AlertCircle size={19} aria-hidden="true" />
              <span>{copy.selectionError}</span>
            </div>
          )}

          {isLoading && (
            <div className="school-select__state" role="status">
              <LoaderCircle size={34} className="school-select__spinner school-select__state-orange" aria-hidden="true" />
              <h3>{copy.loadingTitle}</h3>
              <p>{copy.loadingDescription}</p>
            </div>
          )}

          {status === "error" && (
            <div className="school-select__state" role="alert">
              <div className="school-select__state-icon school-select__state-icon--error"><AlertCircle size={28} aria-hidden="true" /></div>
              <h3>{copy.loadErrorTitle}</h3>
              <p>{copy.loadErrorDescription}</p>
              <button type="button" onClick={refreshSchools} className="school-select__state-button school-select__state-button--primary">
                <RefreshCw size={17} aria-hidden="true" />{copy.retry}
              </button>
            </div>
          )}

          {status === "no_school" && (
            <div className="school-select__state">
              <div className="school-select__state-icon"><LockKeyhole size={28} aria-hidden="true" /></div>
              <h3>{copy.emptyTitle}</h3>
              <p>{copy.emptyDescription}</p>
              <button type="button" onClick={handleLogout} className="school-select__state-button">{copy.logout}</button>
            </div>
          )}

          {(status === "ready" || status === "selection_required") && (
            <div className="school-select__grid">
              {schools.map((school, index) => {
                const selected = currentSchoolId === school.id;
                const isSelecting = selectingId === school.id;
                const RoleIcon = ROLE_ICONS[school.role] || GraduationCap;
                const roleLabel = copy.roles[school.role] || copy.roles.member;
                return (
                  <button
                    key={school.id}
                    type="button"
                    disabled={Boolean(selectingId)}
                    onClick={() => handleSelect(school.id)}
                    className={"school-select__card" + (selected ? " is-selected" : "")}
                  >
                    <div className="school-select__card-top">
                      <span className="school-select__school-icon"><School size={29} aria-hidden="true" /></span>
                      <span className={"school-select__status" + (selected ? " is-current" : "")}>
                        {selected ? <><CheckCircle2 size={14} aria-hidden="true" />{copy.current}</> : copy.schoolNumber(index + 1)}
                      </span>
                    </div>
                    <div className="school-select__card-name">
                      <h3>{school.name}</h3>
                      {school.code && <p>{school.code}</p>}
                    </div>
                    <div className="school-select__divider" />
                    <div className="school-select__role">
                      <span className="school-select__role-icon"><RoleIcon size={19} aria-hidden="true" /></span>
                      <div><span>{copy.roleAtSchool}</span><strong>{roleLabel}</strong></div>
                    </div>
                    <span className={"school-select__card-action" + (selected ? " is-current" : "")}>
                      <span>{isSelecting ? copy.switching : selected ? copy.continueSchool : copy.enterSchool}</span>
                      {isSelecting ? <LoaderCircle size={19} className="school-select__spinner" aria-hidden="true" /> : <ArrowRight size={19} aria-hidden="true" />}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <footer className="school-select__footer">
          <strong><span />{copy.platform}</strong>
          <p>{copy.footer}</p>
        </footer>
      </main>
    </div>
  );
}
