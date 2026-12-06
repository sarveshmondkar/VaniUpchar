import { HashRouter, Navigate, Route, Routes } from "react-router-dom";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";
import { queryClient } from "@/lib/queryClient";
import { AuthProvider } from "@/context/AuthContext";
import { MODULES } from "@/constants/modules";

import AuthLayout from "@/components/layout/AuthLayout";
import AppLayout from "@/components/layout/AppLayout";
import ProtectedRoute from "@/components/layout/ProtectedRoute";
import PermissionGuard from "@/components/layout/PermissionGuard";

import Login from "@/pages/auth/Login";
import Register from "@/pages/auth/Register";
import HomeRoute from "@/components/layout/HomeRoute";
import ChatPage from "@/pages/chat/ChatPage";
import PatientsList from "@/pages/patients/PatientsList";
import PatientDetail from "@/pages/patients/PatientDetail";
import CasesList from "@/pages/cases/CasesList";
import CaseDetail from "@/pages/cases/CaseDetail";
import PlansList from "@/pages/plans/PlansList";
import PlanDetail from "@/pages/plans/PlanDetail";
import PlanEditor from "@/pages/plans/PlanEditor";
import SessionsList from "@/pages/sessions/SessionsList";
import AppointmentsPage from "@/pages/appointments/AppointmentsPage";
import ReportsList from "@/pages/reports/ReportsList";
import ReportDetail from "@/pages/reports/ReportDetail";
import FeedbackPage from "@/pages/feedback/FeedbackPage";
import UsersList from "@/pages/users/UsersList";
import AuditLogsList from "@/pages/audit/AuditLogsList";
import NotificationsPage from "@/pages/notifications/NotificationsPage";
import ProfilePage from "@/pages/settings/ProfilePage";
import VerifyEmail from "@/pages/auth/EmailVerification";
import { ForgotPassword, ResetPassword } from "@/pages/auth/PasswordReset";
import InstituteRulesPage from "@/pages/settings/InstituteRulesPage";
import NotFound from "@/pages/NotFound";
import { ThemeProvider } from "./context/ThemeContext";
import MastersPage from '@/pages/masters/MastersPage';
import ReportTemplatesPage from '@/pages/reports/reportTemplatesPage';
import RolesList from "@/pages/roles/RolesList";

const guard = (module, element, action = "view") => (
  <PermissionGuard module={module} action={action}>
    {element}
  </PermissionGuard>
);

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
      <AuthProvider>
        <HashRouter>
          <Routes>
            <Route element={<AuthLayout />}>
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route path="/verify-email" element={<VerifyEmail />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />
              <Route path="/reset-password" element={<ResetPassword />} />
            </Route>

            <Route element={<ProtectedRoute />}>
              <Route element={<AppLayout />}>
                <Route path="/" element={<HomeRoute />} />

                <Route path="/patients" element={guard(MODULES.PATIENTS, <PatientsList />)} />
                <Route path="/patients/:id" element={guard(MODULES.PATIENTS, <PatientDetail />)} />

                <Route path="/cases" element={guard(MODULES.CASES, <CasesList />)} />
                <Route path="/cases/:id" element={guard(MODULES.CASES, <CaseDetail />)} />

                <Route path="/plans" element={guard(MODULES.THERAPY_PLANS, <PlansList />)} />
                <Route path="/plans/:id" element={guard(MODULES.THERAPY_PLANS, <PlanDetail />)} />
                <Route path="/plans/:id/edit" element={guard(MODULES.THERAPY_PLANS, <PlanEditor />, "edit")} />

                <Route path="/sessions" element={guard(MODULES.SESSIONS, <SessionsList />)} />
                <Route path="/appointments" element={guard(MODULES.APPOINTMENTS, <AppointmentsPage />)} />

                <Route path="/reports" element={guard(MODULES.PROGRESS_REPORTS, <ReportsList />)} />
                <Route path="/reports/:id" element={guard(MODULES.PROGRESS_REPORTS, <ReportDetail />)} />

                <Route path="/feedback" element={guard(MODULES.FEEDBACK, <FeedbackPage />)} />

                <Route path="/users" element={guard(MODULES.USERS, <UsersList />)} />
                <Route path="/masters" element={guard(MODULES.MASTERS, <MastersPage />)} />
                <Route path="/roles" element={guard(MODULES.ROLES, <RolesList />)} />
                <Route path="/report-templates" element={guard(MODULES.REPORT_TEMPLATES, <ReportTemplatesPage />)} />
                <Route path="/audit-logs" element={guard(MODULES.AUDIT, <AuditLogsList />)} />
                <Route path="/chat" element={guard(MODULES.CHAT, <ChatPage />)} />
                <Route path="/notifications" element={<NotificationsPage />} />
                <Route path="/settings/profile" element={<ProfilePage />} />
                <Route path="/settings/institute" element={<InstituteRulesPage />} />
              </Route>
            </Route>

            <Route path="/home" element={<Navigate to="/" replace />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </HashRouter>
        <Toaster position="top-right" richColors closeButton />
      </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}