import React, { useEffect, useId, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { FiSearch, FiX } from "react-icons/fi";
import { useLanguage } from "../../contexts/LanguageContext";
import "./PlatformHeaderSearch.css";

const transactionHint = { hintVi: "Tên trường, mã đơn hoặc mã giao dịch…", hintEn: "School, order or transaction reference…" };

const categoriesByRole = {
  manager: [
    { id: "schools", path: "/manager/schools", vi: "Trường học", en: "Schools", hintVi: "Tên hoặc mã trường…", hintEn: "School name or code…" },
    { id: "subscriptions", path: "/manager/subscriptions", vi: "Hợp đồng", en: "Contracts", hintVi: "Tên trường, mã trường hoặc tên gói…", hintEn: "School name, code or plan…" },
    { id: "transactions", path: "/manager/payments", vi: "Giao dịch", en: "Transactions", ...transactionHint },
  ],
  superadmin: [
    { id: "managers", path: "/superadmin/managers", vi: "Tài khoản Manager", en: "Managers", hintVi: "Tên, email hoặc tên đăng nhập…", hintEn: "Name, email or username…" },
    { id: "plans", path: "/superadmin/plans", vi: "Gói dịch vụ", en: "Plans", hintVi: "Tên hoặc mã gói…", hintEn: "Plan name or ID…" },
    { id: "transactions", path: "/superadmin/refunds", tab: "transactions", vi: "Giao dịch", en: "Transactions", ...transactionHint },
    { id: "refunds", path: "/superadmin/refunds", tab: "refunds", vi: "Hoàn tiền", en: "Refunds", hintVi: "Tên trường, mã trường hoặc mã đơn…", hintEn: "School name, code or order reference…" },
    { id: "logs", path: "/superadmin/logs", vi: "Nhật ký", en: "Audit logs", hintVi: "Tên thao tác, ví dụ CREATE…", hintEn: "Action name, e.g. CREATE…" },
  ],
};

export default function PlatformHeaderSearch({ role }) {
  const { lang } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();
  const formId = useId();
  const categories = categoriesByRole[role];
  const params = new URLSearchParams(location.search);
  const routeTab = params.get("tab") === "refunds" ? "refunds" : "transactions";
  const routeCategory = categories.find(({ path, tab }) =>
    location.pathname === path && (!tab || tab === routeTab)
  ) ?? categories[0];
  const routeKeyword = params.get("search")?.slice(0, 100) ?? "";
  const [category, setCategory] = useState(routeCategory);
  const [keyword, setKeyword] = useState(routeKeyword);
  const [open, setOpen] = useState(false);
  const inputRef = useRef(null);
  const triggerRef = useRef(null);
  const rootRef = useRef(null);
  const searchLabel = lang === "en" ? "Search" : "Tìm kiếm";

  useEffect(() => {
    setCategory(routeCategory);
    setKeyword(routeKeyword);
    setOpen(false);
  }, [location.key, routeCategory, routeKeyword]);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const dismissOutside = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", dismissOutside);
    return () => document.removeEventListener("pointerdown", dismissOutside);
  }, [open]);

  function closeSearch() {
    setOpen(false);
    triggerRef.current?.focus();
  }

  function submitSearch(event) {
    event.preventDefault();
    if (open) triggerRef.current?.focus();
    const query = keyword.trim();
    const filters = new URLSearchParams();
    if (query) filters.set("search", query);
    if (category.tab) filters.set("tab", category.tab);
    setOpen(false);
    navigate({ pathname: category.path, search: filters.toString() });
  }

  return (
    <div className="platform-header-search" ref={rootRef}>
      <button type="button" className="platform-header-search__trigger" ref={triggerRef}
        aria-expanded={open} aria-controls={formId} aria-label={searchLabel}
        onClick={() => open ? closeSearch() : setOpen(true)}>
        <FiSearch aria-hidden="true" />
      </button>
      <form id={formId} className="platform-header-search__form" data-open={open}
        role="search" aria-label={searchLabel} onSubmit={submitSearch}
        onKeyDown={(event) => { if (open && event.key === "Escape") closeSearch(); }}>
        <select aria-label={lang === "en" ? "Search category" : "Nhóm tìm kiếm"}
          value={category.id} onChange={(event) => setCategory(categories.find(({ id }) => id === event.target.value))}>
          {categories.map((item) => <option key={item.id} value={item.id}>{lang === "en" ? item.en : item.vi}</option>)}
        </select>
        <input ref={inputRef} type="search" aria-label={lang === "en" ? "Keyword" : "Từ khóa"}
          value={keyword} onChange={(event) => setKeyword(event.target.value)} maxLength={100}
          placeholder={lang === "en" ? category.hintEn : category.hintVi} />
        <button type="submit" aria-label={searchLabel}><FiSearch aria-hidden="true" /></button>
        <button type="button" className="platform-header-search__close" onClick={closeSearch}
          aria-label={lang === "en" ? "Close search" : "Đóng tìm kiếm"}><FiX aria-hidden="true" /></button>
      </form>
    </div>
  );
}
