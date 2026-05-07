import express from 'express';
import { listRules, createRule, updateRule, deleteRule } from '../controllers/chatbot.controller.js';

const router = express.Router();

router.get('/rules', listRules);
router.post('/rules', createRule);
router.put('/rules/:id', updateRule);
router.delete('/rules/:id', deleteRule);

export default router;
