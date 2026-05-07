import logger from '../utils/logger.js';
import { Request, Response } from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import TenantModel from '../models/tenant.model.js';
import UserModel from '../models/user.model.js';
import redis from '../config/redis.js';

const JWT_SECRET = process.env['JWT_SECRET'] || (function() { throw new Error('JWT_SECRET must be defined'); })();
const JWT_EXPIRES_IN = process.env['JWT_EXPIRES_IN'] || '8h';
const REFRESH_TOKEN_TTL = 7 * 24 * 60 * 60;

/**
 * POST /onboarding/register
 * Public endpoint: creates a tenant + admin user in one shot.
 */
export async function register(req: Request, res: Response) {
  try {
    const { company_name, email, password, plan = 'free' } = req.body;

    if (!company_name || !email || !password) {
      return res.status(400).json({ error: 'Nome da empresa, email e senha são obrigatórios' });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: 'A senha deve ter no mínimo 8 caracteres' });
    }

    // Check email uniqueness globally
    const existing = await UserModel.findByEmailGlobal(email);
    if (existing) {
      return res.status(409).json({ error: 'Este e-mail já está cadastrado' });
    }

    // Create tenant
    const tenant = await TenantModel.create({ name: company_name, plan });

    // Create admin user
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await UserModel.create({
      tenantId: tenant.id,
      name: company_name,
      email,
      passwordHash,
      role: 'admin',
    });

    // Generate tokens
    const accessToken = jwt.sign(
      { userId: user.id, tenantId: tenant.id, role: user.role } as any,
      JWT_SECRET as jwt.Secret,
      { expiresIn: JWT_EXPIRES_IN as any }
    );
    const refreshToken = jwt.sign(
      { userId: user.id, tenantId: tenant.id, role: user.role, type: 'refresh' } as any,
      JWT_SECRET as jwt.Secret,
      { expiresIn: '7d' }
    );

    // Store refresh token
    await redis.setex(`refresh:${user.id}:${refreshToken}`, REFRESH_TOKEN_TTL, JSON.stringify({
      userId: user.id,
      tenantId: tenant.id,
      role: user.role,
    }));

    logger.info({ tenantId: tenant.id, userId: user.id }, '[Onboarding] New tenant registered');

    return res.status(201).json({
      access_token: accessToken,
      refresh_token: refreshToken,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        tenant_id: tenant.id,
      },
      tenant: {
        id: tenant.id,
        name: tenant.name,
        plan: tenant.plan,
      },
    });
  } catch (err) {
    logger.error(err, '[Onboarding] Register error');
    return res.status(500).json({ error: 'Erro ao criar conta. Tente novamente.' });
  }
}

export default { register };
