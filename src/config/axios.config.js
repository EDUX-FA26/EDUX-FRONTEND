
import axios from "axios";
import { getSchoolPaymentReturn } from "../services/schoolPaymentReturn";

import {
  getActiveSchoolId,
} from "./../services/tenantSession";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 60000,
  headers: {
    "Content-Type": "application/json",
  },
});

// ==========================================
// REQUEST INTERCEPTOR
// ==========================================

api.interceptors.request.use(
  (config) => {
    // Tự động xóa Content-Type nếu dữ liệu là FormData để browser tự thiết lập multipart/form-data kèm boundary chuẩn
    if (config.data instanceof FormData) {
      delete config.headers["Content-Type"];
    }

    const token = localStorage.getItem(
      "accessToken"
    );

    if (token) {
      config.headers.Authorization =
        `Bearer ${token}`;
    }

    // ONLY migrated Multi-Tenant APIs
    // should use schoolScoped: true.
    if (config.schoolScoped === true) {
      const schoolId = getActiveSchoolId();

      if (!schoolId) {
        const error = new Error(
          "School context is not ready"
        );

        error.code = "SCHOOL_CONTEXT_REQUIRED";

        return Promise.reject(error);
      }

      config.headers["X-School-Id"] =
        schoolId;
    }

    return config;
  },
  (error) => Promise.reject(error)
);

// ==========================================
// RESPONSE INTERCEPTOR
// ==========================================

api.interceptors.response.use(
  (response) => response,

  (error) => {
    if (error.response?.status === 401) {
      // 💡 Thêm điều kiện: CHỈ redirect nếu KHÔNG PHẢI đang ở trang login
      if (window.location.pathname !== '/login') {
        localStorage.removeItem('accessToken');
        localStorage.removeItem('access_token');
        localStorage.removeItem('refreshToken');
        localStorage.removeItem('refresh_token');
        localStorage.removeItem('user');
        localStorage.removeItem('last_visited_url');
        localStorage.removeItem('redirect_after_login');
        localStorage.removeItem('redirectUrl');
        localStorage.removeItem('lastPath');
        localStorage.removeItem('student_last_subject_id');
        sessionStorage.clear();
        const paymentReturn = getSchoolPaymentReturn(window.location.pathname + window.location.search);
        window.location.href = paymentReturn
          ? `/login?${new URLSearchParams({ schoolPaymentReturn: paymentReturn.href })}`
          : '/login';
      }
    }

    return Promise.reject(error);
  }
);

export default api;
