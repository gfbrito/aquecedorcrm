import { publishMessageStatus, publishSessionStatus } from '../queues/producer.js';
import { baileysProvider } from '../providers/baileys.provider.js';

export interface OutboundMessageData {
  type: string;
  tenantId: string;
  numberId: string;
  to: string;
  message: {
    type: string;
    body?: string;
    mediaData?: any;
  };
}

export interface ControlCommandData {
  type: 'connect' | 'disconnect';
  tenantId: string;
  numberId: string;
}

/**
 * Handle outbound message jobs.
 */
export async function handleOutboundMessage(data: OutboundMessageData) {
  const { tenantId, numberId, to, message } = data;

  console.log(`[MessageHandler] Outbound message:`);
  console.log(`  Tenant: ${tenantId}`);
  console.log(`  Number: ${numberId}`);
  console.log(`  To: ${to}`);

  try {
    // Send using Baileys
    await baileysProvider.sendMessage(numberId, to, message.body || '', message.type, message.mediaData);

    // Publish status event back to backend
    await publishMessageStatus({
      tenantId,
      numberId,
      payload: {
        to,
        messageType: message?.type,
        status: 'sent',
        timestamp: new Date().toISOString(),
      },
    });

    console.log(`[MessageHandler] Outbound message sent and status updated`);
  } catch (err: any) {
    console.error(`[MessageHandler] Failed to send message:`, err.message);
    
    // Publish failed status event
    await publishMessageStatus({
      tenantId,
      numberId,
      payload: {
        to,
        messageType: message?.type,
        status: 'failed',
        error: err.message,
        timestamp: new Date().toISOString(),
      },
    });
    throw err;
  }
}

/**
 * Handle control commands (connect / disconnect).
 */
export async function handleControlCommand(data: ControlCommandData) {
  const { type, tenantId, numberId } = data;

  console.log(`[MessageHandler] Control command:`);
  console.log(`  Type: ${type}`);
  console.log(`  Tenant: ${tenantId}`);
  console.log(`  Number: ${numberId}`);

  try {
    if (type === 'connect') {
      await baileysProvider.connect(tenantId, numberId);
    } else if (type === 'disconnect') {
      await baileysProvider.disconnect(tenantId, numberId);
      
      // Publish disconnected status immediately on manual disconnect
      await publishSessionStatus({
        tenantId,
        numberId,
        payload: {
          status: 'disconnected',
          timestamp: new Date().toISOString(),
        },
      });
    }
  } catch (err: any) {
    console.error(`[MessageHandler] Control command error:`, err.message);
    throw err;
  }
}

export default { handleOutboundMessage, handleControlCommand };
