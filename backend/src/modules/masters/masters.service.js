import prisma from '../../config/prisma.js';
import ApiError from '../../utils/ApiError.js';
import { recordAudit } from '../../utils/auditLogger.js';
import { MASTER_TYPES, MASTER_TYPE_BY_CODE, DEFAULT_MASTER_COLOR } from '../../constants/masterTypes.js';
import { ensureInstituteMasters } from '../../utils/seedMasters.js';

const publicType = ({ code, name, storeAs, systemValues }) => ({ code, name, storeAs, systemValues: systemValues.map(({ value, label }) => ({ value, label })) });

export const listMasterTypes = () => MASTER_TYPES.map(publicType);

function getType(typeCode) {
  const type = MASTER_TYPE_BY_CODE[typeCode];
  if (!type) throw ApiError.notFound(`Unknown master type: ${typeCode}`);
  return type;
}

function assertSystemValue(type, systemValue) {
  if (!type.systemValues.some((value) => value.value === systemValue)) {
    throw ApiError.badRequest(`Choose a valid system value for ${type.name}`);
  }
}

async function assertLabelFree(instituteId, typeCode, label, exceptId = null) {
  const dup = await prisma.master.findFirst({
    where: { instituteId, typeCode, isActive: true, label: { equals: label, mode: 'insensitive' }, ...(exceptId ? { id: { not: exceptId } } : {}) },
  });
  if (dup) throw ApiError.conflict(`"${label}" already exists in this master`);
}

// Management view: every value of one type, including deactivated ones.
export const listMasterValues = async (instituteId, typeCode) => {
  const type = getType(typeCode);
  await ensureInstituteMasters(prisma, instituteId); // no-op once seeded
  const values = await prisma.master.findMany({
    where: { instituteId, typeCode },
    orderBy: [{ isActive: 'desc' }, { isDefault: 'desc' }, { label: 'asc' }],
  });
  return { type: publicType(type), values };
};

// Dropdown options for forms — any signed-in user. Active values only:
// { DISORDER_TYPE: [{ id, label, systemValue, color, isDefault, value }], ... }
// `value` is what a form should store (see storeAs in constants/masterTypes.js).
export const getOptions = async (instituteId, { types } = {}) => {
  const codes = types ? types.split(',').map((c) => c.trim().toUpperCase()).filter((c) => MASTER_TYPE_BY_CODE[c]) : MASTER_TYPES.map((t) => t.code);
  await ensureInstituteMasters(prisma, instituteId);
  const rows = await prisma.master.findMany({
    where: { instituteId, isActive: true, typeCode: { in: codes } },
    orderBy: [{ isDefault: 'desc' }, { label: 'asc' }],
  });
  const out = Object.fromEntries(codes.map((c) => [c, []]));
  for (const r of rows) {
    const storeAs = MASTER_TYPE_BY_CODE[r.typeCode].storeAs;
    out[r.typeCode].push({
      id: r.id,
      label: r.label,
      systemValue: r.systemValue,
      color: r.color,
      isDefault: r.isDefault,
      value: storeAs === 'label' ? r.label : r.systemValue,
    });
  }
  return out;
};

export const createMaster = async (instituteId, actingUser, typeCode, data) => {
  const type = getType(typeCode);
  assertSystemValue(type, data.systemValue);
  await assertLabelFree(instituteId, typeCode, data.label);
  const created = await prisma.master.create({
    data: { instituteId, createdById: actingUser.id, typeCode, label: data.label, systemValue: data.systemValue, color: data.color ?? type.systemValues.find((s) => s.value === data.systemValue)?.color ?? DEFAULT_MASTER_COLOR },
  });
  await recordAudit({ instituteId, userId: actingUser.id, action: 'CREATE', module: 'masters', entityType: 'Master', entityId: created.id, newValues: { typeCode, label: data.label, systemValue: data.systemValue } });
  return created;
};

export const updateMaster = async (instituteId, actingUser, id, data) => {
  const existing = await prisma.master.findFirst({ where: { id, instituteId } });
  if (!existing) throw ApiError.notFound('Master value not found');
  const type = getType(existing.typeCode);
  if (data.systemValue) assertSystemValue(type, data.systemValue);
  if (data.label && data.label.toLowerCase() !== existing.label.toLowerCase()) await assertLabelFree(instituteId, existing.typeCode, data.label, id);
  if (data.isActive === true) await assertLabelFree(instituteId, existing.typeCode, data.label || existing.label, id);

  // Whitelist — never spread the request body into Prisma.
  const { label, systemValue, color, isDefault, isActive } = data;
  const patch = Object.fromEntries(Object.entries({ label, systemValue, color, isDefault, isActive }).filter(([, val]) => val !== undefined));

  const updated = await prisma.$transaction(async (tx) => {
    if (patch.isDefault) await tx.master.updateMany({ where: { instituteId, typeCode: existing.typeCode, id: { not: id } }, data: { isDefault: false } });
    if (patch.isActive === false) patch.isDefault = false;
    return tx.master.update({ where: { id }, data: patch });
  });
  await recordAudit({ instituteId, userId: actingUser.id, action: 'UPDATE', module: 'masters', entityType: 'Master', entityId: id, oldValues: { label: existing.label, isActive: existing.isActive }, newValues: patch });
  return updated;
};

// Soft delete = deactivate; PATCH { isActive: true } brings a value back.
export const deleteMaster = async (instituteId, actingUser, id) => {
  const existing = await prisma.master.findFirst({ where: { id, instituteId, isActive: true } });
  if (!existing) throw ApiError.notFound('Master value not found');
  await prisma.master.update({ where: { id }, data: { isActive: false, isDefault: false } });
  await recordAudit({ instituteId, userId: actingUser.id, action: 'DELETE', module: 'masters', entityType: 'Master', entityId: id, oldValues: { typeCode: existing.typeCode, label: existing.label } });
};