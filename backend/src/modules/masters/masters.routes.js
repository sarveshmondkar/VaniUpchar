import { Router } from 'express';
import * as controller from './masters.controller.js';
import { authenticate } from '../../middlewares/auth.middleware.js';
import validate from '../../middlewares/validate.middleware.js';
import { requirePermission } from '../../middlewares/rbac.middleware.js';
import { MODULES } from '../../constants/modules.js';
import { idParamSchema } from '../../utils/zodHelpers.js';
import { typeCodeParamSchema, optionsQuerySchema, createMasterBodySchema, updateMasterBodySchema } from './masters.validation.js';

const router = Router();
router.use(authenticate);

// Any signed-in user may read dropdown options (forms need them).
router.get('/options', validate({ query: optionsQuerySchema }), controller.options);

router.get('/types', requirePermission(MODULES.MASTERS, 'view'), controller.list);
router.get('/values/:typeCode', requirePermission(MODULES.MASTERS, 'view'), validate({ params: typeCodeParamSchema }), controller.listValues);
router.post('/values/:typeCode', requirePermission(MODULES.MASTERS, 'create'), validate({ params: typeCodeParamSchema, body: createMasterBodySchema }), controller.create);
router.patch('/values/:id', requirePermission(MODULES.MASTERS, 'edit'), validate({ params: idParamSchema, body: updateMasterBodySchema }), controller.update);
router.delete('/values/:id', requirePermission(MODULES.MASTERS, 'delete'), validate({ params: idParamSchema }), controller.remove);

export default router;