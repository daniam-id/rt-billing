import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { rtNameSchema } from './account.service';

export const rtUpdateSchema = z.object({ name: rtNameSchema }).strict();

export type RtUpdateInput = z.infer<typeof rtUpdateSchema>;

export interface RtProfile {
  id: string;
  name: string;
  username: string;
}

export async function getRt(rtId: string, userId: string): Promise<RtProfile> {
  const user = await prisma.user.findFirstOrThrow({
    where: { id: userId, rtId },
    include: { rt: true },
  });
  return { id: user.rt.id, name: user.rt.name, username: user.username };
}

export async function updateRtName(
  rtId: string,
  userId: string,
  input: RtUpdateInput
): Promise<RtProfile> {
  const parsed = rtUpdateSchema.parse(input);
  const [rt, user] = await prisma.$transaction([
    prisma.rt.update({ where: { id: rtId }, data: { name: parsed.name } }),
    prisma.user.findFirstOrThrow({ where: { id: userId, rtId } }),
  ]);
  return { id: rt.id, name: rt.name, username: user.username };
}
