import React, { useEffect, useState } from 'react';
import { CalendarClock, Save, Sparkles, X } from 'lucide-react';
import { EquipmentRecord } from '../types/equipment';
import { addMonthsToDate, evaluateDateField, parseFlexibleDate } from '../utils/dateParser';

interface EquipmentFormModalProps {
  isOpen: boolean;
  sheetName: string;
  initialRecord: EquipmentRecord | null;
  nextSr: string;
  warningDays: number;
  saving: boolean;
  onClose: () => void;
  onSave: (record: EquipmentRecord, isEdit: boolean) => Promise<void> | void;
}

const EQUIPMENT_PRESETS = [
  'Wheel Loader',
  'Bulldozer',
  'Excavator',
  'Water Tanker',
  'Air Compressor',
  'Boom Truck',
  'Mobile Crane (50T)',
  'Crane (80T)',
  'Dump Truck',
  'Rebar Cutting Machine',
  'Rebar Bending Machine',
  'Telehandler',
  'Roller Compactor',
  'Rigger Level II',
  'Rigger Level III',
];

const LOCATION_PRESETS = ['TCF', 'DISPOSAL', 'RC CASTING YARD', 'SITE ACCESS ROAD', 'BATCHING PLANT'];

function emptyRecord(nextSr: string): EquipmentRecord {
  return {
    id: `eq-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    sr: nextSr,
    equipmentType: '',
    plateNo: '',
    operatorName: '',
    contactNumber: '',
    operatorId: '',
    drivingLicenceExpiry: '',
    equipmentTuvExpiry: '',
    operatorTuvExpiry: '',
    prvStickerExpiry: '',
    location: 'TCF',
    shift: 'DAY',
    nationality: '',
    brand: '',
    model: '',
    remarks: '',
  };
}

export function EquipmentFormModal({
  isOpen,
  sheetName,
  initialRecord,
  nextSr,
  warningDays,
  saving,
  onClose,
  onSave,
}: EquipmentFormModalProps) {
  const [form, setForm] = useState<EquipmentRecord>(() => emptyRecord(nextSr));
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setForm(initialRecord ? { ...initialRecord } : emptyRecord(nextSr));
      setError('');
    }
  }, [isOpen, initialRecord, nextSr]);

  if (!isOpen) return null;

  const isEdit = Boolean(initialRecord);

  const updateField = <K extends keyof EquipmentRecord>(key: K, value: EquipmentRecord[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleQuickRenew = (
    key: 'drivingLicenceExpiry' | 'equipmentTuvExpiry' | 'operatorTuvExpiry' | 'prvStickerExpiry',
    months: number
  ) => {
    const renewedIso = addMonthsToDate(form[key], months);
    const formatted = parseFlexibleDate(renewedIso).displayDate;
    updateField(key, formatted);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.equipmentType.trim() && !form.plateNo.trim() && !form.operatorName.trim()) {
      setError('Enter at least an Equipment Type, Plate/Serial No, or Operator Name.');
      return;
    }
    setError('');
    await onSave(
      {
        ...form,
        updatedAt: new Date().toISOString(),
      },
      isEdit
    );
  };

  const renderDateField = (
    key: 'equipmentTuvExpiry' | 'operatorTuvExpiry' | 'drivingLicenceExpiry' | 'prvStickerExpiry',
    label: string,
    shortLabel: string
  ) => {
    const val = form[key] || '';
    const evalRes = evaluateDateField(key, label, shortLabel, val, warningDays);
    const toneClass =
      evalRes.status === 'expired'
        ? 'text-red-300'
        : evalRes.status === 'expiring'
        ? 'text-amber-300'
        : evalRes.status === 'valid'
        ? 'text-emerald-300'
        : 'text-zinc-500';

    return (
      <div className="space-y-1.5 rounded-xl border border-zinc-800/80 bg-zinc-950/60 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor={`field-${key}`} className="text-xs font-medium text-zinc-200">
            {label}
          </label>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => handleQuickRenew(key, 6)}
              className="rounded-md border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-[11px] font-medium text-zinc-300 hover:border-amber-500/40 hover:text-amber-200 transition-colors"
            >
              +6 mo
            </button>
            <button
              type="button"
              onClick={() => handleQuickRenew(key, 12)}
              className="rounded-md border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-[11px] font-medium text-zinc-300 hover:border-emerald-500/40 hover:text-emerald-200 transition-colors"
            >
              +1 yr
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <input
            id={`field-${key}`}
            type="text"
            value={val}
            onChange={(e) => updateField(key, e.target.value)}
            placeholder="DD-MMM-YYYY or N/A"
            className="h-10 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 font-mono text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-amber-500/60 focus:outline-none"
          />
          <input
            type="date"
            aria-label={`Pick ${label}`}
            value={evalRes.parsed.isoDate || ''}
            onChange={(e) => {
              if (!e.target.value) return;
              const formatted = parseFlexibleDate(e.target.value).displayDate;
              updateField(key, formatted);
            }}
            className="h-10 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 font-mono text-xs text-zinc-300 focus:border-amber-500/60 focus:outline-none"
          />
        </div>

        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span className={toneClass}>
            {evalRes.parsed.date ? `${evalRes.parsed.displayDate} · ${evalRes.message}` : evalRes.message}
          </span>
          {evalRes.parsed.wasCorrected && (
            <span className="inline-flex items-center gap-1 text-sky-300">
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              <span>{evalRes.parsed.correctionNote}</span>
            </span>
          )}
        </div>
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="equipment-modal-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-zinc-800 bg-zinc-950 shadow-2xl sm:rounded-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-zinc-800/90 px-5 py-4">
          <div className="min-w-0">
            <h2 id="equipment-modal-title" className="text-base font-bold text-zinc-50">
              {isEdit ? 'Edit & Renew Equipment Record' : 'Add Equipment Record'}
            </h2>
            <p className="mt-0.5 truncate text-xs text-zinc-400">Sheet: {sheetName}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-100 transition-colors"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form id="equipment-form" onSubmit={handleSubmit} className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          {error && (
            <div className="rounded-xl border border-red-500/40 bg-red-950/40 px-3.5 py-2.5 text-xs text-red-200">
              {error}
            </div>
          )}

          {/* Equipment Identification */}
          <div>
            <h3 className="mb-3 text-xs font-semibold text-zinc-400">Equipment Identification</h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-6">
              <div className="sm:col-span-1">
                <label className="mb-1 block text-xs font-medium text-zinc-300">SR</label>
                <input
                  type="text"
                  value={form.sr}
                  onChange={(e) => updateField('sr', e.target.value)}
                  placeholder="01"
                  className="h-10 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 font-mono text-xs text-zinc-100 focus:border-amber-500/60 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="mb-1 block text-xs font-medium text-zinc-300">
                  Equipment Type
                </label>
                <input
                  type="text"
                  list="equipment-type-presets"
                  value={form.equipmentType}
                  onChange={(e) => updateField('equipmentType', e.target.value)}
                  placeholder="Wheel Loader, Excavator, Crane..."
                  className="h-10 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-amber-500/60 focus:outline-none"
                />
                <datalist id="equipment-type-presets">
                  {EQUIPMENT_PRESETS.map((item) => (
                    <option key={item} value={item} />
                  ))}
                </datalist>
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-zinc-300">
                  Plate / Serial (Chassis) No
                </label>
                <input
                  type="text"
                  value={form.plateNo}
                  onChange={(e) => updateField('plateNo', e.target.value)}
                  placeholder="WL-5492EAA"
                  className="h-10 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 font-mono text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-amber-500/60 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-zinc-300">Brand</label>
                <input
                  type="text"
                  value={form.brand}
                  onChange={(e) => updateField('brand', e.target.value)}
                  placeholder="CAT, Komatsu, Volvo"
                  className="h-10 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-amber-500/60 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-zinc-300">Model</label>
                <input
                  type="text"
                  value={form.model}
                  onChange={(e) => updateField('model', e.target.value)}
                  placeholder="966H (2021)"
                  className="h-10 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-amber-500/60 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-zinc-300">Location</label>
                <input
                  type="text"
                  list="location-presets"
                  value={form.location}
                  onChange={(e) => updateField('location', e.target.value)}
                  placeholder="TCF, DISPOSAL, RC CASTING YARD"
                  className="h-10 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-amber-500/60 focus:outline-none"
                />
                <datalist id="location-presets">
                  {LOCATION_PRESETS.map((loc) => (
                    <option key={loc} value={loc} />
                  ))}
                </datalist>
              </div>
            </div>
          </div>

          {/* Operator Details */}
          <div>
            <h3 className="mb-3 text-xs font-semibold text-zinc-400">Operator &amp; Shift Details</h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-6">
              <div className="sm:col-span-3">
                <label className="mb-1 block text-xs font-medium text-zinc-300">
                  Operator Name
                </label>
                <input
                  type="text"
                  value={form.operatorName}
                  onChange={(e) => updateField('operatorName', e.target.value)}
                  placeholder="Full operator name"
                  className="h-10 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-amber-500/60 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="mb-1 block text-xs font-medium text-zinc-300">
                  Contact Number
                </label>
                <input
                  type="tel"
                  value={form.contactNumber}
                  onChange={(e) => updateField('contactNumber', e.target.value)}
                  placeholder="+966 5X XXX XXXX"
                  className="h-10 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 font-mono text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-amber-500/60 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-zinc-300">
                  Operator ID / Iqama No
                </label>
                <input
                  type="text"
                  value={form.operatorId}
                  onChange={(e) => updateField('operatorId', e.target.value)}
                  placeholder="248XXXXXXX"
                  className="h-10 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 font-mono text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-amber-500/60 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-zinc-300">Nationality</label>
                <input
                  type="text"
                  value={form.nationality}
                  onChange={(e) => updateField('nationality', e.target.value)}
                  placeholder="Pakistani, Indian, Saudi..."
                  className="h-10 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-amber-500/60 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-zinc-300">Shift</label>
                <select
                  value={form.shift}
                  onChange={(e) => updateField('shift', e.target.value)}
                  className="h-10 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 text-sm text-zinc-100 focus:border-amber-500/60 focus:outline-none"
                >
                  <option value="DAY">DAY</option>
                  <option value="NIGHT">NIGHT</option>
                  <option value="DAY / NIGHT">DAY / NIGHT</option>
                  <option value="STANDBY">STANDBY</option>
                </select>
              </div>
            </div>
          </div>

          {/* Expiry Dates & Quick Renew */}
          <div>
            <div className="mb-3 flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-amber-400" aria-hidden="true" />
              <h3 className="text-xs font-semibold text-zinc-400">
                Expiry Dates &amp; Quick Renewal
              </h3>
            </div>
            <div className="grid grid-cols-1 gap-3">
              {renderDateField(
                'equipmentTuvExpiry',
                'Equipment TUV / Sticker Expiration Date',
                'Eq. TUV'
              )}
              {renderDateField(
                'operatorTuvExpiry',
                'Operator TUV Certificate Expiration Date',
                'Op. TUV'
              )}
              {renderDateField(
                'drivingLicenceExpiry',
                'Driving Licence Expiration Date',
                'Licence'
              )}
              {renderDateField(
                'prvStickerExpiry',
                'PRV / Site Sticker Expiration Date (Optional)',
                'PRV'
              )}
            </div>
          </div>

          {/* Remarks */}
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-300">Remarks</label>
            <textarea
              rows={2}
              value={form.remarks}
              onChange={(e) => updateField('remarks', e.target.value)}
              placeholder="Inspection notes, renewal status, gate pass remarks..."
              className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-amber-500/60 focus:outline-none"
            />
          </div>
        </form>

        {/* Sticky Footer */}
        <div className="flex items-center justify-end gap-2.5 border-t border-zinc-800/90 bg-zinc-950 px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-xl border border-zinc-800 bg-zinc-900 px-4 text-xs font-semibold text-zinc-300 hover:bg-zinc-800 transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="equipment-form"
            disabled={saving}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-amber-500 px-5 text-xs font-bold text-zinc-950 hover:bg-amber-400 disabled:opacity-60 transition-colors"
          >
            <Save className="h-4 w-4" aria-hidden="true" />
            <span>{saving ? 'Saving...' : isEdit ? 'Save & Update' : 'Add Equipment'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
