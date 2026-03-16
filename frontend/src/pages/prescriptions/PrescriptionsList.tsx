
import { useState, useEffect, useCallback } from "react";
import { useForm } from "react-hook-form";
import { Link } from "react-router-dom";
import {
  Plus,
  CheckCircle,
  XCircle,
  Pill,
  RefreshCw,
  Clock,
} from "lucide-react";
import { PageLoader } from "../../components/LoadingSpinner";
import { ErrorMessage } from "../../components/ErrorMessage";
import { Modal } from "../../components/Modal";
import { Pagination } from "../../components/Pagination";
import { prescriptionStatusBadge } from "../../components/Badge";
import { prescriptionsApi } from "../../api/prescriptions";
import { medicationsApi } from "../../api/medications";
import { admissionsApi } from "../../api/admissions";
import { useAppSelector } from "../../store/hooks";
import { formatDateTime } from "../../utils/formatters";
import type { Prescription, Medication, Admission, RouteOfAdmin } from "../../types";

// ─── Types & Constants ────────────────────────────────────────────────────────

type StatusFilter = "Pending" | "Dispensed" | "Cancelled";

type ActionState = "dispense" | "cancel" | null;

interface NewPrescriptionForm {
  admission_id: string;
  medication_id: string;
  dosage: string;
  route: RouteOfAdmin;
  frequency: string;
  duration: string;
  instructions?: string;
  special_notes?: string;
}

const ROUTES: RouteOfAdmin[] = [
  "Oral",
  "IV",
  "IM",
  "SC",
  "Topical",
  "Inhalation",
  "Other",
];

const LIMIT = 15;

const INPUT_CLS =
  "w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500";
const INPUT_ERR_CLS =
  "w-full rounded-lg border border-red-300 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-red-500";

// ─── Component ────────────────────────────────────────────────────────────────

export default function PrescriptionsList() {
  const { user } = useAppSelector((s) => s.auth);
  const locationId = user?.location_id ?? undefined;

  // List state
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [activeFilter, setActiveFilter] = useState<StatusFilter>("Pending");

  // Per-row dispense/cancel in-progress indicator keyed by prescription id
  const [actionLoading, setActionLoading] = useState(
    {} as Record<number, ActionState>
  );

  // New-prescription modal
  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Dropdown data loaded when modal opens
  const [admissions, setAdmissions] = useState<Admission[]>([]);
  const [medications, setMedications] = useState<Medication[]>([]);
  const [dropdownsLoading, setDropdownsLoading] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<NewPrescriptionForm>();

  // ── Fetch pending prescriptions ─────────────────────────────────────────────
  const fetchPrescriptions = useCallback(
    async (p: number = 1) => {
      setLoading(true);
      setError(null);
      try {
        const res = await prescriptionsApi.listPending({
          page: p,
          limit: LIMIT,
          location_id: locationId,
        });
        setPrescriptions(res.data);
        setPage(res.pagination.page);
        setTotalPages(res.pagination.totalPages);
        setTotal(res.pagination.total);
      } catch (err: any) {
        setError(
          err?.response?.data?.message ?? "Failed to load prescriptions."
        );
      } finally {
        setLoading(false);
      }
    },
    [locationId]
  );

  useEffect(() => {
    fetchPrescriptions(1);
  }, [fetchPrescriptions]);

  // ── Load dropdown data when modal opens ─────────────────────────────────────
  useEffect(() => {
    if (!showModal) return;
    setDropdownsLoading(true);
    Promise.all([
      admissionsApi.list({ status: "Admitted", limit: 50, location_id: locationId }),
      medicationsApi.list({ limit: 100, location_id: locationId }),
    ])
      .then(([admRes, medRes]) => {
        setAdmissions(admRes.data);
        setMedications(medRes.data);
      })
      .catch(() => {
        // dropdowns will render empty with warning labels
      })
      .finally(() => setDropdownsLoading(false));
  }, [showModal, locationId]);

  // ── Dispense ────────────────────────────────────────────────────────────────
  const handleDispense = async (id: number) => {
    setActionLoading((prev) => ({ ...prev, [id]: "dispense" }));
    try {
      await prescriptionsApi.dispense(id);
      await fetchPrescriptions(page);
    } catch (err: any) {
      alert(err?.response?.data?.message ?? "Failed to dispense prescription.");
    } finally {
      setActionLoading((prev) => ({ ...prev, [id]: null }));
    }
  };

  // ── Cancel ──────────────────────────────────────────────────────────────────
  const handleCancel = async (id: number) => {
    if (!window.confirm("Are you sure you want to cancel this prescription?"))
      return;
    setActionLoading((prev) => ({ ...prev, [id]: "cancel" }));
    try {
      await prescriptionsApi.cancel(id);
      await fetchPrescriptions(page);
    } catch (err: any) {
      alert(err?.response?.data?.message ?? "Failed to cancel prescription.");
    } finally {
      setActionLoading((prev) => ({ ...prev, [id]: null }));
    }
  };

  // ── Submit new prescription ─────────────────────────────────────────────────
  const onSubmit = async (data: NewPrescriptionForm) => {
    setSubmitting(true);
    setSubmitError(null);
    try {
      await prescriptionsApi.create({
        admission_id: Number(data.admission_id),
        medication_id: Number(data.medication_id),
        dosage: data.dosage.trim(),
        route: data.route,
        frequency: data.frequency.trim(),
        duration: data.duration.trim(),
        instructions: data.instructions?.trim() || undefined,
        special_notes: data.special_notes?.trim() || undefined,
      });
      setShowModal(false);
      reset();
      await fetchPrescriptions(1);
    } catch (err: any) {
      setSubmitError(
        err?.response?.data?.message ?? "Failed to create prescription."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenModal = () => {
    reset();
    setSubmitError(null);
    setShowModal(true);
  };

  const handleCloseModal = () => {
    if (submitting) return;
    setShowModal(false);
    reset();
    setSubmitError(null);
  };

  // ── Tab definitions ─────────────────────────────────────────────────────────
  const tabs = [
    {
      label: "Pending",
      value: "Pending" as StatusFilter,
      icon: <Clock className="h-3.5 w-3.5" />,
      comingSoon: false,
    },
    {
      label: "Dispensed",
      value: "Dispensed" as StatusFilter,
      icon: <CheckCircle className="h-3.5 w-3.5" />,
      comingSoon: true,
    },
    {
      label: "Cancelled",
      value: "Cancelled" as StatusFilter,
      icon: <XCircle className="h-3.5 w-3.5" />,
      comingSoon: true,
    },
  ];

  // ── Render ──────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Prescription Queue
          </h1>
          <p className="mt-0.5 text-sm text-gray-500">
            {loading
              ? "Loading..."
              : total > 0
              ? `${total} pending prescription${total !== 1 ? "s" : ""} awaiting dispensing`
              : "Pharmacy prescription management"}
          </p>
        </div>
        <button
          onClick={handleOpenModal}
          className="flex w-fit items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" />
          New Prescription
        </button>
      </div>

      {/* Status Filter Tabs */}
      <div className="flex items-center gap-1 border-b border-gray-200">
        {tabs.map((tab) => (
          <button
            key={tab.value}
            onClick={() => {
              if (!tab.comingSoon) setActiveFilter(tab.value);
            }}
            disabled={tab.comingSoon}
            title={tab.comingSoon ? "Coming soon" : undefined}
            className={
              "flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium transition-colors " +
              (activeFilter === tab.value && !tab.comingSoon
                ? "border-b-2 border-blue-600 text-blue-600"
                : tab.comingSoon
                ? "cursor-not-allowed text-gray-300"
                : "text-gray-500 hover:text-gray-700")
            }
          >
            {tab.icon}
            {tab.label}
            {tab.comingSoon && (
              <span className="ml-0.5 rounded bg-gray-100 px-1.5 py-0.5 text-xs font-normal text-gray-400">
                Soon
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Main Content */}
      {loading ? (
        <PageLoader />
      ) : error ? (
        <ErrorMessage
          message={error}
          onRetry={() => fetchPrescriptions(page)}
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
          {prescriptions.length === 0 ? (
            /* Empty State */
            <div className="flex flex-col items-center justify-center gap-3 py-20 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-gray-100">
                <Pill className="h-8 w-8 text-gray-400" />
              </div>
              <p className="text-sm font-semibold text-gray-600">
                No pending prescriptions
              </p>
              <p className="max-w-xs text-xs text-gray-400">
                Prescriptions ordered by doctors will appear here, waiting to
                be dispensed by the pharmacy team.
              </p>
              <button
                onClick={handleOpenModal}
                className="mt-1 flex items-center gap-1.5 rounded-lg border border-dashed border-blue-300 px-4 py-2 text-xs font-medium text-blue-600 transition-colors hover:border-blue-400 hover:bg-blue-50"
              >
                <Plus className="h-3.5 w-3.5" />
                Add first prescription
              </button>
            </div>
          ) : (
            <>
              {/* Prescriptions Table */}
              <div className="overflow-x-auto">
                <table className="w-full min-w-[900px]">
                  <thead>
                    <tr className="border-b border-gray-100 bg-gray-50">
                      <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                        Medication
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                        Admission
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                        Doctor
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                        Dosage / Route
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                        Frequency / Duration
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                        Status
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                        Created At
                      </th>
                      <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-gray-500">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {prescriptions.map((rx) => {
                      const isActing = !!actionLoading[rx.id];
                      return (
                        <tr
                          key={rx.id}
                          className="transition-colors hover:bg-gray-50"
                        >
                          {/* Medication Name */}
                          <td className="px-4 py-3">
                            <p className="text-sm font-medium text-gray-900">
                              {rx.medication_name ??
                                `Medication #${rx.medication_id}`}
                            </p>
                          </td>

                          {/* Admission ID link */}
                          <td className="px-4 py-3">
                            <Link
                              to={`/admissions/${rx.admission_id}`}
                              className="text-sm font-semibold text-blue-600 hover:underline"
                            >
                              #{rx.admission_id}
                            </Link>
                          </td>

                          {/* Doctor Name */}
                          <td className="px-4 py-3">
                            <p className="text-sm text-gray-700">
                              {rx.doctor_name ?? "\u2014"}
                            </p>
                          </td>

                          {/* Dosage + Route */}
                          <td className="px-4 py-3">
                            <p className="text-sm font-medium text-gray-900">
                              {rx.dosage}
                            </p>
                            <p className="text-xs text-gray-500">{rx.route}</p>
                          </td>

                          {/* Frequency + Duration */}
                          <td className="px-4 py-3">
                            <p className="text-sm text-gray-900">
                              {rx.frequency}
                            </p>
                            <p className="text-xs text-gray-500">
                              {rx.duration}
                            </p>
                          </td>

                          {/* Status Badge */}
                          <td className="px-4 py-3">
                            {prescriptionStatusBadge(rx.status)}
                          </td>

                          {/* Created At */}
                          <td className="px-4 py-3">
                            <p className="whitespace-nowrap text-sm text-gray-600">
                              {formatDateTime(rx.created_at)}
                            </p>
                          </td>

                          {/* Actions: Dispense / Cancel for Pending only */}
                          <td className="px-4 py-3">
                            {rx.status === "Pending" && (
                              <div className="flex items-center justify-end gap-2">
                                {/* Dispense button */}
                                <button
                                  onClick={() => handleDispense(rx.id)}
                                  disabled={isActing}
                                  title="Mark as dispensed"
                                  className="flex items-center gap-1 rounded-lg bg-green-50 px-2.5 py-1.5 text-xs font-semibold text-green-700 transition-colors hover:bg-green-100 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                  {actionLoading[rx.id] === "dispense" ? (
                                    <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                                  ) : (
                                    <CheckCircle className="h-3.5 w-3.5" />
                                  )}
                                  {actionLoading[rx.id] === "dispense"
                                    ? "Dispensing..."
                                    : "Dispense"}
                                </button>

                                {/* Cancel button */}
                                <button
                                  onClick={() => handleCancel(rx.id)}
                                  disabled={isActing}
                                  title="Cancel prescription"
                                  className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-red-600 transition-colors hover:text-red-800 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                  {actionLoading[rx.id] === "cancel" ? (
                                    <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                                  ) : (
                                    <XCircle className="h-3.5 w-3.5" />
                                  )}
                                  {actionLoading[rx.id] === "cancel"
                                    ? "Cancelling..."
                                    : "Cancel"}
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              <Pagination
                page={page}
                totalPages={totalPages}
                onPageChange={(p) => fetchPrescriptions(p)}
              />
            </>
          )}
        </div>
      )}

      {/* New Prescription Modal */}
      <Modal
        isOpen={showModal}
        onClose={handleCloseModal}
        title="New Prescription"
        size="lg"
      >
        {dropdownsLoading ? (
          <PageLoader />
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            {/* Submit-level error banner */}
            {submitError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {submitError}
              </div>
            )}

            {/* Admission select */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">
                Admission <span className="text-red-500">*</span>
              </label>
              <select
                {...register("admission_id", {
                  required: "Admission is required",
                })}
                className={errors.admission_id ? INPUT_ERR_CLS : INPUT_CLS}
              >
                <option value="">Select active admission...</option>
                {admissions.map((adm) => (
                  <option key={adm.id} value={adm.id}>
                    #{adm.id}
                    {adm.patient_name ? ` \u2014 ${adm.patient_name}` : ""}
                    {adm.chief_complaint ? ` (${adm.chief_complaint})` : ""}
                  </option>
                ))}
              </select>
              {errors.admission_id && (
                <p className="mt-1 text-xs text-red-600">
                  {errors.admission_id.message}
                </p>
              )}
              {admissions.length === 0 && !dropdownsLoading && (
                <p className="mt-1 text-xs text-amber-600">
                  No active admissions found for this location.
                </p>
              )}
            </div>

            {/* Medication select */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">
                Medication <span className="text-red-500">*</span>
              </label>
              <select
                {...register("medication_id", {
                  required: "Medication is required",
                })}
                className={errors.medication_id ? INPUT_ERR_CLS : INPUT_CLS}
              >
                <option value="">Select medication...</option>
                {medications.map((med) => (
                  <option key={med.id} value={med.id}>
                    {med.generic_name}
                    {med.brand_name ? ` (${med.brand_name})` : ""} \u2014{" "}
                    {med.strength} [{med.dosage_form}]
                  </option>
                ))}
              </select>
              {errors.medication_id && (
                <p className="mt-1 text-xs text-red-600">
                  {errors.medication_id.message}
                </p>
              )}
              {medications.length === 0 && !dropdownsLoading && (
                <p className="mt-1 text-xs text-amber-600">
                  No medications found. Add items to the formulary first.
                </p>
              )}
            </div>

            {/* Dosage + Route (2-column grid) */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-gray-700">
                  Dosage <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. 500mg, 10ml"
                  {...register("dosage", { required: "Dosage is required" })}
                  className={errors.dosage ? INPUT_ERR_CLS : INPUT_CLS}
                />
                {errors.dosage && (
                  <p className="mt-1 text-xs text-red-600">
                    {errors.dosage.message}
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-gray-700">
                  Route <span className="text-red-500">*</span>
                </label>
                <select
                  {...register("route", { required: "Route is required" })}
                  className={errors.route ? INPUT_ERR_CLS : INPUT_CLS}
                >
                  <option value="">Select route...</option>
                  {ROUTES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
                {errors.route && (
                  <p className="mt-1 text-xs text-red-600">
                    {errors.route.message}
                  </p>
                )}
              </div>
            </div>

            {/* Frequency + Duration (2-column grid) */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-gray-700">
                  Frequency <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. TDS, BD, OD, PRN"
                  {...register("frequency", {
                    required: "Frequency is required",
                  })}
                  className={errors.frequency ? INPUT_ERR_CLS : INPUT_CLS}
                />
                {errors.frequency && (
                  <p className="mt-1 text-xs text-red-600">
                    {errors.frequency.message}
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-gray-700">
                  Duration <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. 5 days, 2 weeks"
                  {...register("duration", {
                    required: "Duration is required",
                  })}
                  className={errors.duration ? INPUT_ERR_CLS : INPUT_CLS}
                />
                {errors.duration && (
                  <p className="mt-1 text-xs text-red-600">
                    {errors.duration.message}
                  </p>
                )}
              </div>
            </div>

            {/* Instructions (optional) */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">
                Instructions{" "}
                <span className="font-normal text-gray-400">(optional)</span>
              </label>
              <textarea
                rows={2}
                placeholder="e.g. Take after meals with plenty of water"
                {...register("instructions")}
                className={"resize-none " + INPUT_CLS}
              />
            </div>

            {/* Special Notes (optional) */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">
                Special Notes{" "}
                <span className="font-normal text-gray-400">(optional)</span>
              </label>
              <textarea
                rows={2}
                placeholder="e.g. Monitor for allergic reaction, avoid direct sunlight"
                {...register("special_notes")}
                className={"resize-none " + INPUT_CLS}
              />
            </div>

            {/* Form Actions */}
            <div className="flex justify-end gap-3 border-t border-gray-100 pt-4">
              <button
                type="button"
                onClick={handleCloseModal}
                disabled={submitting}
                className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
              >
                {submitting ? (
                  <>
                    <RefreshCw className="h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Plus className="h-4 w-4" />
                    Create Prescription
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
