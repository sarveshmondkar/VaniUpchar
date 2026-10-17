// reportTemplate.controller.js
import asyncHandler from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import * as service from './reportTemplate.service.js';

export const list = asyncHandler(async (req, res) => {
  const result = await service.listTemplates(req.instituteId, req.query);
  sendSuccess(res, { message: 'Report templates fetched', data: result });
});

export const getOne = asyncHandler(async (req, res) => {
  const item = await service.getTemplateById(req.instituteId, req.params.id);
  sendSuccess(res, { message: 'Report template fetched', data: item });
});

export const create = asyncHandler(async (req, res) => {
  const item = await service.createTemplate(req.instituteId, req.body, req.user.id);
  sendSuccess(res, { statusCode: 201, message: 'Report template created', data: item });
});

export const update = asyncHandler(async (req, res) => {
  const item = await service.updateTemplate(req.instituteId, req.params.id, req.body);
  sendSuccess(res, { message: 'Report template updated', data: item });
});

export const reset = asyncHandler(async (req, res) => {
  const item = await service.resetTemplate(req.instituteId, req.params.id);
  sendSuccess(res, { message: 'Standard report template restored', data: item });
});

export const remove = asyncHandler(async (req, res) => {
  await service.deleteTemplate(req.instituteId, req.params.id);
  sendSuccess(res, { message: 'Report template deleted' });
});
