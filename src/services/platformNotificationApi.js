import api from "../config/axios.config";

export async function getPlatformNotifications(params = {}) {
  const { data } = await api.get("/platform/notifications", { params });
  return data;
}
export async function markPlatformNotificationRead(id) {
  const { data } = await api.put("/platform/notifications/" + encodeURIComponent(id) + "/read");
  return data;
}
export async function markAllPlatformNotificationsRead() {
  const { data } = await api.put("/platform/notifications/read-all");
  return data;
}
