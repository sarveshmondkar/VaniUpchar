import { MASTER_TYPES, DEFAULT_MASTER_COLOR } from '../constants/masterTypes.js';
import { SYSTEM_REPORT_TEMPLATES } from '../constants/reportTemplates.js';

// Seeds the defaults of every master type that has no rows yet for the institute.
// `db` is the prisma client or a transaction client. Never touches existing rows.
export async function ensureInstituteMasters(db, instituteId) {
  const existing = await db.master.groupBy({ by: ['typeCode'], where: { instituteId }, _count: { _all: true } });
  const have = new Set(existing.map((e) => e.typeCode));
  const data = [];
  for (const type of MASTER_TYPES) {
    if (have.has(type.code)) continue;
    type.systemValues.forEach((sv, index) =>
      data.push({ instituteId, typeCode: type.code, label: sv.label, systemValue: sv.value, color: sv.color || DEFAULT_MASTER_COLOR, isDefault: type.code === 'PRIORITY' ? sv.value === 'MEDIUM' : index === 0 })
    );
  }
  if (data.length) await db.master.createMany({ data });
}

// Standard report templates (skipped when the institute already has them).
export async function ensureSystemTemplates(db, instituteId) {
  await db.reportTemplate.createMany({
    data: SYSTEM_REPORT_TEMPLATES.map((t) => ({
      instituteId,
      code: t.code,
      name: t.name,
      reportType: t.reportType,
      description: t.description,
      sections: t.sections,
      defaultSections: t.sections,
      isSystem: true,
    })),
    skipDuplicates: true,
  });
}

export async function seedInstituteContent(db, instituteId) {
  await ensureInstituteMasters(db, instituteId);
  await ensureSystemTemplates(db, instituteId);
}