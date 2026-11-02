import asyncHandler from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import * as masterService from './masters.service.js';

export const list = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: 'Master types fetched', data: masterService.listMasterTypes() });
});

export const options = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: 'Options fetched', data: await masterService.getOptions(req.instituteId, req.query) });
});

export const listValues = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: 'Master values fetched', data: await masterService.listMasterValues(req.instituteId, req.params.typeCode) });
});

export const create = asyncHandler(async (req, res) => {
  const item = await masterService.createMaster(req.instituteId, req.user, req.params.typeCode, req.body);
  sendSuccess(res, { statusCode: 201, message: 'Master value created', data: item });
});

export const update = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: 'Master value updated', data: await masterService.updateMaster(req.instituteId, req.user, req.params.id, req.body) });
});

export const remove = asyncHandler(async (req, res) => {
  await masterService.deleteMaster(req.instituteId, req.user, req.params.id);
  sendSuccess(res, { message: 'Master value deactivated' });
});