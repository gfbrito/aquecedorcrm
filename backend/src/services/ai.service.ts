import logger from '../utils/logger.js';
import OpenAI from 'openai';
import { GoogleGenAI } from '@google/genai';

export interface AIMessage {
  role: 'user' | 'assistant';
  content: string;
}

/**
 * AI Service to handle completions from OpenAI or Google Gemini.
 */
class AIService {
  /**
   * Generates a completion based on a system prompt and a message (or history).
   * 
   * @param {Object} tenant - Tenant object containing ai_provider and ai_token
   * @param {String} systemPrompt - The instruction for the AI
   * @param {Array|String} input - The user message or conversation history
   * @returns {Promise<String|null>}
   */
  async generateResponse(tenant: { id: string; ai_provider: string | null; ai_token_encrypted: string | null }, systemPrompt: string, input: AIMessage[] | string): Promise<string | null> {
    const { ai_provider, ai_token_encrypted } = tenant;

    if (!ai_token_encrypted) {
      logger.warn({ tenantId: tenant.id }, '[AIService] Missing AI token for tenant');
      return null;
    }

    try {
      if (ai_provider === 'openai') {
        return await this.callOpenAI(ai_token_encrypted, systemPrompt, input);
      } else if (ai_provider === 'gemini') {
        return await this.callGemini(ai_token_encrypted, systemPrompt, input);
      } else {
        logger.warn({ ai_provider }, '[AIService] Unsupported AI provider');
        return null;
      }
    } catch (err) {
      logger.error(err, `[AIService] Error generating response (${ai_provider})`);
      return null;
    }
  }

  async callOpenAI(token: string, systemPrompt: string, input: AIMessage[] | string): Promise<string | null> {
    const openai = new OpenAI({ apiKey: token });
    
    // Prepare messages correctly if input is string or array
    const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
      { role: 'system', content: systemPrompt }
    ];

    if (Array.isArray(input)) {
        // Assume history format: [{ role: 'user', content: '...' }, { role: 'assistant', content: '...' }]
        messages.push(...input.map(m => ({
          role: m.role as 'user' | 'assistant',
          content: m.content
        })));
    } else {
        messages.push({ role: 'user', content: input });
    }

    const completion = await openai.chat.completions.create({
      model: 'gpt-3.5-turbo', // Default model
      messages,
      temperature: 0.7,
    });

    return completion.choices[0]!.message.content;
  }

  async callGemini(token: string, systemPrompt: string, input: AIMessage[] | string): Promise<string | null> {
    const genAI = new (GoogleGenAI as any)(token);
    const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });

    // For Gemini, we might need a specific format if it's history
    // Simple implementation for now: combine system + user
    let prompt = `${systemPrompt}\n\n`;
    
    if (Array.isArray(input)) {
        input.forEach(m => {
            prompt += `${m.role === 'user' ? 'Usuário' : 'Assistente'}: ${m.content}\n`;
        });
        prompt += `Assistente:`;
    } else {
        prompt += `Usuário: ${input}\nAssistente:`;
    }

    const result = await model.generateContent(prompt);
    return result.response.text();
  }
}

export default new AIService();
