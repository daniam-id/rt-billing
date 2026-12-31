"""Uji kelayakan perbaikan T1, T2, T3 pada SALINAN. Jalankan dari folder apps/api-server salinan. Bukan untuk repo asli."""
import pathlib
import sys

assert "audit-backend/kerja/" in str(pathlib.Path.cwd()), "hanya boleh dijalankan pada salinan"


def edit(f, a, b):
    p = pathlib.Path(f)
    s = p.read_text()
    assert s.count(a) == 1, (f, a[:60], s.count(a))
    p.write_text(s.replace(a, b))


edit("src/lib/prisma.ts", "export const prisma = new PrismaClient({\n  log: [],\n});", """// SQLite: satu koneksi. Transaksi yang menunggu kunci tidak lagi memacetkan engine.
const url = process.env.DATABASE_URL;
export const prisma = new PrismaClient({
  log: [],
  ...(url?.startsWith('file:') && !url.includes('connection_limit') ? { datasources: { db: { url: `${url}?connection_limit=1` } } } : {}),
});""")

edit("src/app.ts", "  app.use('/api/v1', requireAuth);\n", """  app.use('/api/v1', requireAuth);
  // Tolak secara bawaan: selain membaca dan mengurus akun sendiri, hanya admin.
  app.use('/api/v1', (req: Request, _res: Response, next: NextFunction) => {
    if (req.method === 'GET' || req.path.startsWith('/account/') || req.user!.role === 'admin') return next();
    next(new HttpError(403, 'Anda tidak berwenang mengubah data'));
  });
""")

f = "src/services/billing.service.ts"
edit(f, "export const payBillSchema = z.object({ expectedAmount: seenAmount }).strict();",
     """// expectedEvents: berapa kali tagihan ini dibayar atau dibatalkan saat petugas melihatnya.
export const payBillSchema = z.object({ expectedAmount: seenAmount, expectedEvents: z.number().int().min(0) }).strict();""")
edit(f, "input: { expectedAmount: string }) {\n  assertCanManagePayments(actor);\n  const { expectedAmount } = payBillSchema.parse(input);",
     "input: { expectedAmount: string; expectedEvents: number }) {\n  assertCanManagePayments(actor);\n  const { expectedAmount, expectedEvents } = payBillSchema.parse(input);")
edit(f, "      return { ...record, alreadyPaid: true }; // idempotent\n    }\n", """      return { ...record, alreadyPaid: true }; // idempotent
    }
    if ((await tx.paymentEvent.count({ where: { rtId, billRecordId: id } })) !== expectedEvents) {
      throw new HttpError(409, 'Tagihan ini sudah dibayar atau dibatalkan sejak halaman dimuat. Periksa lagi sebelum mencatat');
    }
""")
edit(f, "include: { household: true, billType: true },", "include: { household: true, billType: true, _count: { select: { events: true } } },")
edit(f, "  return records.map((record) => ({\n    ...record,\n", "  return records.map(({ _count, ...record }) => ({\n    ...record,\n    paymentEventCount: _count.events,\n")

edit("tests/officer.ts", "pay: async (id: string) => billing.markPaid(rtId, id, actor, { expectedAmount: (await look(id)).expectedAmount }),",
     "pay: async (id: string) => billing.markPaid(rtId, id, actor, { expectedAmount: (await look(id)).expectedAmount, expectedEvents: await prisma.paymentEvent.count({ where: { billRecordId: id } }) }),")
pathlib.Path("tambalan-terpasang").write_text("ya\n")
print("terpasang", file=sys.stderr)
