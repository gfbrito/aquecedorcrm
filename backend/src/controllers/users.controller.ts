import logger from '../utils/logger.js';
import { Request, Response } from 'express';
import bcrypt from 'bcrypt';
import UserModel from '../models/user.model.js';

const SALT_ROUNDS = 12;

export async function listUsers(req: Request, res: Response) {
  try {
    const users = await UserModel.findAllByTenant(req.tenantId!);
    return res.json({ data: users });
  } catch (err) {
    logger.error(err, '[Users] List error');
    return res.status(500).json({ error: 'Erro interno do servidor' });
  }
}

export async function createUser(req: Request, res: Response) {
  try {
    // Only owner or admin can create users
    if (!req.user || !['owner', 'admin'].includes(req.user.role)) {
      return res.status(403).json({ error: 'Permissão negada. Apenas owner ou admin podem criar usuários' });
    }

    const { name, email, password, role = 'agent' } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Nome, email e senha são obrigatórios' });
    }

    // Check if email already exists in tenant
    const existing = await UserModel.findByEmail(email, req.tenantId!);
    if (existing) {
      return res.status(409).json({ error: 'Email já cadastrado neste tenant' });
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    const user = await UserModel.create({
      tenantId: req.tenantId!,
      name,
      email,
      passwordHash,
      role,
    });

    return res.status(201).json({ data: user });
  } catch (err) {
    logger.error(err, '[Users] Create error');
    return res.status(500).json({ error: 'Erro interno do servidor' });
  }
}

export async function updateUser(req: Request, res: Response) {
  try {
    const { id } = req.params;
    const userId = id as string;
    const { name, email, role, password } = req.body;
    const tenantId = req.tenantId!;

    const fields: any = {};
    if (name) fields.name = name;
    if (email) fields.email = email;
    if (role) {
      if (!req.user || !['owner', 'admin'].includes(req.user.role)) {
        return res.status(403).json({ error: 'Permissão negada para alterar role' });
      }
      fields.role = role;
    }
    if (password) {
      fields.password_hash = await bcrypt.hash(password, SALT_ROUNDS);
    }

    if (Object.keys(fields).length === 0) {
      return res.status(400).json({ error: 'Nenhum campo para atualizar' });
    }

    const user = await UserModel.update(userId, tenantId, fields);
    if (!user) {
      return res.status(404).json({ error: 'Usuário não encontrado' });
    }

    return res.json({ data: user });
  } catch (err) {
    logger.error(err, '[Users] Update error');
    return res.status(500).json({ error: 'Erro interno do servidor' });
  }
}

export async function deleteUser(req: Request, res: Response) {
  try {
    const { id } = req.params;
    const userId = id as string;

    // Prevent self-deletion
    if (req.user && userId === req.user.id) {
      return res.status(400).json({ error: 'Não é possível desativar o próprio usuário' });
    }

    const user = await UserModel.softDelete(userId, req.tenantId!);
    if (!user) {
      return res.status(404).json({ error: 'Usuário não encontrado' });
    }

    return res.json({ data: user, message: 'Usuário desativado com sucesso' });
  } catch (err) {
    logger.error(err, '[Users] Delete error');
    return res.status(500).json({ error: 'Erro interno do servidor' });
  }
}

export async function getUserById(req: Request, res: Response) {
  try {
    const { id } = req.params;
    const user = await UserModel.findById(id as string, req.tenantId!);
    if (!user) {
      return res.status(404).json({ error: 'Usuário não encontrado' });
    }
    return res.json({ data: user });
  } catch (err) {
    logger.error(err, '[Users] GetById error');
    return res.status(500).json({ error: 'Erro interno do servidor' });
  }
}

export default { listUsers, createUser, updateUser, deleteUser, getUserById };
