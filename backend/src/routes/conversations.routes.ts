import { Router } from 'express';
import {
  listConversations,
  getConversation,
  sendConversationMessage,
  updateConversation,
  listMessages,
} from '../controllers/conversations.controller.js';

import { auditRead } from '../middlewares/audit-read.middleware.js';

const router = Router();

router.get('/', auditRead('conversations.list'), listConversations);
router.get('/:id', auditRead('conversation.read'), getConversation);
router.get('/:id/messages', auditRead('messages.read'), listMessages);
router.post('/:id/messages', sendConversationMessage);
router.patch('/:id', updateConversation);

export default router;
