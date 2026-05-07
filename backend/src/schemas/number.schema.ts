import { z } from 'zod';

export const createNumberSchema = z.object({
  body: z.object({
    phone: z.string().min(8, 'Número de telefone inválido'),
    metadata: z.record(z.string(), z.any()).optional().default({}),
  }),
});

export const toggleWarmingSchema = z.object({
  body: z.object({
    warming_active: z.boolean(),
  }),
});
