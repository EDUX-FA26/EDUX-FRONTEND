export async function buildRefundReport(items, tr, common, lang, search, status) {
  const ExcelJS = await import("exceljs");
  const workbook = new (ExcelJS.default || ExcelJS).Workbook();
  workbook.creator = "EDUX";
  const sheet = workbook.addWorksheet(tr.refundSheet, { views: [{ state: "frozen", ySplit: 7 }] });
  const labels = { requested: tr.requested, approved: tr.approved, rejected: tr.rejected, succeeded: tr.completed, failed: tr.failed };
  const number = (value) => Number.isFinite(Number(value)) ? Number(value) : 0;
  const total = items.reduce((sum, item) => sum + number(item.amount), 0);
  const completed = items.filter((item) => item.status === "succeeded").reduce((sum, item) => sum + number(item.amount), 0);
  sheet.columns = [7, 38, 28, 18, 28, 20, 45, 28, 18, 24].map((width) => ({ width }));
  sheet.mergeCells("A1:J1");
  sheet.getCell("A1").value = tr.refundTitle;
  sheet.getCell("A1").font = { bold: true, size: 16, color: { argb: "FFFFFFFF" } };
  sheet.getCell("A1").fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFB94416" } };
  sheet.getCell("A1").alignment = { vertical: "middle", horizontal: "center" };
  sheet.getRow(1).height = 32;
  sheet.mergeCells("A2:E2"); sheet.getCell("A2").value = `${common.reportGenerated}: ${new Date().toLocaleString(lang === "en" ? "en-US" : "vi-VN")}`;
  sheet.mergeCells("F2:J2"); sheet.getCell("F2").value = `${common.reportFilters}: ${search || common.reportAll} | ${labels[status] || common.reportAll}`;
  sheet.mergeCells("A3:C3"); sheet.getCell("A3").value = `${tr.totalRequests}: ${items.length}`;
  sheet.mergeCells("D3:F3"); sheet.getCell("D3").value = tr.totalRequested;
  sheet.mergeCells("G3:J3"); sheet.getCell("G3").value = tr.totalCompleted;
  sheet.mergeCells("D4:F4"); sheet.getCell("D4").value = total;
  sheet.mergeCells("G4:J4"); sheet.getCell("G4").value = completed;
  ["D4", "G4"].forEach((address) => { sheet.getCell(address).numFmt = '#,##0 "VND"'; sheet.getCell(address).font = { bold: true, color: { argb: "FF9A3412" } }; });
  sheet.mergeCells("A5:J5"); sheet.getCell("A5").value = tr.refundNote;
  sheet.getCell("A5").font = { italic: true, color: { argb: "FF64748B" } };
  sheet.getRow(7).values = [common.reportIndex, tr.requestId, common.txSchool, common.reportSchoolCode, common.txOrder, common.txAmount, tr.reason, tr.requester, common.status, tr.date];
  sheet.getRow(7).height = 24;
  sheet.getRow(7).eachCell((cell) => { cell.font = { bold: true, color: { argb: "FFFFFFFF" } }; cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEA580C" } }; cell.alignment = { vertical: "middle", wrapText: true }; });
  sheet.autoFilter = { from: "A7", to: "J7" };
  items.forEach((item, index) => {
    const date = item.created_at ? new Date(item.created_at) : null;
    const row = sheet.addRow([index + 1, item.id || "", item.school_name || "", item.school_code || "", item.order_reference || "", number(item.amount), item.reason || "", item.requester_name || item.requester_email || "", labels[item.status] || item.status || "", date && !Number.isNaN(date.getTime()) ? date.toLocaleString(lang === "en" ? "en-US" : "vi-VN") : ""]);
    row.height = 20; row.getCell(6).numFmt = '#,##0 "VND"';
    if (index % 2) row.eachCell((cell) => { cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFF7ED" } }; });
  });
  return workbook;
}
