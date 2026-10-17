import prisma from '../../config/prisma.js';
import ApiError from '../../utils/ApiError.js';
import { MASTER_TYPES, MASTER_TYPE_BY_CODE } from '../../constants/masterTypes.js';

export const listMasterTypes = () => MASTER_TYPES;

export const listMasterValues = async (instituteId, typeCode) => {
  const type = MASTER_TYPE_BY_CODE[typeCode];
  if (!type) throw new ApiError(404, `Unknown master type: ${typeCode}`);
  const existingCount = await prisma.master.count({ where: { instituteId, typeCode } });
  if (!existingCount) {
    await prisma.master.createMany({
      data: type.systemValues.map((systemValue, index) => ({
        instituteId,
        typeCode,
        label: systemValue.label,
        systemValue: systemValue.value,
        color: '#d18f24',
        isDefault: index === 0,
      })),
      skipDuplicates: true,
    });
  }
  const values = await prisma.master.findMany({
    where: { instituteId, typeCode, isActive: true },
    orderBy: [{ isDefault: 'desc' }, { label: 'asc' }],
  });
  return { type, values };
};

function validateSystemValue(typeCode, systemValue) {
  const type = MASTER_TYPE_BY_CODE[typeCode];
  if (!type) throw new ApiError(404, `Unknown master type: ${typeCode}`);
  if (!type.systemValues.some((value) => value.value === systemValue)) {
    throw new ApiError(400, `Choose a valid system value for ${type.name}`);
  }
}

export const createMaster = async (instituteId, createdById, typeCode, data) => {
  validateSystemValue(typeCode, data.systemValue);
  return prisma.master.create({
    data: { instituteId, createdById, typeCode, label: data.label, systemValue: data.systemValue, color: data.color },
  });
};

export const updateMaster = async (instituteId, id, data) => {
  const existing = await prisma.master.findFirst({ where: { id, instituteId, isActive: true } });
  if (!existing) throw new ApiError(404, 'Master value not found');
  if (data.systemValue) validateSystemValue(existing.typeCode, data.systemValue);
  return prisma.master.update({ where: { id }, data });
};

export const deleteMaster = async (instituteId, id) => {
  const existing = await prisma.master.findFirst({ where: { id, instituteId, isActive: true } });
  if (!existing) throw new ApiError(404, 'Master value not found');
  await prisma.master.update({ where: { id }, data: { isActive: false } });
};
