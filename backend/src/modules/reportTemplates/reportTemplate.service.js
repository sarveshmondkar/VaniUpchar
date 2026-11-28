import prisma from '../../config/prisma.js';
import ApiError from '../../utils/ApiError.js';
import { recordAudit } from '../../utils/auditLogger.js';
import { findScopedCase } from '../../utils/caseAccess.js';
import { SYSTEM_REPORT_TEMPLATES, REPORT_TYPES } from '../../constants/reportTemplates.js';
import { PLAN_STATUS } from '../../constants/statuses.js';
import { ensureSystemTemplates } from '../../utils/seedMasters.js';
import { TEMPLATE_VARIABLES, renderText } from './reportTemplate.variables.js';
import { computeGoalOutcomes, formatGoalOutcomes } from '../../utils/goalOutcomes.js';

export const listVariables = () => TEMPLATE_VARIABLES;

const titleCase = (v) => (v ? v.toLowerCase().replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) : '');

export const listTemplates = async (instituteId, { reportType, search } = {}) => {
  await ensureSystemTemplates(prisma, instituteId); // no-op once seeded (skipDuplicates)
  const where = { instituteId, isActive: true, ...(reportType ? { reportType } : {}), ...(search ? { name: { contains: search, mode: 'insensitive' } } : {}) };
  const items = await prisma.reportTemplate.findMany({ where, orderBy: [{ isSystem: 'desc' }, { reportType: 'asc' }, { name: 'asc' }] });
  return { items, reportTypes: REPORT_TYPES };
};

export const getTemplateById = async (instituteId, id) => {
  const item = await prisma.reportTemplate.findFirst({ where: { id, instituteId, isActive: true } });
  if (!item) throw ApiError.notFound('Report template not found');
  return item;
};

export const createTemplate = async (instituteId, data, actingUser) => {
  const created = await prisma.reportTemplate.create({
    data: {
      instituteId,
      createdById: actingUser.id,
      name: data.name,
      reportType: data.reportType,
      description: data.description ?? null,
      sections: data.sections,
      isActive: data.isActive,
      code: null,
      isSystem: false,
      defaultSections: null,
    },
  });
  await recordAudit({ instituteId, userId: actingUser.id, action: 'CREATE', module: 'report_templates', entityType: 'ReportTemplate', entityId: created.id, newValues: { name: created.name } });
  return created;
};

export const updateTemplate = async (instituteId, id, data, actingUser) => {
  const existing = await getTemplateById(instituteId, id);
  // Whitelist; standard templates keep their name and type.
  const patch = { description: data.description, sections: data.sections, isActive: data.isActive };
  if (!existing.isSystem) Object.assign(patch, { name: data.name, reportType: data.reportType });
  if (existing.isSystem && data.isActive === false) throw ApiError.badRequest('Standard templates cannot be deactivated');
  const clean = Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined));
  const updated = await prisma.reportTemplate.update({ where: { id }, data: clean });
  await recordAudit({ instituteId, userId: actingUser.id, action: 'UPDATE', module: 'report_templates', entityType: 'ReportTemplate', entityId: id, oldValues: { name: existing.name }, newValues: { ...clean, sections: clean.sections ? `${clean.sections.length} sections` : undefined } });
  return updated;
};

export const resetTemplate = async (instituteId, id, actingUser) => {
  const existing = await getTemplateById(instituteId, id);
  const defaults = SYSTEM_REPORT_TEMPLATES.find((t) => t.code === existing.code);
  if (!existing.isSystem || !defaults) throw ApiError.badRequest('Only standard templates can be reset');
  const updated = await prisma.reportTemplate.update({
    where: { id },
    data: { name: defaults.name, reportType: defaults.reportType, description: defaults.description, sections: defaults.sections },
  });
  await recordAudit({ instituteId, userId: actingUser.id, action: 'UPDATE', module: 'report_templates', entityType: 'ReportTemplate', entityId: id, newValues: { reset: true } });
  return updated;
};

export const deleteTemplate = async (instituteId, id, actingUser) => {
  const existing = await getTemplateById(instituteId, id);
  if (existing.isSystem) throw ApiError.badRequest('Standard templates cannot be deleted');
  await prisma.reportTemplate.update({ where: { id }, data: { isActive: false } });
  await recordAudit({ instituteId, userId: actingUser.id, action: 'DELETE', module: 'report_templates', entityType: 'ReportTemplate', entityId: id, oldValues: { name: existing.name } });
};

function ageFrom(dob) {
  if (!dob) return '';
  const now = new Date();
  let age = now.getFullYear() - dob.getFullYear();
  const m = now.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < dob.getDate())) age -= 1;
  return age >= 0 ? String(age) : '';
}

// Maps a template onto the fixed fields of a ProgressReport:
//   section key "summary"        -> summary
//   section key "goals_progress" -> goalsProgress
//   any other section            -> appended to summary under its title
// Placeholders such as {{patient_name}} are filled from the case.
export const renderForCase = async (instituteId, user, id, caseId) => {
  const template = await getTemplateById(instituteId, id);
  // Progress templates fill a progress report; discharge templates fill the summary written when a case is closed.
  if (!['PROGRESS', 'DISCHARGE'].includes(template.reportType)) throw ApiError.badRequest('Only progress and discharge templates can be applied to a case');
  const scoped = await findScopedCase(instituteId, user, caseId);

  const c = await prisma.case.findFirst({
    where: { id: scoped.id },
    include: { patient: true, therapist: { select: { name: true } }, supervisor: { select: { name: true } } },
  });
  const lastReport = await prisma.progressReport.findFirst({ where: { caseId }, orderBy: { reportNumber: 'desc' } });
  const fromSession = lastReport ? lastReport.toSession + 1 : 1;
  const completed = await prisma.therapySession.findMany({
    where: { caseId, deletedAt: null, status: 'COMPLETED', sessionNumber: { gte: fromSession } },
    orderBy: { sessionNumber: 'asc' },
    select: { sessionNumber: true },
  });
  const plan = await prisma.therapyPlan.findFirst({
    where: { caseId, status: PLAN_STATUS.APPROVED },
    orderBy: { version: 'desc' },
    include: { goals: { orderBy: { order: 'asc' } } },
  });

  const vars = {
    patient_name: c.patient.name,
    patient_code: c.patient.patientCode,
    patient_age: ageFrom(c.patient.dateOfBirth),
    case_number: c.caseNumber,
    case_type: titleCase(c.caseType),
    diagnosis: c.diagnosis || '',
    chief_complaint: c.chiefComplaint || '',
    therapist_name: c.therapist?.name || '',
    supervisor_name: c.supervisor?.name || '',
    report_number: String((lastReport?.reportNumber || 0) + 1),
    from_session: String(fromSession),
    to_session: String(completed.length ? completed[completed.length - 1].sessionNumber : ''),
    session_count: String(completed.length),
    goals_list: (plan?.goals || []).map((g, i) => `${i + 1}. ${g.description}`).join('\n'),
    goal_outcomes: completed.length ? formatGoalOutcomes(await computeGoalOutcomes(caseId, fromSession, completed[completed.length - 1].sessionNumber)) : '',
    today: new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
  };

  let summary = '';
  let goalsProgress = '';
  const extra = [];
  // Every section with its title, e.g. the discharge summary written when a case is closed.
  const text = (template.sections || []).map((s) => `${s.title}:\n${renderText(s.defaultContent, vars)}`.trimEnd()).join('\n\n');
  for (const s of template.sections || []) {
    const text = renderText(s.defaultContent, vars);
    if (s.key === 'summary') summary = text;
    else if (s.key === 'goals_progress') goalsProgress = text;
    else extra.push(`${s.title}:\n${text}`.trimEnd());
  }
  if (extra.length) summary = [summary, ...extra].filter(Boolean).join('\n\n');
  return { summary, goalsProgress, text };
};