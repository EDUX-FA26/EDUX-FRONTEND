import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, Building2, Check, CircleCheck, GraduationCap, Layers3, Mail, ShieldCheck, Users } from "lucide-react";
import { useLanguage } from "../../contexts/LanguageContext";
import SettingsToggle from "../../components/common/SettingsToggle";
import { createSchoolRegistration, getPublicPlans } from "../../services/publicRegistrationApi";
import "./SchoolRegistrationPage.css";

const REGISTRATION_SESSION_KEY = "edux:pending-school-registration";

function formatCurrency(value, lang) {
  return new Intl.NumberFormat(lang === "en" ? "en-US" : "vi-VN", {
    style: "currency", currency: "VND", maximumFractionDigits: 0,
  }).format(Number(value || 0));
}

function errorKey(error, fallback = "errorDefault") {
  const code = error.response?.data?.message;
  return ({
    EMAIL_ALREADY_HAS_ACCOUNT: "errorAccount",
    REGISTRATION_ALREADY_EXISTS: "errorExisting",
    PLAN_NOT_AVAILABLE: "errorPlan",
  })[code] || fallback;
}

export default function SchoolRegistrationPage() {
  const navigate = useNavigate();
  const { lang, t } = useLanguage();
  const copy = t.schoolRegistration;
  const [plans, setPlans] = useState([]);
  const [plansLoading, setPlansLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    school_name: "", admin_email: "", plan_id: "", billing_cycle: "monthly", terms_accepted: false,
  });

  useEffect(() => {
    sessionStorage.removeItem(REGISTRATION_SESSION_KEY);
    let active = true;
    const load = async () => {
      try {
        const result = await getPublicPlans();
        if (!active) return;
        const availablePlans = result.data || [];
        setPlans(availablePlans);
        setForm((current) => ({ ...current, plan_id: current.plan_id || availablePlans[0]?.id || "" }));
      } catch (loadError) {
        if (active) setError(errorKey(loadError, "errorLoad"));
      } finally {
        if (active) setPlansLoading(false);
      }
    };
    load();
    return () => { active = false; };
  }, []);

  const selectedPlan = useMemo(() => plans.find((plan) => plan.id === form.plan_id), [plans, form.plan_id]);
  const price = selectedPlan ? (form.billing_cycle === "yearly" ? selectedPlan.price_yearly : selectedPlan.price_monthly) : 0;
  const update = (key, value) => {
    setError("");
    setForm((current) => ({ ...current, [key]: value }));
  };
  const submit = async (event) => {
    event.preventDefault();
    setError("");
    if (!form.terms_accepted) {
      setError("errorTerms");
      return;
    }
    setSubmitting(true);
    try {
      const result = await createSchoolRegistration(form);
      const created = result.data;
      sessionStorage.setItem(REGISTRATION_SESSION_KEY, JSON.stringify({ id: created.id, trackingToken: created.tracking_token }));
      navigate("/register-school/payment/" + created.id, { replace: true });
    } catch (submitError) {
      setError(errorKey(submitError));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="school-reg">
      <div className="school-reg__shell">
        <header className="school-reg__header">
          <Link to="/login" className="school-reg__brand" aria-label="EDUX">
            <span className="school-reg__brand-mark">E</span>
            <span className="school-reg__brand-name">EDUX<span className="school-reg__brand-dot">.</span></span>
            <span className="school-reg__brand-divider" aria-hidden="true" />
            <span className="school-reg__brand-label">{copy.badge}</span>
          </Link>
          <div className="school-reg__header-actions">
            <SettingsToggle localized />
            <Link to="/login" className="school-reg__login"><span className="school-reg__login-prompt">{copy.alreadyAccount}</span> {copy.navLogin} <ArrowRight size={15} aria-hidden="true" /></Link>
          </div>
        </header>

        <div className="school-reg__layout">
          <aside className="school-reg__intro">
            <div className="school-reg__intro-main">
              <div className="school-reg__eyebrow"><span className="school-reg__pulse" />{copy.eyebrow}</div>
              <h1>{copy.title}<br /><span>{copy.titleAccent}</span></h1>
              <p className="school-reg__intro-text">{copy.intro}</p>
              <div className="school-reg__journey" aria-label={copy.secureTitle}>
                {[copy.stepOne, copy.stepTwo, copy.stepThree].map((label, index) => (
                  <div className="school-reg__journey-item" key={label}>
                    <span className="school-reg__journey-number">{String(index + 1).padStart(2, "0")}</span><span>{label}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="school-reg__intro-note">
              <div className="school-reg__intro-note-icon"><GraduationCap size={20} aria-hidden="true" /></div>
              <div><strong>{copy.heroNoteTitle}</strong><p>{copy.heroNote}</p></div>
            </div>
            <div className="school-reg__intro-art" aria-hidden="true"><div className="school-reg__intro-art-inner"><Layers3 size={64} strokeWidth={1} /></div></div>
          </aside>

          <section className="school-reg__card" aria-labelledby="registration-title">
            <div className="school-reg__card-header">
              <div className="school-reg__card-kicker"><span className="school-reg__kicker-line" />{copy.formEyebrow}</div>
              <h2 id="registration-title">{copy.formTitle}</h2>
              <p>{copy.formIntro}</p>
            </div>

            <form onSubmit={submit}>
              <div className="school-reg__form-grid">
                <section className="school-reg__section" aria-labelledby="registration-info">
                  <div className="school-reg__section-header">
                    <span className="school-reg__section-icon"><Building2 size={19} aria-hidden="true" /></span>
                    <div><h3 id="registration-info">{copy.infoTitle}</h3><p>{copy.infoDescription}</p></div>
                  </div>
                  <div className="school-reg__fields">
                    <label className="school-reg__label" htmlFor="school-name">{copy.schoolName}<span aria-hidden="true"> *</span></label>
                    <div className="school-reg__input-wrap"><Building2 size={17} aria-hidden="true" /><input id="school-name" required maxLength="255" autoComplete="organization" value={form.school_name} onChange={(event) => update("school_name", event.target.value)} placeholder={copy.schoolPlaceholder} /></div>
                    <label className="school-reg__label" htmlFor="admin-email">{copy.email}<span aria-hidden="true"> *</span></label>
                    <div className="school-reg__input-wrap"><Mail size={17} aria-hidden="true" /><input id="admin-email" required type="email" autoComplete="email" aria-describedby="email-help" value={form.admin_email} onChange={(event) => update("admin_email", event.target.value)} placeholder={copy.emailPlaceholder} /></div>
                    <p id="email-help" className="school-reg__field-help">{copy.emailHelp}</p>
                  </div>
                  <div className="school-reg__next">
                    <span className="school-reg__next-icon"><ShieldCheck size={18} aria-hidden="true" /></span>
                    <div><strong>{copy.secureTitle}</strong><p>{copy.secureBody}</p></div>
                  </div>
                </section>

                <section className="school-reg__section school-reg__plans" aria-labelledby="registration-plans">
                  <div className="school-reg__section-header">
                    <span className="school-reg__section-icon"><Layers3 size={19} aria-hidden="true" /></span>
                    <div><h3 id="registration-plans">{copy.plansTitle}</h3><p>{copy.plansDescription}</p></div>
                  </div>
                  {plansLoading ? <p className="school-reg__state" role="status">{copy.plansLoading}</p> : plans.length === 0 ? <p className="school-reg__state">{copy.plansEmpty}</p> : <>
                    <fieldset className="school-reg__cycles" aria-label={copy.summaryCycle}>
                      {[["monthly", copy.monthly], ["yearly", copy.yearly]].map(([value, label]) => (
                        <label className={form.billing_cycle === value ? "is-selected" : ""} key={value}>
                          <input type="radio" name="billing_cycle" value={value} checked={form.billing_cycle === value} onChange={() => update("billing_cycle", value)} />{label}
                        </label>
                      ))}
                    </fieldset>
                    <fieldset className="school-reg__plan-grid" aria-label={copy.plansTitle}>
                      {plans.map((plan) => {
                        const chosen = form.plan_id === plan.id;
                        const features = Array.isArray(plan.features) ? plan.features : [];
                        const planPrice = form.billing_cycle === "yearly" ? plan.price_yearly : plan.price_monthly;
                        return (
                          <label key={plan.id} className={"school-reg__plan" + (chosen ? " is-selected" : "")}>
                            <input type="radio" name="plan_id" value={plan.id} checked={chosen} onChange={() => update("plan_id", plan.id)} />
                            <div className="school-reg__plan-top">
                              <span className="school-reg__plan-icon"><GraduationCap size={18} aria-hidden="true" /></span>
                              <span className="school-reg__plan-check" aria-hidden="true">{chosen && <Check size={13} strokeWidth={3} />}</span>
                            </div>
                            <strong className="school-reg__plan-name">{plan.name}</strong>
                            {plan.description && <span className="school-reg__plan-description">{plan.description}</span>}
                            {plan.student_limit != null && <span className="school-reg__capacity"><Users size={14} aria-hidden="true" />{copy.upTo} {Number(plan.student_limit).toLocaleString(lang === "en" ? "en-US" : "vi-VN")} {copy.students}</span>}
                            {features.length > 0 && <ul className="school-reg__features">
                              {features.slice(0, 4).map((feature, index) => <li key={index}><Check size={13} aria-hidden="true" /><span>{t.superadmin?.plans?.features?.[String(feature)] || String(feature)}</span></li>)}
                              {features.length > 4 && <li>+{features.length - 4} {copy.moreFeatures}</li>}
                            </ul>}
                            <span className="school-reg__plan-price"><strong>{formatCurrency(planPrice, lang)}</strong><span>{form.billing_cycle === "yearly" ? copy.perYear : copy.perMonth}</span></span>
                          </label>
                        );
                      })}
                    </fieldset>
                  </>}
                </section>
              </div>

              <div className="school-reg__footer">
                <div className="school-reg__summary">
                  <div className="school-reg__summary-icon"><CircleCheck size={20} aria-hidden="true" /></div>
                  <div className="school-reg__summary-info">
                    <span className="school-reg__summary-title">{copy.summaryTitle}</span>
                    <span className="school-reg__summary-detail">{selectedPlan?.name || copy.noPlan}{selectedPlan ? " · " + (form.billing_cycle === "yearly" ? copy.yearly : copy.monthly) : ""}</span>
                  </div>
                  <div className="school-reg__summary-total"><span>{copy.total}</span><strong>{selectedPlan ? formatCurrency(price, lang) : "—"}</strong></div>
                </div>
                <label className="school-reg__terms"><input required type="checkbox" checked={form.terms_accepted} onChange={(event) => update("terms_accepted", event.target.checked)} /><span>{copy.terms}</span></label>
                {error && <p className="school-reg__error" role="alert">{copy[error]}</p>}
                <div className="school-reg__submit-row">
                  <button type="submit" disabled={plansLoading || plans.length === 0 || submitting} className="school-reg__submit">{submitting ? copy.submitting : copy.submit}<ArrowRight size={17} aria-hidden="true" /></button>
                  <p>{copy.paymentNote}</p>
                </div>
              </div>
            </form>
          </section>
        </div>
        <footer className="school-reg__bottom"><Link to="/login"><ArrowLeft size={14} aria-hidden="true" />{copy.navLogin}</Link><span>© {new Date().getFullYear()} EDUX</span></footer>
      </div>
    </main>
  );
}
