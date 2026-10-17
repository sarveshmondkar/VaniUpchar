import asyncHandler from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import * as masterService from './masters.service.js';

export const list = asyncHandler(async (req, res) => {
  const types = masterService.listMasterTypes();
  sendSuccess(res, { message: 'Master types fetched', data: types });
});

export const listValues = asyncHandler(async (req, res) => {
  const result = await masterService.listMasterValues(req.instituteId, req.params.typeCode);
  sendSuccess(res, { message: 'Master values fetched', data: result });
});

export const create = asyncHandler(async (req, res) => {
  const item = await masterService.createMaster(req.instituteId, req.user.id, req.params.typeCode, req.body);
  sendSuccess(res, { statusCode: 201, message: 'Master value created', data: item });
});

export const update = asyncHandler(async (req, res) => {
  const item = await masterService.updateMaster(req.instituteId, req.params.id, req.body);
  sendSuccess(res, { message: 'Master value updated', data: item });
});

export const remove = asyncHandler(async (req, res) => {
  await masterService.deleteMaster(req.instituteId, req.params.id);
  sendSuccess(res, { message: 'Master value deactivated' });
});
