import logger from '../utils/logger.js';
import { Request, Response } from 'express';
import auditService from '../services/audit.service.js';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcrypt';
import UserModel from '../models/user.model.js';
import TenantModel from '../models/tenant.model.js';
import redis from '../config/redis.js';

const JWT_SECRET = process.env['JWT_SECRET'] || (function() { throw new Error('JWT_SECRET must be defined'); })();
const JWT_EXPIRES_IN = process.env['JWT_EXPIRES_IN'] || '8h';
const REFRESH_TOKEN_TTL = 7 * 24 * 60 * 60; // 7 days in seconds

function generateAccessToken(user: any) {
  return jwt.sign(
    { userId: user.id, tenantId: user.tenant_id, role: user.role } as any,
    JWT_SECRET as jwt.Secret,
    { expiresIn: JWT_EXPIRES_IN as any }
  );
}

function generateRefreshToken(user: any) {
  return jwt.sign(
    { userId: user.id, tenantId: user.tenant_id, role: user.role, type: 'refresh' } as any,
    JWT_SECRET as jwt.Secret,
    { expiresIn: '7d' }
  );
}

export async function login(req: Request, res: Response) {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email e senha são obrigatórios' });
    }

    const user = await UserModel.findByEmailGlobal(email);
    if (!user) {
      return res.status(401).json({ error: 'Credenciais inválidas' });
    }

    const passwordHash = user.password_hash;
    if (!passwordHash) {
      return res.status(401).json({ error: 'Credenciais inválidas' });
    }

    const validPassword = await bcrypt.compare(password, passwordHash);
    if (!validPassword) {
      return res.status(401).json({ error: 'Credenciais inválidas' });
    }

    const tenant = await TenantModel.findById(user.tenant_id);
    if (!tenant || !tenant.active) {
      return res.status(403).json({ error: 'Tenant inativo' });
    }

    const accessToken = generateAccessToken(user);
    const refreshToken = generateRefreshToken(user);

    // Store refresh token in Redis
    const redisKey = `refresh:${user.id}:${refreshToken}`;
    await redis.setex(redisKey, REFRESH_TOKEN_TTL, JSON.stringify({
      userId: user.id,
      tenantId: user.tenant_id,
      role: user.role,
    }));

    // Audit log
    auditService.logAction({
      tenantId: user.tenant_id,
      userId: user.id,
      action: 'login',
      resource: 'auth',
      entityId: user.id,
      ipAddress: req.ip as string,
      userAgent: req.get('user-agent') as string,
    });

    return res.json({
      access_token: accessToken,
      refresh_token: refreshToken,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        tenant_id: user.tenant_id,
      },
    });
  } catch (err) {
    logger.error(err, '[Auth] Login error');
    return res.status(500).json({ error: 'Erro interno do servidor' });
  }
}

export async function refresh(req: Request, res: Response) {
  try {
    const { refresh_token } = req.body;

    if (!refresh_token) {
      return res.status(400).json({ error: 'Refresh token é obrigatório' });
    }

    let decoded: any;
    try {
      decoded = jwt.verify(refresh_token, JWT_SECRET);
    } catch (err) {
      return res.status(401).json({ error: 'Refresh token inválido ou expirado' });
    }

    if (decoded.type !== 'refresh') {
      return res.status(401).json({ error: 'Token não é um refresh token' });
    }

    // Check if refresh token exists in Redis
    const redisKey = `refresh:${decoded.userId}:${refresh_token}`;
    const stored = await redis.get(redisKey);

    if (!stored) {
      return res.status(401).json({ error: 'Refresh token revogado ou expirado' });
    }

    const userData = JSON.parse(stored);
    const newAccessToken = jwt.sign(
      { userId: userData.userId, tenantId: userData.tenantId, role: userData.role } as any,
      JWT_SECRET as jwt.Secret,
      { expiresIn: JWT_EXPIRES_IN as any }
    );

    return res.json({ access_token: newAccessToken });
  } catch (err) {
    logger.error(err, '[Auth] Refresh error');
    return res.status(500).json({ error: 'Erro interno do servidor' });
  }
}

export async function logout(req: Request, res: Response) {
  try {
    const { refresh_token } = req.body;

    if (!refresh_token) {
      return res.status(400).json({ error: 'Refresh token é obrigatório' });
    }

    let decoded: any;
    try {
      decoded = jwt.verify(refresh_token, JWT_SECRET);
    } catch {
      // Even if token is expired, we still try to remove it
      return res.json({ message: 'Logout realizado com sucesso' });
    }

    const redisKey = `refresh:${decoded.userId}:${refresh_token}`;
    await redis.del(redisKey);
    return res.json({ message: 'Logout realizado com sucesso' });
  } catch (err) {
    logger.error(err, '[Auth] Logout error');
    return res.status(500).json({ error: 'Erro interno do servidor' });
  }
}

export default { login, refresh, logout };
