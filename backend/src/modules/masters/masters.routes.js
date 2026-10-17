import { Router } from 'express';
import * as controller from './masters.controller.js';
import { authenticate } from '../../middlewares/auth.middleware.js';
import validate from '../../middlewares/validate.middleware.js';
import { requirePermission } from '../../middlewares/rbac.middleware.js';
import { createMasterSchema, updateMasterSchema } from './masters.validation.js';

const router = Router();
router.use(authenticate);

router.get('/types', requirePermission('masters', 'view'), controller.list);
router.get('/values/:typeCode', requirePermission('masters', 'view'), controller.listValues);
router.post('/values/:typeCode', requirePermission('masters', 'create'), validate(createMasterSchema), controller.create);
router.patch('/values/:id', requirePermission('masters', 'edit'), validate(updateMasterSchema), controller.update);
router.delete('/values/:id', requirePermission('masters', 'delete'), controller.remove);

export default router;
