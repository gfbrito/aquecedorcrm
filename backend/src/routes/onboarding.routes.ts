import express from 'express';
import { register } from '../controllers/onboarding.controller.js';

const router = express.Router();

// Public route — no auth middleware
router.post('/register', register);

export default router;
