import { Router } from 'express';
import authRoutes from './auth.routes.js';
import usersRoutes from './users.routes.js';
import numbersRoutes from './numbers.routes.js';
import conversationsRoutes from './conversations.routes.js';
import settingsRoutes from './settings.routes.js';
import campaignRoutes from './campaign.routes.js';
import adminRoutes from './admin.routes.js';
import analyticsRoutes from './analytics.routes.js';
import lgpdRoutes from './lgpd.routes.js';
import chatbotRoutes from './chatbot.routes.js';
import onboardingRoutes from './onboarding.routes.js';
import { authMiddleware, isAdmin } from '../middlewares/auth.middleware.js';
import { tenantMiddleware } from '../middlewares/tenant.middleware.js';

const router = Router();

import { authLimiter, apiLimiter } from '../middlewares/rateLimiter.js';

// Public routes
router.use('/auth', authLimiter, authRoutes);
router.use('/onboarding', authLimiter, onboardingRoutes);

// Protected routes — auth + tenant isolation + rate limiting
router.use('/users', authMiddleware, tenantMiddleware, apiLimiter, usersRoutes);
router.use('/numbers', authMiddleware, tenantMiddleware, apiLimiter, numbersRoutes);
router.use('/conversations', authMiddleware, tenantMiddleware, apiLimiter, conversationsRoutes);
router.use('/settings', authMiddleware, tenantMiddleware, apiLimiter, settingsRoutes);
router.use('/campaigns', authMiddleware, tenantMiddleware, apiLimiter, campaignRoutes);
router.use('/analytics', authMiddleware, tenantMiddleware, apiLimiter, analyticsRoutes);
router.use('/lgpd', authMiddleware, tenantMiddleware, apiLimiter, isAdmin, lgpdRoutes);
router.use('/chatbot', authMiddleware, tenantMiddleware, apiLimiter, chatbotRoutes);
router.use('/admin', authMiddleware, tenantMiddleware, apiLimiter, isAdmin, adminRoutes);

export default router;

