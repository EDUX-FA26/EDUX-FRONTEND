export function getSchoolPaymentReturn(path) {
  if (typeof path !== "string") return null;
  const [pathname, search] = path.split("?", 2);
  if (!["/admin/profile", "/admin/school-setup"].includes(pathname)) return null;

  const params = new URLSearchParams(search);
  const payment = params.get("payment");
  const orderCode = params.get("orderCode");
  const schoolId = params.get("schoolId");
  if ((payment !== "return" && payment !== "cancelled") || !/^\d{1,16}$/.test(orderCode || "") ||
    (schoolId && !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(schoolId))) return null;

  const query = new URLSearchParams({ payment, orderCode });
  if (schoolId) query.set("schoolId", schoolId);
  if (pathname === "/admin/school-setup") query.set("step", "plan");
  return { href: `${pathname}?${query}`, schoolId };
}
