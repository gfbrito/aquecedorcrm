import { Router } from 'express';
import { listUsers, createUser, updateUser, deleteUser, getUserById } from '../controllers/users.controller.js';
import { validate } from '../middlewares/validate.middleware.js';
import { createUserSchema, updateUserSchema } from '../schemas/user.schema.js';
import { auditRead } from '../middlewares/audit-read.middleware.js';

const router = Router();

router.get('/', auditRead('user_list'), listUsers);
router.get('/:id', auditRead('user'), getUserById);
router.post('/', validate(createUserSchema), createUser);
router.put('/:id', validate(updateUserSchema), updateUser);
router.delete('/:id', deleteUser);

export default router;
