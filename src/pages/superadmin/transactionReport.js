// One worksheet has a fixed eight-row report header and at most 1,048,576 rows.
export const MAX_REPORT_TRANSACTIONS = 1048576 - 8;

export async function buildTransactionReport(items, { tr, lang, search, status, generatedAt = new Date() }) {
  const ExcelJS = await import("exceljs");
  const workbook = new (ExcelJS.default || ExcelJS).Workbook();
  workbook.creator = "EDUX";
  workbook.created = generatedAt;
  const sheet = workbook.addWorksheet(tr.reportSheet, { views: [{ state: "frozen", ySplit: 8 }] });
  const statusLabels = { success: tr.txSuccess, pending: tr.txPending, failed: tr.txFailed, refunded: tr.txRefunded };
  const locale = lang === "en" ? "en-US" : "vi-VN";
  const timeText = (value) => value && !Number.isNaN(new Date(value).getTime()) ? new Date(value).toLocaleString(locale) : "";
  const money = (value) => Number.isFinite(Number(value)) ? Number(value) : 0;
  const successful = items.filter((item) => item.status === "success" || item.status === "refunded");
  const gross = successful.reduce((sum, item) => sum + money(item.amount), 0);
  const refunded = successful.reduce((sum, item) => sum + money(item.refunded_amount), 0);

  sheet.columns = [7, 30, 18, 29, 29, 24, 19, 19, 17, 18, 23, 23].map((width) => ({ width }));
  sheet.mergeCells("A1:L1");
  sheet.getCell("A1").value = tr.reportTitle;
  sheet.getCell("A1").font = { name: "Arial", size: 16, bold: true, color: { argb: "FFFFFFFF" } };
  sheet.getCell("A1").fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFB94416" } };
  sheet.getCell("A1").alignment = { vertical: "middle", horizontal: "center" };
  sheet.getRow(1).height = 32;
  sheet.mergeCells("A2:F2");
  sheet.getCell("A2").value = `${tr.reportGenerated}: ${timeText(generatedAt)}`;
  sheet.mergeCells("G2:L2");
  sheet.getCell("G2").value = `${tr.reportFilters}: ${search || tr.reportAll} | ${statusLabels[status] || tr.reportAll}`;
  sheet.mergeCells("A3:C3"); sheet.getCell("A3").value = `${tr.reportRows}: ${items.length}`;
  sheet.mergeCells("D3:F3"); sheet.getCell("D3").value = tr.reportGross;
  sheet.mergeCells("G3:I3"); sheet.getCell("G3").value = tr.reportRefunded;
  sheet.mergeCells("J3:L3"); sheet.getCell("J3").value = tr.reportNet;
  sheet.mergeCells("D4:F4"); sheet.getCell("D4").value = gross;
  sheet.mergeCells("G4:I4"); sheet.getCell("G4").value = refunded;
  sheet.mergeCells("J4:L4"); sheet.getCell("J4").value = gross - refunded;
  ["D4", "G4", "J4"].forEach((address) => { sheet.getCell(address).numFmt = '#,##0 "VND"'; sheet.getCell(address).font = { bold: true, color: { argb: "FF9A3412" } }; });
  sheet.mergeCells("A5:L5"); sheet.getCell("A5").value = tr.reportNote;
  sheet.getCell("A5").font = { italic: true, color: { argb: "FF64748B" }, size: 10 };
  sheet.getCell("A5").alignment = { wrapText: true, vertical: "middle" };
  sheet.getRow(5).height = 30;
  const headers = [tr.reportIndex, tr.txSchool, tr.reportSchoolCode, tr.txOrder, tr.txReference, tr.txPlan, `${tr.txAmount} (VND)`, tr.reportRefund, tr.txMethod, tr.status, tr.reportCreated, tr.reportPaid];
  sheet.getRow(8).values = headers;
  sheet.getRow(8).height = 26;
  sheet.getRow(8).eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEA580C" } };
    cell.alignment = { vertical: "middle", wrapText: true };
  });
  sheet.autoFilter = { from: "A8", to: "L8" };
  items.forEach((item, index) => {
    const row = sheet.addRow([index + 1, item.school_name || "", item.school_code || "", item.order_reference || "", item.transaction_reference || "", item.plan_name || item.plan_id || "", money(item.amount), money(item.refunded_amount), item.payment_method || "", statusLabels[item.status] || item.status || "", timeText(item.created_at), timeText(item.paid_at)]);
    row.height = 20;
    row.eachCell((cell) => {
      cell.alignment = { vertical: "middle" };
      if (index % 2 === 1) cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFF7ED" } };
    });
    row.getCell(7).numFmt = '#,##0 "VND"';
    row.getCell(8).numFmt = '#,##0 "VND"';
  });
  return workbook;
}
