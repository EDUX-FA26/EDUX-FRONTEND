import React from "react";
import { describe, it, expect, vi as mock } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import vi from "../../languages/vi";
import en from "../../languages/en";
import SchoolSelectionPage from "./SchoolSelectionPage";

const state = mock.hoisted(() => ({ translations: null, schools: [], status: "selection_required" }));
mock.mock("../../contexts/AuthContext", () => ({
  useAuth: () => ({ isAuthenticated: true, user: {}, logout: () => {} }),
}));
mock.mock("../../contexts/LanguageContext", () => ({
  useLanguage: () => ({ t: state.translations }),
}));
mock.mock("../../contexts/SchoolContext", () => ({
  useSchool: () => ({ schools: state.schools, status: state.status, selectSchool: () => {}, refreshSchools: () => {} }),
}));
mock.mock("../../components/common/SettingsToggle", () => ({
  default: () => <div data-testid="settings-toggle" />,
}));

describe.each([["vi", vi], ["en", en]])("School selection in %s", (_lang, translations) => {
  const render = () => {
    state.translations = translations;
    return renderToStaticMarkup(<MemoryRouter><SchoolSelectionPage /></MemoryRouter>);
  };
  it("shows translated roles and school count", () => {
    state.status = "selection_required";
    state.schools = [{ id: "a", name: "EDUX Test School", code: "TEST", role: "student" }, { id: "b", name: "Another School", role: "school_admin" }];
    const html = render();
    expect(html).toContain(translations.schoolSelection.listTitle);
    expect(html).toContain(translations.schoolSelection.roles.student);
    expect(html).toContain(translations.schoolSelection.roles.school_admin);
    expect(html).toContain(translations.schoolSelection.accessCount(2));
    expect(html).toContain('data-testid="settings-toggle"');
  });
  it.each([
    ["loading", "loadingTitle"],
    ["error", "loadErrorTitle"],
    ["no_school", "emptyTitle"],
  ])("renders the translated %s state", (status, key) => {
    state.status = status;
    state.schools = [];
    expect(render()).toContain(translations.schoolSelection[key]);
  });
});
