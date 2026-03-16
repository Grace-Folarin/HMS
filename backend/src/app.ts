import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import { config } from './config/env';
import { apiLimiter } from './middleware/rateLimiter';
import { auditLog } from './middleware/auditLog';
import { errorHandler, notFound } from './middleware/errorHandler';

// Routers
import authRouter from './modules/auth/auth.router';
import usersRouter from './modules/users/users.router';
import patientsRouter from './modules/patients/patients.router';
import admissionsRouter from './modules/admissions/admissions.router';
import vitalsRouter from './modules/vitals/vitals.router';
import diagnosesRouter from './modules/diagnoses/diagnoses.router';
import prescriptionsRouter from './modules/prescriptions/prescriptions.router';
import nursingRouter from './modules/nursing/nursing.router';
import medicationsRouter from './modules/medications/medications.router';
import billingRouter from './modules/billing/billing.router';
import dashboardRouter from './modules/dashboard/dashboard.router';
import labRouter from './modules/lab/lab.router';
import appointmentsRouter from './modules/appointments/appointments.router';
import locationsRouter from './modules/locations/locations.router';
import reportsRouter from './modules/reports/reports.router';
import auditRouter from './modules/audit/audit.router';
import wardsRouter, { bedRouter } from './modules/wards/wards.router';
import inventoryRouter from './modules/inventory/inventory.router';
import referralsRouter from './modules/referrals/referrals.router';
import notificationsRouter from './modules/notifications/notifications.router';
import casesRouter from './modules/cases/cases.router';
import hrRouter from './modules/hr/hr.router';

const app = express();

// Security
app.use(helmet());
app.use(cors({
  origin: config.frontendUrl,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

// Parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Logging
if (config.env !== 'test') {
  app.use(morgan('dev'));
}

// Rate limiting
app.use(`/api/${config.apiVersion}`, apiLimiter);

// Audit logging
app.use(auditLog);

// Health check
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString(), version: config.apiVersion });
});

// API routes
const BASE = `/api/${config.apiVersion}`;
app.use(`${BASE}/auth`, authRouter);
app.use(`${BASE}/users`, usersRouter);
app.use(`${BASE}/patients`, patientsRouter);
app.use(`${BASE}/admissions`, admissionsRouter);
app.use(`${BASE}/vitals`, vitalsRouter);
app.use(`${BASE}/diagnoses`, diagnosesRouter);
app.use(`${BASE}/prescriptions`, prescriptionsRouter);
app.use(`${BASE}/nursing`, nursingRouter);
app.use(`${BASE}/medications`, medicationsRouter);
app.use(`${BASE}/billing`, billingRouter);
app.use(`${BASE}/dashboard`, dashboardRouter);
app.use(`${BASE}/lab`, labRouter);
app.use(`${BASE}/appointments`, appointmentsRouter);
app.use(`${BASE}/locations`, locationsRouter);
app.use(`${BASE}/reports`, reportsRouter);
app.use(`${BASE}/audit-logs`, auditRouter);
app.use(`${BASE}/wards`, wardsRouter);
app.use(`${BASE}/beds`, bedRouter);
app.use(`${BASE}/inventory`, inventoryRouter);
app.use(`${BASE}/referrals`, referralsRouter);
app.use(`${BASE}/notifications`, notificationsRouter);
app.use(`${BASE}/cases`, casesRouter);
app.use(`${BASE}/hr`, hrRouter);

// 404 and error handler
app.use(notFound);
app.use(errorHandler);

export default app;
