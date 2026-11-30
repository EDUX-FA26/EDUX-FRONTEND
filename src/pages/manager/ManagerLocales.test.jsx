import React from "react";
import { describe, it, expect, vi as mock } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import vi from "../../languages/vi";
import en from "../../languages/en";
import ManagerDashboardPage from "./ManagerDashboardPage";
import ManagerSchoolsPage from "./ManagerSchoolsPage";
import ManagerSubscriptionsPage from "./ManagerSubscriptionsPage";
import ManagerPaymentsPage from "./ManagerPaymentsPage";
import ManagerNotificationsPage from "./ManagerNotificationsPage";

const locale = mock.hoisted(() => ({ lang: "vi", translations: null }));
mock.mock("../../contexts/LanguageContext", () => ({
  useLanguage: () => ({ lang: locale.lang, t: locale.translations }),
}));
mock.mock("../../components/platform/ManagerLayout", () => ({
  default: ({ children }) => <div>{children}</div>,
}));

describe.each([["vi", vi], ["en", en]])("Manager pages in %s", (lang, translations) => {
  it.each([
    ["dashboard", ManagerDashboardPage],
    ["schools", ManagerSchoolsPage],
    ["subscriptions", ManagerSubscriptionsPage],
    ["payments", ManagerPaymentsPage],
    ["notifications", ManagerNotificationsPage],
  ])("renders %s without missing translation errors", (_name, Page) => {
    locale.lang = lang;
    locale.translations = translations;
    const markup = renderToStaticMarkup(<MemoryRouter><Page /></MemoryRouter>);
    expect(markup.length).toBeGreaterThan(100);
  });

  it("has the complete Manager and shared translation keys", () => {
    for (const key of ["schoolPage", "paymentPage", "subscriptionPage", "notificationPage", "exportReport"]) {
      expect(translations.manager[key]).toBeDefined();
    }
    for (const key of ["reportTitle", "reportSheet", "txSchool", "txAmount", "txSuccess", "txPending"]) {
      expect(translations.superadmin.refunds[key]).toBeDefined();
    }
    expect(translations.superadmin.notifications.targets).toBeDefined();
  });
});
