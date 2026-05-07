import { z } from 'zod';

export const createCampaignSchema = z.object({
  body: z.object({
    name: z.string().min(2, 'Nome da campanha é obrigatório'),
    number_id: z.string().uuid('ID do número inválido'),
    message_body: z.string().min(1, 'Corpo da mensagem é obrigatório'),
    phones: z.array(z.string()).min(1, 'Lista de telefones não pode estar vazia'),
    delay_min: z.number().int().min(1).optional().default(10),
    delay_max: z.number().int().min(1).optional().default(30),
    schedule_days: z.array(z.number().int().min(0).max(6)).optional().default([0,1,2,3,4,5,6]),
    schedule_hours: z.object({
      start: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Formato HH:mm inválido'),
      end: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Formato HH:mm inválido'),
    }).optional().default({ start: '00:00', end: '23:59' }),
    daily_limit: z.number().int().min(0).optional().default(0),
  }),
});
