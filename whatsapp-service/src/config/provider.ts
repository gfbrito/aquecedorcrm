/**
 * WhatsApp Provider Configuration
 *
 * This file reads environment variables and exports a structured
 * configuration object ready to receive credentials from the
 * WhatsApp library that will be integrated later.
 *
 * Currently supported providers: baileys (default)
 * Future providers can be added here.
 */

export interface ProviderConfig {
  provider: string;
  apiKey: string;
  apiUrl: string;
  sessionDir: string;
  options: {
    printQRInTerminal: boolean;
    markOnlineOnConnect: boolean;
    syncFullHistory: boolean;
    retryRequestDelayMs: number;
    maxRetries: number;
    connectTimeoutMs: number;
  };
  isConfigured(): boolean;
  toLog(): Record<string, any>;
}

const providerConfig: ProviderConfig = {
  // Which WhatsApp library/provider to use
  provider: process.env['WHATSAPP_PROVIDER'] || 'baileys',

  // API credentials (for cloud-based providers)
  apiKey: process.env['WHATSAPP_API_KEY'] || '',
  apiUrl: process.env['WHATSAPP_API_URL'] || '',

  // Local session storage path
  sessionDir: process.env['WHATSAPP_SESSION_DIR'] || '/sessions',

  // Provider-specific options (extend as needed)
  options: {
    // Baileys-specific options
    printQRInTerminal: true,
    markOnlineOnConnect: false,
    syncFullHistory: false,

    // Retry configuration
    retryRequestDelayMs: 2000,
    maxRetries: 5,

    // Connection timeout
    connectTimeoutMs: 60000,
  },

  /**
   * Returns whether the provider is properly configured.
   */
  isConfigured() {
    if (this.provider === 'baileys') {
      // Baileys only needs session dir
      return !!this.sessionDir;
    }
    // Cloud providers need API key and URL
    return !!(this.apiKey && this.apiUrl);
  },

  /**
   * Returns a sanitized config object (no secrets) for logging.
   */
  toLog() {
    return {
      provider: this.provider,
      sessionDir: this.sessionDir,
      apiUrl: this.apiUrl ? '***configured***' : 'not set',
      apiKey: this.apiKey ? '***configured***' : 'not set',
      configured: this.isConfigured(),
    };
  },
};

export default providerConfig;
