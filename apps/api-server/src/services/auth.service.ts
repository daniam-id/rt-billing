import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '../lib/prisma';
import { findUniqueEmailIdentity } from '../lib/identity';
import { env } from '../config/env';
import { HttpError } from '../types';

export interface LoginInput {
  username: string;
  password: string;
}

export interface LoginResult {
  token: string;
  user: { id: string; username: string; fullName: string | null; role: string };
}

const DUMMY_PASSWORD_HASH = '$2a$12$9CNHIOsG8Zqv4Ma5UEeyLeTawWs4KxPd7dH/KYQuraflFf8Kxd28G';

export async function login(input: LoginInput): Promise<LoginResult> {
  const user = input.username.includes('@')
    ? await findUniqueEmailIdentity(prisma, input.username)
    : await prisma.user.findUnique({ where: { username: input.username } });
  const matches = await bcrypt.compare(input.password, user?.passwordHash ?? DUMMY_PASSWORD_HASH);
  if (!user || !user.passwordHash || !matches) {
    throw new HttpError(401, 'Email, nama pengguna, atau password salah');
  }

  const token = jwt.sign(
    {
      userId: user.id,
      username: user.username,
      role: user.role,
      sessionVersion: user.sessionVersion,
    },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN } as jwt.SignOptions
  );

  return {
    token,
    user: { id: user.id, username: user.username, fullName: user.fullName, role: user.role },
  };
}
