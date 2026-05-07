import { z } from 'zod';

export const createPromptSchema = z.object({
  body: z.object({
    tagName: z.string().min(1, 'Tag é obrigatória'),
    promptText: z.string().min(1, 'Prompt é obrigatório'),
  }),
});

export const updatePromptSchema = z.object({
  body: z.object({
    is_active: z.boolean().optional(),
    prompt_text: z.string().optional(),
  }),
});
