/* ==========================================================
   MODE DEMO — tiruan backend, data disimpan di localStorage.
   Hanya dipakai bila API_URL di index.html kosong.
   File ini boleh dihapus setelah aplikasi tersambung ke Google.
   ========================================================== */
const DemoApi = (() => {
  const KEY = 'kscs_demo_db';
  const uid = () => 'x' + Math.random().toString(36).slice(2, 12);
  const now = () => new Date().toISOString();

  function seed() {
    const p = (id, username, nama, role, jabatan) => ({ id, username, nama, role, jabatan, nip: '', ttd: '', aktif: true, pw: 'demo123' });
    return {
      proyek: {
        judulLaporan: 'LAPORAN HARIAN PENGAWAS PEKERJAAN',
        namaLengkap: 'Konstruksi Karian Dam - Serpong Water Conveyance System (KSCS) Project Package 1',
        namaProyek: 'KSCS Paket 1', namaBbws: 'BBWS Cidanau Ciujung Cidurian', namaSnvt: 'SNVT ATAB', namaPpk: 'PPK ATAB II',
        namaPejabatPpk: '', nipPpk: '',
        konsultan: 'PT. Agrinas Palma Nusantara-DMC Ltd-Kunhwa Co Ltd-PT. Intimulya-PT. Hilmy-PT. Inakko JV',
        kontraktor: 'PT. Waskita Karya (Persero)-PT. Basuki Rahmanta Putra-CK Solution, JV',
        labelTtd1: 'Pengawas Lapangan / Direksi Teknis', labelTtd2: 'Ketua Direksi Teknis', labelTtd3: 'Pejabat Pembuat Komitmen', kodeFile: 'KSCS_P1'
      },
      jenis: ['Trase', 'Jembatan', 'DPT', 'Chamber'].map((n, i) => ({ id: uid(), nama: n, urutan: i + 1, aktif: true })),
      petugas: [p('u1', 'admin', 'Administrator', 'admin', 'Admin'), p('u2', 'devi', 'Devi', 'pengawas', 'Pengawas Lapangan'),
                p('u3', 'ketua', 'Ketua Direksi (contoh)', 'ketua', 'Ketua Direksi Teknis'), p('u4', 'ppk', 'Pejabat PPK (contoh)', 'ppk', 'PPK ATAB II')],
      laporan: [], files: {}, sesi: {}
    };
  }
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || seed(); } catch (e) { return seed(); } };
  const save = db => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { throw new Error('Penyimpanan browser penuh (mode demo). Hapus beberapa foto.'); } };
  const pub = p => ({ id: p.id, username: p.username, nama: p.nama, jabatan: p.jabatan, nip: p.nip, role: p.role, punyaTtd: !!p.ttd });
  const ok = o => Object.assign({ ok: true }, o || {});
  const fail = m => ({ ok: false, error: m });

  async function call(req) {
    await new Promise(r => setTimeout(r, 150));
    const db = load();
    if (req.action === 'login') {
      const p = db.petugas.find(x => x.username === String(req.username).toLowerCase() && x.aktif);
      if (!p || p.pw !== req.password) return fail('Username atau password salah.');
      const t = uid() + uid(); db.sesi[t] = p.id; save(db);
      return ok({ token: t, user: pub(p) });
    }
    const user = db.petugas.find(x => x.id === db.sesi[req.token]);
    if (!user) return { ok: false, error: 'Sesi berakhir. Silakan login lagi.', relogin: true };
    const lap = id => db.laporan.find(l => l.id === id);
    const r = (() => {
      switch (req.action) {
        case 'logout': delete db.sesi[req.token]; return ok();
        case 'getMaster':
          return ok({ proyek: db.proyek, jenis: db.jenis.filter(j => j.aktif), petugas: db.petugas.filter(p => p.aktif).map(pub),
            kuota: { terpakai: JSON.stringify(db).length, batas: 15 * 1073741824, persen: 0.1 }, user: pub(user) });
        case 'saveProyek': Object.assign(db.proyek, req.data); return ok({ proyek: db.proyek });
        case 'saveJenis': if (req.item.id) Object.assign(db.jenis.find(j => j.id === req.item.id), { nama: req.item.nama });
          else db.jenis.push({ id: uid(), nama: req.item.nama, urutan: req.item.urutan, aktif: true }); return ok();
        case 'deleteJenis': db.jenis.find(j => j.id === req.id).aktif = false; return ok();
        case 'savePetugas': {
          const it = req.item;
          if (it.id) { const p = db.petugas.find(x => x.id === it.id); Object.assign(p, { nama: it.nama, username: it.username, jabatan: it.jabatan, nip: it.nip, role: it.role }); if (req.password) p.pw = req.password; }
          else { if (!req.password) return fail('Password wajib diisi untuk petugas baru.'); db.petugas.push({ id: uid(), username: it.username, nama: it.nama, jabatan: it.jabatan || '', nip: it.nip || '', role: it.role, ttd: '', aktif: true, pw: req.password }); }
          return ok();
        }
        case 'deletePetugas': db.petugas.find(x => x.id === req.id).aktif = false; return ok();
        case 'saveTtdSendiri': user.ttd = req.ttdBase64; return ok();
        case 'getTtd': return ok({ dataUrl: (db.petugas.find(x => x.id === req.id) || {}).ttd || '' });
        case 'changePassword': if (req.lama !== user.pw) return fail('Password lama salah.'); user.pw = req.baru; return ok();
        case 'uploadFoto': { const id = uid(); db.files[id] = req.dataUrl; return ok({ fileId: id }); }
        case 'listLaporan':
          return ok({ list: db.laporan.filter(l => !req.bulan || l.tanggal.startsWith(req.bulan)).map(l => ({
            id: l.id, tanggal: l.tanggal, status: l.status, lokasi: l.lokasi, pelaporId: l.pelaporId, ketuaId: l.ketuaId, ppkId: l.ppkId,
            pelapor: (db.petugas.find(p => p.id === l.pelaporId) || {}).nama || '-',
            jenis: [...new Set(l.kegiatan.map(k => k.jenisNama).filter(Boolean))].join(', '),
            jumlahFoto: l.kegiatan.reduce((s, k) => s + k.foto.length, 0), jumlahK3: l.temuan.length
          })).sort((a, b) => a.tanggal < b.tanggal ? 1 : -1) });
        case 'listBulan': {
          const m = {}; db.laporan.forEach(l => { const b = l.tanggal.slice(0, 7); m[b] = m[b] || { bulan: b, total: 0, final: 0 }; m[b].total++; if (l.status === 'final') m[b].final++; });
          return ok({ list: Object.values(m).sort((a, b) => a.bulan < b.bulan ? 1 : -1) });
        }
        case 'getLaporan': {
          const l = JSON.parse(JSON.stringify(lap(req.id) || null)); if (!l) return fail('Laporan tidak ditemukan.');
          l.kegiatan.forEach(k => k.foto.forEach(f => f.thumb = db.files[f.fileId] || ''));
          return ok({ laporan: l });
        }
        case 'saveLaporan': {
          const d = req.laporan;
          (d.kegiatan || []).forEach(k => {
            const n = (k.jenisNama || '').trim(); if (!n) return;
            const j = db.jenis.find(x => x.nama.toLowerCase() === n.toLowerCase());
            if (!j) db.jenis.push({ id: uid(), nama: n, urutan: 99, aktif: true }); else j.aktif = true;
          });
          if (d.id) { Object.assign(lap(d.id), d, { diubah: now() }); return ok({ id: d.id }); }
          const id = uid();
          db.laporan.push(Object.assign({}, d, { id, pelaporId: user.id, status: 'draft', catatanRevisi: '', tglKirim: '', tglKetua: '', tglPpk: '', dibuat: now() }));
          return ok({ id });
        }
        case 'submitLaporan': Object.assign(lap(req.id), { status: 'menunggu_ketua', tglKirim: now(), catatanRevisi: '' }); return ok();
        case 'approveLaporan': {
          const l = lap(req.id);
          if (l.status === 'menunggu_ketua') Object.assign(l, { status: 'menunggu_ppk', tglKetua: now() });
          else if (l.status === 'menunggu_ppk') Object.assign(l, { status: 'final', tglPpk: now() });
          else return fail('Tidak bisa disetujui pada tahap ini.');
          return ok();
        }
        case 'rejectLaporan': Object.assign(lap(req.id), { status: 'dikembalikan', catatanRevisi: user.nama + ': ' + req.catatan, tglKetua: '', tglPpk: '' }); return ok();
        case 'deleteLaporan': db.laporan = db.laporan.filter(l => l.id !== req.id); return ok();
        case 'downloadPdf': {
          // Mode demo: PDF contoh sederhana. PDF laporan asli dibuat oleh Google Apps Script.
          const l = lap(req.id);
          const teks = ['MODE DEMO - contoh PDF', 'Laporan ' + l.tanggal + ' (status: ' + l.status + ')',
            'PDF laporan lengkap dibuat oleh server Google setelah tersambung.'];
          const isi = 'BT /F1 14 Tf 60 780 Td ' + teks.map((t, i) => (i ? '0 -24 Td ' : '') + '(' + t.replace(/[()\\]/g, '') + ') Tj').join(' ') + ' ET';
          const obj = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
            '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
            '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>', '<< /Length ' + isi.length + ' >>\nstream\n' + isi + '\nendstream'];
          let pdf = '%PDF-1.4\n'; const off = [];
          obj.forEach((o, i) => { off.push(pdf.length); pdf += (i + 1) + ' 0 obj\n' + o + '\nendobj\n'; });
          const xref = pdf.length;
          pdf += 'xref\n0 ' + (obj.length + 1) + '\n0000000000 65535 f \n' + off.map(n => String(n).padStart(10, '0') + ' 00000 n \n').join('') +
            'trailer\n<< /Size ' + (obj.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF';
          return ok({ base64: btoa(pdf), namaFile: 'Laporan_Harian_DEMO_' + l.tanggal + '.pdf', final: l.status === 'final' });
        }
        default: return fail('Aksi tidak dikenal (demo): ' + req.action);
      }
    })();
    if (r.ok) save(db);
    return r;
  }
  return { call };
})();
