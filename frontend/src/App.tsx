import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Provider } from 'react-redux';
import { store } from './store';
import { useAppDispatch, useAppSelector } from './store/hooks';
import { fetchCurrentUser } from './store/slices/authSlice';
import { ProtectedRoute } from './components/ProtectedRoute';
import { Layout } from './components/Layout';

import LoginPage from './pages/Login';
import DashboardPage from './pages/Dashboard';
import PatientsPage from './pages/patients/PatientsList';
import PatientDetailPage from './pages/patients/PatientDetail';
import AdmissionsPage from './pages/admissions/AdmissionsList';
import AdmissionDetailPage from './pages/admissions/AdmissionDetail';
import VitalsPage from './pages/vitals/VitalsList';
import DiagnosesPage from './pages/diagnoses/DiagnosesList';
import PrescriptionsPage from './pages/prescriptions/PrescriptionsList';
import MedicationsPage from './pages/medications/MedicationsList';
import NursingPage from './pages/nursing/NursingList';
import BillingPage from './pages/billing/BillingList';
import UsersPage from './pages/users/UsersList';
import LabOrdersPage from './pages/lab/LabOrdersList';
import AppointmentsPage from './pages/appointments/AppointmentsList';
import AppointmentDetailPage from './pages/appointments/AppointmentDetail';
import LocationsPage from './pages/locations/LocationsList';
import ReportsPage from './pages/reports/ReportsPage';
import AuditLogsPage from './pages/audit/AuditLogs';
import WardsPage from './pages/wards/WardsPage';
import InventoryPage from './pages/inventory/InventoryPage';
import ReferralsList from './pages/referrals/ReferralsList';
import NotificationsPage from './pages/notifications/NotificationsPage';
import CasesPage from './pages/cases/CasesList';
import CaseDetailPage from './pages/cases/CaseDetail';
import AppointmentReceiptPage from './pages/billing/AppointmentReceipt';
import LabResultsReportPage from './pages/lab/LabResultsReport';
import StaffEntitlementsPage from './pages/hr/StaffEntitlements';
import HRApprovalsPage from './pages/hr/HRApprovals';

function AppInit() {
  const dispatch = useAppDispatch();
  const { isAuthenticated, user } = useAppSelector((s) => s.auth);

  useEffect(() => {
    // If we have a token (from a previous session) but no user data, fetch it now
    if (isAuthenticated && !user) {
      dispatch(fetchCurrentUser());
    }
  }, [dispatch, isAuthenticated, user]);

  return null;
}

export default function App() {
  return (
    <Provider store={store}>
      <BrowserRouter>
        <AppInit />
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          {/* Auth guard */}
          <Route element={<ProtectedRoute />}>
            {/* Shared layout */}
            <Route element={<Layout />}>
              <Route index element={<Navigate to="/dashboard" replace />} />
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/patients" element={<PatientsPage />} />
              <Route path="/patients/:id" element={<PatientDetailPage />} />
              <Route path="/admissions" element={<AdmissionsPage />} />
              <Route path="/admissions/:id" element={<AdmissionDetailPage />} />
              <Route path="/vitals" element={<VitalsPage />} />
              <Route path="/diagnoses" element={<DiagnosesPage />} />
              <Route path="/prescriptions" element={<PrescriptionsPage />} />
              <Route path="/medications" element={<MedicationsPage />} />
              <Route path="/nursing" element={<NursingPage />} />
              <Route path="/billing" element={<BillingPage />} />
              <Route path="/users" element={<UsersPage />} />
              <Route path="/lab" element={<LabOrdersPage />} />
              <Route path="/appointments" element={<AppointmentsPage />} />
              <Route path="/appointments/:id" element={<AppointmentDetailPage />} />
              <Route path="/locations" element={<LocationsPage />} />
              <Route path="/reports" element={<ReportsPage />} />
              <Route path="/audit-logs" element={<AuditLogsPage />} />
              <Route path="/wards" element={<WardsPage />} />
              <Route path="/inventory" element={<InventoryPage />} />
              <Route path="/referrals" element={<ReferralsList />} />
              <Route path="/notifications" element={<NotificationsPage />} />
              <Route path="/cases" element={<CasesPage />} />
              <Route path="/cases/:id" element={<CaseDetailPage />} />
              <Route path="/hr/entitlements" element={<StaffEntitlementsPage />} />
              <Route path="/hr/approvals" element={<HRApprovalsPage />} />
            </Route>
            {/* Standalone pages — auth protected but no sidebar/header */}
            <Route path="/billing/receipt/:apptId" element={<AppointmentReceiptPage />} />
            <Route path="/lab/results/:apptId"     element={<LabResultsReportPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </Provider>
  );
}
