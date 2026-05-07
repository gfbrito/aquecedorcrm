import logger from '../utils/logger.js';
import { Server, Socket } from 'socket.io';
import http from 'http';
import jwt from 'jsonwebtoken';
import { socketActiveConnections } from '../utils/metrics.js';

let io: Server;
const JWT_SECRET = process.env['JWT_SECRET'] as string;

export interface AuthenticatedSocket extends Socket {
  user?: any;
}

export function initSockets(httpServer: http.Server): Server {
  let origins = process.env['ALLOWED_ORIGINS'];
  
  if (process.env['NODE_ENV'] !== 'production') {
    origins = origins || 'http://localhost:5173';
  }

  const originsArray = origins ? origins.split(',').map(o => o.trim()) : [];

  io = new Server(httpServer, {
    cors: {
      origin: originsArray.length === 1 ? originsArray[0] : (originsArray.length === 0 ? false : originsArray),
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });

  // Authentication middleware
  io.use((socket: AuthenticatedSocket, next) => {
    const token = socket.handshake.auth?.['token'] || socket.handshake.headers?.['authorization']?.split(' ')[1];
    if (!token) {
      return next(new Error('Authentication error: Token not provided'));
    }

    try {
      const decoded = jwt.verify(token, JWT_SECRET);
      socket.user = decoded;
      next();
    } catch (err) {
      return next(new Error('Authentication error: Invalid token'));
    }
  });

  io.on('connection', (socket: AuthenticatedSocket) => {
    socketActiveConnections.inc();
    logger.info({ socketId: socket.id, user: socket.user?.id }, '[Socket] Client connected');

    socket.on('join_tenant', (tenantId: string) => {
      // Security check: only allow joining authorized tenant
      if (socket.user?.tenantId === tenantId || socket.user?.role === 'super_admin') {
        socket.join(`tenant:${tenantId}`);
        logger.info(`[Socket] Client ${socket.id} joined room tenant:${tenantId}`);
      }
    });

    socket.on('disconnect', () => {
      socketActiveConnections.dec();
      logger.info(`[Socket] Client ${socket.id} disconnected`);
    });
  });

  return io;
}

export function getIO(): Server {
  if (!io) {
    throw new Error('Socket.io has not been initialized');
  }
  return io;
}
