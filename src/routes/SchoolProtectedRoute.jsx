
import React from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useSchool } from "../contexts/SchoolContext";
import {
  ROLES,
  ROLE_HOME,
} from "../config/constants";
import EduxLoadingScreen from "../components/common/EduxLoadingScreen";
import { getSchoolPaymentReturn } from "../services/schoolPaymentReturn";

export default function SchoolProtectedRoute({
  allowedRoles = [],
  children,
}) {
  const { isAuthenticated, user } = useAuth();
  const { pathname, search } = useLocation();
  const payment = getSchoolPaymentReturn(pathname + search);
  const paymentState = payment ? { schoolPaymentReturn: payment.href } : undefined;
  const {
    schoolRole,
    status,
    currentSchool,
  } = useSchool();

  if (!isAuthenticated) {
    return <Navigate to="/login" state={paymentState} replace />;
  }

  if (user?.must_change_password) {
    return <Navigate to="/first-login/change-password" state={paymentState} replace />;
  }

  if (
    status === "loading" ||
    status === "idle"
  ) {
    return (
      <EduxLoadingScreen
        title="Đang xác minh trường học"
        description="Hệ thống đang kiểm tra quyền truy cập và chuẩn bị không gian học tập của bạn."
      />
    );
  }



  if (status !== "ready") {
    return (
      <Navigate
        to="/select-school"
        state={paymentState}
        replace
      />
    );
  }

  // Legacy UI uses "admin".
  // New DB membership uses "school_admin".
  const uiRole =
    schoolRole === "school_admin"
      ? ROLES.ADMIN
      : schoolRole;

  if (!allowedRoles.includes(uiRole)) {
    if (payment) return <Navigate to="/select-school" state={paymentState} replace />;
    return (
      <Navigate
        to={ROLE_HOME[uiRole] || "/select-school"}
        replace
      />
    );
  }

  if (uiRole === ROLES.ADMIN && currentSchool?.academicAccess === false &&
      !/^\/admin\/(profile|school-profile|school-settings|school-setup)\/?$/.test(pathname)) {
    return <Navigate to={currentSchool.setupCompleted ? "/admin/school-setup?step=plan" : "/admin/school-setup"} replace />;
  }

  return children;
}
