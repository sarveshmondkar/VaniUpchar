import prisma from '../../config/prisma.js';
import ApiError from '../../utils/ApiError.js';
import { SYSTEM_REPORT_TEMPLATES, REPORT_TYPES } from '../../constants/reportTemplates.js';

async function ensureSystemTemplates(instituteId) {
  await prisma.reportTemplate.createMany({
    data: SYSTEM_REPORT_TEMPLATES.map((template) => ({
      instituteId,
      code: template.code,
      name: template.name,
      reportType: template.reportType,
      description: template.description,
      sections: template.sections,
      defaultSections: template.sections,
      isSystem: true,
    })),
    skipDuplicates: true,
  });
}

export const listTemplates = async (instituteId, { reportType, search } = {}) => {
  await ensureSystemTemplates(instituteId);
  const where = { instituteId, isActive: true };
  if (reportType) where.reportType = reportType;
  if (search) where.name = { contains: search, mode: 'insensitive' };
  const items = await prisma.reportTemplate.findMany({ where, orderBy: [{ isSystem: 'desc' }, { reportType: 'asc' }, { name: 'asc' }] });
  return { items, reportTypes: REPORT_TYPES };
};

export const getTemplateById = async (instituteId, id) => {
  const item = await prisma.reportTemplate.findFirst({ where: { id, instituteId, isActive: true } });
  if (!item) throw new ApiError(404, 'Report template not found');
  return item;
};

export const createTemplate = async (instituteId, data, userId) => {
  return prisma.reportTemplate.create({
    data: { ...data, instituteId, createdById: userId, code: null, isSystem: false, defaultSections: null },
  });
};

export const updateTemplate = async (instituteId, id, data) => {
  const existing = await getTemplateById(instituteId, id);
  if (existing.isSystem) {
    const { reportType: _reportType, ...editable } = data;
    return prisma.reportTemplate.update({ where: { id }, data: { ...editable, name: existing.name, reportType: existing.reportType } });
  }
  return prisma.reportTemplate.update({ where: { id }, data });
};

export const resetTemplate = async (instituteId, id) => {
  const existing = await getTemplateById(instituteId, id);
  if (!existing.isSystem || !existing.defaultSections) throw new ApiError(400, 'Only standard templates can be reset');
  const defaults = SYSTEM_REPORT_TEMPLATES.find((template) => template.code === existing.code);
  return prisma.reportTemplate.update({
    where: { id },
    data: { name: defaults.name, reportType: defaults.reportType, description: defaults.description, sections: existing.defaultSections },
  });
};

export const deleteTemplate = async (instituteId, id) => {
  const existing = await getTemplateById(instituteId, id);
  if (existing.isSystem) throw new ApiError(400, 'Standard templates cannot be deleted');
  return prisma.reportTemplate.update({ where: { id }, data: { isActive: false } });
};
