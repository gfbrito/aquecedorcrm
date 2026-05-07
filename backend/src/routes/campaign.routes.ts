import express from 'express';
import { createCampaign, listCampaigns, getCampaignDetails, pauseCampaign, resumeCampaign, getCampaignReport } from '../controllers/campaign.controller.js';
import { validate } from '../middlewares/validate.middleware.js';
import { createCampaignSchema } from '../schemas/campaign.schema.js';

const router = express.Router();

router.get('/', listCampaigns);
router.get('/:id', getCampaignDetails);
router.get('/:id/report', getCampaignReport);
router.post('/', validate(createCampaignSchema), createCampaign);
router.post('/:id/pause', pauseCampaign);
router.post('/:id/resume', resumeCampaign);

export default router;
