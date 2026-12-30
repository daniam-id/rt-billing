import { prisma } from '../lib/prisma';
import { compareHouseNumbers } from './billing.service';

export interface HouseholdInput {
  houseNumber: string;
  headOfFamily: string;
  phone?: string | null;
  address?: string | null;
  status?: 'Active' | 'Vacant';
  notes?: string | null;
}

export async function listHouseholds(rtId: string) {
  const households = await prisma.household.findMany({ where: { rtId } });
  return households.sort((a, b) => compareHouseNumbers(a.houseNumber, b.houseNumber));
}

export async function getHousehold(rtId: string, id: string) {
  return prisma.household.findUnique({ where: { id, rtId } });
}

export async function createHousehold(rtId: string, input: HouseholdInput) {
  return prisma.household.create({ data: { ...input, rtId } });
}

export async function updateHousehold(rtId: string, id: string, input: Partial<HouseholdInput>) {
  return prisma.household.update({ where: { id, rtId }, data: input });
}

export async function deleteHousehold(rtId: string, id: string) {
  // BillRecord FK is onDelete: Restrict, so prisma will throw P2003 if records exist.
  return prisma.household.delete({ where: { id, rtId } });
}
