import { useEffect, useState, useCallback } from 'react';
import { useForm } from 'react-hook-form';
import { ClipboardList, Plus, Search } from 'lucide-react';
import { nursingApi } from '../../api/nursing';
import { admissionsApi } from '../../api/admissions';
import { useAppSelector } from '../../store/hooks';
import type { NursingNote, Admission, NoteType } from '../../types';
import { PageLoader } from '../../components/LoadingSpinner';
import { ErrorMessage } from '../../components/ErrorMessage';
import { Modal } from '../../components/Modal';
import { Badge, triageBadge } from '../../components/Badge';
import { formatDateTime } from '../../utils/formatters';

type NoteForm = {
  note_type: NoteType;
  note: string;
};

const inputCls = 'w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500';
const labelCls = 'mb-1 block text-sm font-medium text-gray-700';

type BadgeVariant = 'success' | 'warning' | 'danger' | 'info' | 'default' | 'purple';

const NOTE_TYPES: NoteType[] = ['General', 'Shift Handover', 'Medication Admin', 'Wound Care', 'Observation'];

function noteTypeBadge(type: string) {
  const map: Record<string, BadgeVariant> = {
    General: 'default',
    'Shift Handover': 'info',
    'Medication Admin': 'warning',
    'Wound Care': 'purple',
    Observation: 'success',
  };
  return <Badge variant={map[type] ?? 'default'}>{type}</Badge>;
}

export default function NursingPage() {
  const { user } = useAppSelector((s) => s.auth);
  const [admissions, setAdmissions] = useState<Admission[]>([]);
  const [filteredAdmissions, setFilteredAdmissions] = useState<Admission[]>([]);
  const [admissionsSearch, setAdmissionsSearch] = useState('');
  const [admissionsLoading, setAdmissionsLoading] = useState(true);
  const [admissionsError, setAdmissionsError] = useState('');

  const [selected, setSelected] = useState<Admission | null>(null);
  const [notes, setNotes] = useState<NursingNote[]>([]);
  const [notesLoading, setNotesLoading] = useState(false);
  const [notesError, setNotesError] = useState('');

  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const { register, handleSubmit, reset, formState: { errors } } = useForm<NoteForm>({
    defaultValues: { note_type: 'General' },
  });

  const loadAdmissions = useCallback(async () => {
    try {
      setAdmissionsLoading(true);
      setAdmissionsError('');
      const res = await admissionsApi.list({
        status: 'Admitted',
        limit: 50,
        location_id: user?.location_id ?? undefined,
      });
      setAdmissions(res.data);
      setFilteredAdmissions(res.data);
    } catch (err: unknown) {
      setAdmissionsError((err as Error).message || 'Failed to load admissions');
    } finally {
      setAdmissionsLoading(false);
    }
  }, [user?.location_id]);

  useEffect(() => { loadAdmissions(); }, [loadAdmissions]);

  useEffect(() => {
    const q = admissionsSearch.toLowerCase();
    setFilteredAdmissions(
      admissions.filter((a) =>
        !q ||
        (a.patient_name ?? '').toLowerCase().includes(q) ||
        (a.ward ?? '').toLowerCase().includes(q)
      )
    );
  }, [admissionsSearch, admissions]);

  const loadNotes = useCallback(async (admissionId: number) => {
    try {
      setNotesLoading(true);
      setNotesError('');
      const res = await nursingApi.getByAdmission(admissionId);
      setNotes(res.data);
    } catch (err: unknown) {
      setNotesError((err as Error).message || 'Failed to load nursing notes');
    } finally {
      setNotesLoading(false);
    }
  }, []);

  const selectAdmission = (admission: Admission) => {
    setSelected(admission);
    loadNotes(admission.id);
  };

  const onSubmit = async (data: NoteForm) => {
    if (!selected) return;
    try {
      setSaving(true);
      setFormError('');
      await nursingApi.create({
        admission_id: selected.id,
        note_type: data.note_type,
        note: data.note,
      });
      setShowModal(false);
      reset({ note_type: 'General' });
      loadNotes(selected.id);
    } catch (err: unknown) {
      setFormError((err as Error).message || 'Failed to add nursing note');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex h-[calc(100vh-4rem)] gap-0 -m-8">
      {/* Left Panel */}
      <div className="flex w-80 flex-shrink-0 flex-col border-r border-gray-200 bg-white">
        <div className="border-b border-gray-200 p-4">
          <h2 className="font-semibold text-gray-900">Active Admissions</h2>
          <div className="relative mt-2">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Search patient or ward..."
              value={admissionsSearch}
              onChange={(e) => setAdmissionsSearch(e.target.value)}
              className="w-full rounded-lg border border-gray-300 py-2 pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>
        <div className="flex-1 overflow-y-auto">
          {admissionsLoading ? (
            <div className="p-4 text-center text-sm text-gray-500">Loading…</div>
          ) : admissionsError ? (
            <div className="p-4 text-center text-sm text-red-600">{admissionsError}</div>
          ) : filteredAdmissions.length === 0 ? (
            <div className="p-4 text-center text-sm text-gray-500">No active admissions found.</div>
          ) : (
            filteredAdmissions.map((a) => (
              <button
                key={a.id}
                onClick={() => selectAdmission(a)}
                className={`w-full border-b border-gray-100 p-3 text-left transition-colors hover:bg-gray-50 ${
                  selected?.id === a.id ? 'border-l-4 border-l-blue-500 bg-blue-50' : ''
                }`}
              >
                <p className="font-medium text-gray-900">{a.patient_name ?? `Admission #${a.id}`}</p>
                <p className="mt-0.5 text-xs text-gray-500">
                  {a.ward ? `${a.ward}${a.bed_number ? ` · Bed ${a.bed_number}` : ''}` : 'No ward assigned'}
                </p>
                <div className="mt-1">{triageBadge(a.triage_level)}</div>
              </button>
            ))
          )}
        </div>
      </div>

      {/* Right Panel */}
      <div className="flex flex-1 flex-col overflow-hidden bg-gray-50">
        {!selected ? (
          <div className="flex flex-1 flex-col items-center justify-center text-gray-400">
            <ClipboardList className="mb-3 h-12 w-12" />
            <p className="text-lg font-medium">Select an admission to view nursing notes</p>
            <p className="mt-1 text-sm">Choose a patient from the list on the left</p>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between border-b border-gray-200 bg-white px-6 py-4">
              <div>
                <h1 className="text-lg font-semibold text-gray-900">
                  {selected.patient_name ?? `Admission #${selected.id}`}
                </h1>
                <p className="text-sm text-gray-500">Nursing Notes</p>
              </div>
              <button
                onClick={() => { setShowModal(true); setFormError(''); reset({ note_type: 'General' }); }}
                className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
              >
                <Plus className="h-4 w-4" />
                Add Note
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              {notesLoading ? (
                <PageLoader />
              ) : notesError ? (
                <ErrorMessage message={notesError} onRetry={() => loadNotes(selected.id)} />
              ) : notes.length === 0 ? (
                <div className="rounded-xl border border-gray-200 bg-white py-12 text-center text-sm text-gray-500">
                  No nursing notes recorded yet.
                </div>
              ) : (
                <div className="space-y-3">
                  {notes.map((n) => (
                    <div key={n.id} className="rounded-xl border border-gray-200 bg-white p-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          {noteTypeBadge(n.note_type)}
                          <span className="text-sm font-medium text-gray-700">
                            {n.nurse_name ?? `Nurse #${n.nurse_id}`}
                          </span>
                        </div>
                        <span className="text-xs text-gray-400">{formatDateTime(n.created_at)}</span>
                      </div>
                      <p className="mt-3 whitespace-pre-wrap text-sm text-gray-700">{n.note}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* Add Note Modal */}
      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title="Add Nursing Note">
        {formError && (
          <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{formError}</div>
        )}
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className={labelCls}>Note Type *</label>
            <select className={inputCls} {...register('note_type', { required: true })}>
              {NOTE_TYPES.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>Note *</label>
            <textarea
              rows={6}
              className={inputCls}
              placeholder="Enter nursing note..."
              {...register('note', { required: 'Note is required' })}
            />
            {errors.note && <p className="mt-1 text-xs text-red-600">{errors.note.message}</p>}
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShowModal(false)}
              className="rounded-lg border border-gray-300 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {saving ? 'Saving…' : 'Add Note'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
