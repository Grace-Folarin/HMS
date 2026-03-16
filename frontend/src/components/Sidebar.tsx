import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  UserCheck,
  Stethoscope,
  Activity,
  FileText,
  Pill,
  ClipboardList,
  Receipt,
  Settings,
  LogOut,
  Hospital,
  FlaskConical,
  CalendarDays,
  Building2,
  BarChart2,
  Shield,
  BedDouble,
  Package,
  ArrowLeftRight,
  FolderOpen,
  Briefcase,
  ClipboardCheck,
} from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { logout } from '../store/slices/authSlice';
import type { Role } from '../types';

interface NavItem {
  to: string;
  label: string;
  icon: React.ReactNode;
  roles?: Role[];
}

const navItems: NavItem[] = [
  { to: '/dashboard', label: 'Dashboard', icon: <LayoutDashboard className="h-5 w-5" /> },
  {
    to: '/patients',
    label: 'Patients',
    icon: <Users className="h-5 w-5" />,
    roles: ['SuperAdmin', 'LocationAdmin', 'Receptionist', 'Nurse', 'Doctor'],
  },
  {
    to: '/admissions',
    label: 'Admissions',
    icon: <UserCheck className="h-5 w-5" />,
    roles: ['SuperAdmin', 'LocationAdmin', 'Receptionist', 'Nurse', 'Doctor'],
  },
  {
    to: '/vitals',
    label: 'Vitals',
    icon: <Activity className="h-5 w-5" />,
    roles: ['SuperAdmin', 'LocationAdmin', 'Nurse', 'Doctor'],
  },
  {
    to: '/diagnoses',
    label: 'Diagnoses',
    icon: <Stethoscope className="h-5 w-5" />,
    roles: ['SuperAdmin', 'LocationAdmin', 'Doctor'],
  },
  {
    to: '/prescriptions',
    label: 'Prescriptions',
    icon: <FileText className="h-5 w-5" />,
    roles: ['SuperAdmin', 'LocationAdmin', 'Doctor', 'Pharmacist'],
  },
  {
    to: '/medications',
    label: 'Medications',
    icon: <Pill className="h-5 w-5" />,
    roles: ['SuperAdmin', 'LocationAdmin', 'Pharmacist', 'Doctor', 'Audit'],
  },
  {
    to: '/nursing',
    label: 'Nursing Notes',
    icon: <ClipboardList className="h-5 w-5" />,
    roles: ['SuperAdmin', 'LocationAdmin', 'Nurse'],
  },
  {
    to: '/billing',
    label: 'Billing',
    icon: <Receipt className="h-5 w-5" />,
    roles: ['SuperAdmin', 'LocationAdmin', 'Receptionist', 'HR', 'Audit'],
  },
  {
    to: '/users',
    label: 'Users',
    icon: <Settings className="h-5 w-5" />,
    roles: ['SuperAdmin', 'LocationAdmin', 'HR'],
  },
  {
    to: '/lab',
    label: 'Lab Orders',
    icon: <FlaskConical className="h-5 w-5" />,
    roles: ['SuperAdmin', 'LocationAdmin', 'Doctor', 'Nurse', 'LabTechnician'],
  },
  {
    to: '/appointments',
    label: 'Appointments',
    icon: <CalendarDays className="h-5 w-5" />,
    roles: ['SuperAdmin', 'LocationAdmin', 'Receptionist', 'Doctor', 'Nurse', 'Patient'],
  },
  {
    to: '/locations',
    label: 'Locations',
    icon: <Building2 className="h-5 w-5" />,
    roles: ['SuperAdmin', 'LocationAdmin'],
  },
  {
    to: '/reports',
    label: 'Reports',
    icon: <BarChart2 className="h-5 w-5" />,
    roles: ['SuperAdmin', 'LocationAdmin', 'Audit', 'HR'],
  },
  {
    to: '/audit-logs',
    label: 'Audit Logs',
    icon: <Shield className="h-5 w-5" />,
    roles: ['SuperAdmin', 'LocationAdmin', 'Audit'],
  },
  {
    to: '/wards',
    label: 'Wards & Beds',
    icon: <BedDouble className="h-5 w-5" />,
    roles: ['SuperAdmin', 'LocationAdmin', 'Nurse', 'Receptionist', 'Doctor'],
  },
  {
    to: '/inventory',
    label: 'Inventory',
    icon: <Package className="h-5 w-5" />,
    roles: ['SuperAdmin', 'LocationAdmin', 'Pharmacist', 'Nurse', 'Audit'],
  },
  {
    to: '/referrals',
    label: 'Referrals',
    icon: <ArrowLeftRight className="h-5 w-5" />,
    roles: ['SuperAdmin', 'LocationAdmin', 'Doctor', 'Nurse'],
  },
  {
    to: '/cases',
    label: 'Cases',
    icon: <FolderOpen className="h-5 w-5" />,
    roles: ['SuperAdmin', 'LocationAdmin', 'Doctor', 'Nurse', 'Patient'],
  },
  // ── HR Module ──────────────────────────────────────────────────────────────
  {
    to: '/hr/entitlements',
    label: 'Staff Entitlements',
    icon: <Briefcase className="h-5 w-5" />,
    roles: ['SuperAdmin', 'LocationAdmin', 'HR'],
  },
  {
    to: '/hr/approvals',
    label: 'Waiver Approvals',
    icon: <ClipboardCheck className="h-5 w-5" />,
    roles: ['SuperAdmin', 'LocationAdmin', 'HR'],
  },
];

export function Sidebar() {
  const { user } = useAppSelector((s) => s.auth);
  const dispatch = useAppDispatch();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await dispatch(logout());
    navigate('/login');
  };

  const visibleItems = navItems.filter(
    (item) => !item.roles || (user && item.roles.includes(user.role))
  );

  return (
    <aside className="flex h-screen w-64 flex-col bg-gray-900 text-white print:hidden">
      {/* Logo */}
      <div className="flex items-center gap-2 border-b border-gray-700 px-6 py-5">
        <Hospital className="h-7 w-7 text-blue-400" />
        <span className="text-lg font-bold">HMS Portal</span>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4">
        <ul className="space-y-1">
          {visibleItems.map((item) => (
            <li key={item.to}>
              <NavLink
                to={item.to}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-blue-600 text-white'
                      : 'text-gray-300 hover:bg-gray-800 hover:text-white'
                  }`
                }
              >
                {item.icon}
                {item.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      {/* User info & logout */}
      <div className="border-t border-gray-700 px-4 py-4">
        {user && (
          <div className="mb-3 px-2">
            <p className="text-sm font-medium text-white">
              {user.first_name} {user.last_name}
            </p>
            <p className="text-xs text-gray-400">{user.role}</p>
          </div>
        )}
        <button
          onClick={handleLogout}
          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-gray-300 hover:bg-gray-800 hover:text-white"
        >
          <LogOut className="h-4 w-4" />
          Sign out
        </button>
      </div>
    </aside>
  );
}
