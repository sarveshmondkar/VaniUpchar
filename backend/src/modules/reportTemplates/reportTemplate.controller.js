import asyncHandler from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import * as service from './reportTemplate.service.js';

export const variables = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: 'Template variables fetched', data: service.listVariables() });
});

export const list = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: 'Report templates fetched', data: await service.listTemplates(req.instituteId, req.query) });
});

export const getOne = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: 'Report template fetched', data: await service.getTemplateById(req.instituteId, req.params.id) });
});

export const create = asyncHandler(async (req, res) => {
  const item = await service.createTemplate(req.instituteId, req.body, req.user);
  sendSuccess(res, { statusCode: 201, message: 'Report template created', data: item });
});

export const update = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: 'Report template updated', data: await service.updateTemplate(req.instituteId, req.params.id, req.body, req.user) });
});

export const reset = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: 'Standard report template restored', data: await service.resetTemplate(req.instituteId, req.params.id, req.user) });
});

export const render = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: 'Template applied', data: await service.renderForCase(req.instituteId, req.user, req.params.id, req.body.caseId) });
});

export const remove = asyncHandler(async (req, res) => {
  await service.deleteTemplate(req.instituteId, req.params.id, req.user);
  sendSuccess(res, { message: 'Report template deleted' });
});