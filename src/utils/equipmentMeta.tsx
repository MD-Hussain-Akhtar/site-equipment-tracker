import {
  Construction,
  Cog,
  Droplets,
  HardHat,
  Truck,
  Wind,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import { EquipmentRecord, RecordEvaluation } from '../types/equipment';

export interface EquipmentVisualMeta {
  icon: LucideIcon;
  categoryLabel: string;
  accentBg: string;
  accentText: string;
  accentBorder: string;
}

export function getEquipmentVisualMeta(equipmentType: string): EquipmentVisualMeta {
  const lower = (equipmentType || '').toLowerCase();

  if (lower.includes('crane') || lower.includes('boom')) {
    return {
      icon: Construction,
      categoryLabel: 'Lifting',
      accentBg: 'bg-amber-500/12',
      accentText: 'text-amber-300',
      accentBorder: 'border-amber-500/30',
    };
  }
  if (lower.includes('rigger')) {
    return {
      icon: HardHat,
      categoryLabel: 'Rigging Crew',
      accentBg: 'bg-sky-500/12',
      accentText: 'text-sky-300',
      accentBorder: 'border-sky-500/30',
    };
  }
  if (lower.includes('water') || lower.includes('tanker')) {
    return {
      icon: Droplets,
      categoryLabel: 'Tanker',
      accentBg: 'bg-cyan-500/12',
      accentText: 'text-cyan-300',
      accentBorder: 'border-cyan-500/30',
    };
  }
  if (lower.includes('compressor') || lower.includes('air')) {
    return {
      icon: Wind,
      categoryLabel: 'Air / Utility',
      accentBg: 'bg-indigo-500/12',
      accentText: 'text-indigo-300',
      accentBorder: 'border-indigo-500/30',
    };
  }
  if (lower.includes('rebar') || lower.includes('cutting') || lower.includes('bending')) {
    return {
      icon: Wrench,
      categoryLabel: 'Steel Yard',
      accentBg: 'bg-orange-500/12',
      accentText: 'text-orange-300',
      accentBorder: 'border-orange-500/30',
    };
  }
  if (lower.includes('dump') || lower.includes('truck')) {
    return {
      icon: Truck,
      categoryLabel: 'Haulage',
      accentBg: 'bg-emerald-500/12',
      accentText: 'text-emerald-300',
      accentBorder: 'border-emerald-500/30',
    };
  }
  // Wheel Loader, Excavator, Bulldozer, Telehandler, Roller Compactor
  return {
    icon: Cog,
    categoryLabel: 'Heavy Plant',
    accentBg: 'bg-zinc-800/90',
    accentText: 'text-amber-300',
    accentBorder: 'border-zinc-700/80',
  };
}

export function buildWhatsAppReminderUrl(
  record: EquipmentRecord,
  evaluation: RecordEvaluation
): string | null {
  const digits = (record.contactNumber || '').replace(/[^\d]/g, '');
  if (!digits) return null;

  const urgentChecks = evaluation.checks.filter(
    (c) => c.status === 'expired' || c.status === 'expiring'
  );

  const lines: string[] = [
    `Salam ${record.operatorName || 'Operator'},`,
    `Site Equipment Compliance Notice for *${record.equipmentType}* (${record.plateNo || 'Unit'}) at *${record.location || 'Site'}*:`,
  ];

  if (urgentChecks.length > 0) {
    for (const c of urgentChecks) {
      lines.push(`- ${c.fieldLabel}: ${c.parsed.displayDate} (${c.message})`);
    }
    lines.push('Please coordinate renewal immediately and submit updated copy to site safety/plant office.');
  } else {
    lines.push('Please confirm your latest TUV & licence documents are available on site.');
  }

  return `https://wa.me/${digits}?text=${encodeURIComponent(lines.join('\n'))}`;
}
