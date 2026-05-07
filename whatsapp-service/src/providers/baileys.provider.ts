import makeWASocket, { 
  useMultiFileAuthState, 
  DisconnectReason, 
  fetchLatestBaileysVersion,
  WASocket,
  AuthenticationState
} from '@whiskeysockets/baileys';
import pino from 'pino';
import QRCode from 'qrcode';
import path from 'path';
import fs from 'fs';
import { publishMessageReceived, publishSessionStatus } from '../queues/producer.js';
import providerConfig from '../config/provider.js';
import { findMatchingResponse } from '../utils/chatbotService.js';


// Logger with pino (required by Baileys)
const logger = pino({ level: 'silent' });

// Store active sessions: Map<numberId, WASocket>
const sessions = new Map<string, WASocket>();

export class BaileysProvider {
  /**
   * Initialize a new connection for a given number
   */
  async connect(tenantId: string, numberId: string) {
    console.log(`[BaileysProvider] Initializing connection for number ${numberId}`);
    
    // Create session directory if it doesn't exist
    const numberSessionDir = path.join(providerConfig.sessionDir, String(numberId));
    if (!fs.existsSync(numberSessionDir)) {
      fs.mkdirSync(numberSessionDir, { recursive: true });
    }

    const { state, saveCreds } = await useMultiFileAuthState(numberSessionDir);
    const { version, isLatest } = await fetchLatestBaileysVersion();
    console.log(`[BaileysProvider] Using WA v${version.join('.')}, isLatest: ${isLatest}`);

    const socket = (makeWASocket as any).default({
      version,
      logger,
      printQRInTerminal: providerConfig.options.printQRInTerminal,
      auth: state,
      browser: ['SaaS WhatsApp CRM', 'Chrome', '1.0'],
      syncFullHistory: providerConfig.options.syncFullHistory,
      markOnlineOnConnect: providerConfig.options.markOnlineOnConnect,
      connectTimeoutMs: providerConfig.options.connectTimeoutMs,
      retryRequestDelayMs: providerConfig.options.retryRequestDelayMs,
    }) as WASocket;

    sessions.set(String(numberId), socket);

    // Save auth state when updated
    socket.ev.on('creds.update', saveCreds);

    // Handle connection updates
    socket.ev.on('connection.update', async (update) => {
      const { connection, lastDisconnect, qr } = update;

      if (qr) {
        console.log(`[BaileysProvider] QR Code received for ${numberId}`);
        try {
          // Generate an base64 image representation of the QR Code
          const qrCodeDataUri = await QRCode.toDataURL(qr);
          await publishSessionStatus({
            tenantId,
            numberId,
            payload: {
              status: 'qr',
              qr_code: qrCodeDataUri,
              timestamp: new Date().toISOString(),
            },
          });
        } catch (err) {
          console.error('[BaileysProvider] Error generating QR code image:', err);
        }
      }

      if (connection === 'close') {
        const statusCode = (lastDisconnect?.error as any)?.output?.statusCode;
        const shouldReconnect = statusCode !== DisconnectReason.loggedOut;
        console.log(`[BaileysProvider] Connection closed for ${numberId} due to:`, lastDisconnect?.error, `, reconnecting: ${shouldReconnect}`);
        
        await publishSessionStatus({
          tenantId,
          numberId,
          payload: {
            status: shouldReconnect ? 'disconnected' : 'deleted',
            timestamp: new Date().toISOString(),
          },
        });

        if (shouldReconnect) {
          this.connect(tenantId, numberId);
        } else {
          sessions.delete(String(numberId));
          fs.rmSync(numberSessionDir, { recursive: true, force: true });
        }
      }

      if (connection === 'open') {
        console.log(`[BaileysProvider] Connection opened for ${numberId}`);
        await publishSessionStatus({
          tenantId,
          numberId,
          payload: {
            status: 'connected',
            timestamp: new Date().toISOString(),
          },
        });
      }
    });

    // Handle incoming messages
    socket.ev.on('messages.upsert', async ({ messages, type }) => {
      if (type !== 'notify') return;

      for (const msg of messages) {
        if (!msg.message) continue;
        if (msg.key.fromMe) continue; // Ignore own messages for now
        
        const remoteJid = msg.key.remoteJid;
        if (!remoteJid) continue;

        const phone = remoteJid.replace('@s.whatsapp.net', '').replace('@g.us', '');
        const messageType = Object.keys(msg.message)[0];
        const pushName = msg.pushName || 'Unknown';

        // A basic text message stringifier for now (extended, conversation, etc.)
        let textContent = '';
        if (msg.message.conversation) {
          textContent = msg.message.conversation;
        } else if (msg.message.extendedTextMessage?.text) {
          textContent = msg.message.extendedTextMessage.text;
        }

        console.log(`[BaileysProvider] Message received on ${numberId} from ${phone}: ${textContent}`);

        await publishMessageReceived({
          tenantId,
          numberId,
          payload: {
            from: phone,
            senderName: pushName,
            messageType: messageType,
            body: textContent,
            timestamp: new Date((msg.messageTimestamp as number) * 1000).toISOString(),
            rawMsgId: msg.key.id,
          },
        });

        // Chatbot: check keyword rules and auto-reply if matched
        if (textContent) {
          try {
            const autoReply = await findMatchingResponse(tenantId, textContent);
            if (autoReply) {
              // Small delay to feel more natural (1-3 seconds)
              await new Promise(r => setTimeout(r, 1500));
              await (this as any).sendMessage(numberId, phone, autoReply, 'text');
              console.log(`[BaileysProvider] Chatbot auto-reply sent to ${phone}`);
            }
          } catch (chatbotErr) {
            console.error('[BaileysProvider] Chatbot error (non-fatal):', chatbotErr);
          }
        }

      }
    });

    return socket;
  }

  /**
   * Disconnect an active session
   */
  async disconnect(tenantId: string, numberId: string) {
    console.log(`[BaileysProvider] Disconnecting number ${numberId}`);
    const socket = sessions.get(String(numberId));
    if (socket) {
      // Logout will clear the session file state completely
      await socket.logout('Desconectado via painel');
      sessions.delete(String(numberId));
    }
  }

  async sendMessage(numberId: string, to: string, text: string, type: string = 'text', mediaData: any = null) {
    const socket = sessions.get(String(numberId));
    if (!socket) {
      throw new Error(`[BaileysProvider] Session not connected for ${numberId}`);
    }

    const jid = to.includes('@') ? to : `${to}@s.whatsapp.net`;
    let result;
    if (mediaData) {
      const matches = mediaData.match(/^data:([a-zA-Z0-9-+\/]+);base64,(.+)$/);
      let buffer: Buffer = Buffer.from(mediaData, 'base64');
      let mimetype = 'application/octet-stream';
      if (matches && matches.length === 3) {
        mimetype = matches[1];
        buffer = Buffer.from(matches[2], 'base64');
      }

      if (type === 'image') {
        result = await socket.sendMessage(jid, { image: buffer, caption: text });
      } else if (type === 'audio') {
        result = await socket.sendMessage(jid, { audio: buffer, ptt: true, mimetype: mimetype });
      } else if (type === 'document') {
        result = await socket.sendMessage(jid, { document: buffer, fileName: text, mimetype: mimetype });
      } else {
        result = await socket.sendMessage(jid, { text });
      }
    } else {
      result = await socket.sendMessage(jid, { text });
    }
    return result;
  }
}

export const baileysProvider = new BaileysProvider();
