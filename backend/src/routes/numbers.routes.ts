import { Router } from 'express';
import { listNumbers, createNumber, deleteNumber, connect, disconnect, toggleWarming } from '../controllers/numbers.controller.js';
import { getPrompts, createPrompt, deletePrompt, updatePrompt } from '../controllers/prompts.controller.js';
import { validate } from '../middlewares/validate.middleware.js';
import { createNumberSchema, toggleWarmingSchema } from '../schemas/number.schema.js';
import { createPromptSchema, updatePromptSchema } from '../schemas/prompt.schema.js';

import { auditRead } from '../middlewares/audit-read.middleware.js';

const router = Router();

router.get('/', auditRead('whatsapp_numbers'), listNumbers);
router.post('/', validate(createNumberSchema), createNumber);
router.delete('/:id', deleteNumber);
router.post('/:id/connect', connect);
router.post('/:id/disconnect', disconnect);
router.patch('/:id/warming', validate(toggleWarmingSchema), toggleWarming);

// AI Agent Prompts per tag
router.get('/:numberId/prompts', getPrompts);
router.post('/:numberId/prompts', validate(createPromptSchema), createPrompt);
router.patch('/prompts/:id', validate(updatePromptSchema), updatePrompt);
router.delete('/prompts/:id', deletePrompt);

export default router;
