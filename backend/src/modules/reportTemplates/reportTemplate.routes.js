import { Router } from 'express';
import * as controller from './reportTemplate.controller.js';
import { authenticate } from '../../middlewares/auth.middleware.js';
import validate from '../../middlewares/validate.middleware.js';
import { requirePermission } from '../../middlewares/rbac.middleware.js';
import { MODULES } from '../../constants/modules.js';
import { idParamSchema } from '../../utils/zodHelpers.js';
import {
  listTemplatesQuerySchema,
  createReportTemplateBodySchema,
  updateReportTemplateBodySchema,
  renderTemplateBodySchema,
} from './reportTemplate.validation.js';

const M = MODULES.REPORT_TEMPLATES;
const router = Router();
router.use(authenticate);

router.get('/variables', requirePermission(M, 'view'), controller.variables);
router.get('/', requirePermission(M, 'view'), validate({ query: listTemplatesQuerySchema }), controller.list);
router.get('/:id', requirePermission(M, 'view'), validate({ params: idParamSchema }), controller.getOne);
router.post('/', requirePermission(M, 'create'), validate({ body: createReportTemplateBodySchema }), controller.create);
router.patch('/:id', requirePermission(M, 'edit'), validate({ params: idParamSchema, body: updateReportTemplateBodySchema }), controller.update);
router.post('/:id/reset', requirePermission(M, 'edit'), validate({ params: idParamSchema }), controller.reset);
// Reads the case only; the therapist edits the text and saves through POST /api/reports.
router.post('/:id/render', requirePermission(M, 'view'), validate({ params: idParamSchema, body: renderTemplateBodySchema }), controller.render);
router.delete('/:id', requirePermission(M, 'delete'), validate({ params: idParamSchema }), controller.remove);

export default router;