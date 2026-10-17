// reportTemplate.routes.js
import { Router } from 'express';
import * as controller from './reportTemplate.controller.js';
import { authenticate } from '../../middlewares/auth.middleware.js';
import validate from '../../middlewares/validate.middleware.js';
import { requirePermission } from '../../middlewares/rbac.middleware.js';
import { createReportTemplateSchema, updateReportTemplateSchema } from './reportTemplate.validation.js';

const router = Router();
router.use(authenticate);

router.get('/', requirePermission('report_templates', 'view'), controller.list);
router.get('/:id', requirePermission('report_templates', 'view'), controller.getOne);
router.post('/', requirePermission('report_templates', 'create'), validate(createReportTemplateSchema), controller.create);
router.patch('/:id', requirePermission('report_templates', 'edit'), validate(updateReportTemplateSchema), controller.update);
router.post('/:id/reset', requirePermission('report_templates', 'edit'), controller.reset);
router.delete('/:id', requirePermission('report_templates', 'delete'), controller.remove);

export default router;
