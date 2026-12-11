import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '15mb' }));

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

app.post('/api/ocr-receipt', async (req, res) => {
  try {
    const { imageBase64, mimeType, categories } = req.body as {
      imageBase64?: string;
      mimeType?: string;
      categories?: string[];
    };

    if (!imageBase64 || typeof imageBase64 !== 'string') {
      res.status(400).json({ error: 'Data gambar nota tidak valid.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Layanan OCR belum aktif karena GEMINI_API_KEY belum dikonfigurasi di Settings > Secrets.',
      });
      return;
    }

    const safeMime = mimeType && mimeType.startsWith('image/') ? mimeType : 'image/jpeg';
    const categoryList = Array.isArray(categories) && categories.length > 0
      ? categories.join(', ')
      : 'Makanan & Minuman, Belanja Harian, Transportasi, Utilitas & Tagihan, Kesehatan, Lainnya';

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: safeMime,
              data: imageBase64,
            },
          },
          {
            text:
              'Ekstrak data struk/nota belanja Indonesia berikut menjadi JSON terstruktur. ' +
              'Gunakan format tanggal DD/MM/YYYY jika terlihat, atau kosong jika tidak terbaca. ' +
              'Nominal total harus bilangan bulat Rupiah (IDR) tanpa titik/koma. ' +
              `Pilih suggestedCategory paling sesuai dari daftar: ${categoryList}.`,
          },
        ],
      },
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            merchantName: { type: Type.STRING, description: 'Nama toko atau merchant pada nota.' },
            date: { type: Type.STRING, description: 'Tanggal transaksi format DD/MM/YYYY.' },
            totalAmount: { type: Type.INTEGER, description: 'Total nominal transaksi dalam Rupiah (integer).' },
            suggestedCategory: { type: Type.STRING, description: 'Kategori pengeluaran paling sesuai.' },
            notes: { type: Type.STRING, description: 'Ringkasan singkat nota.' },
            items: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  qty: { type: Type.INTEGER },
                  price: { type: Type.INTEGER },
                },
              },
            },
          },
        },
      },
    });

    const rawText = (response.text ?? '{}').trim();
    const parsed = JSON.parse(rawText);
    res.json({ result: parsed });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Gagal memproses gambar nota.';
    res.status(500).json({ error: message });
  }
});

app.post('/api/gas-proxy', async (req, res) => {
  try {
    const { url, method, payload } = req.body as {
      url?: string;
      method?: 'GET' | 'POST';
      payload?: unknown;
    };

    if (!url || typeof url !== 'string' || !url.startsWith('https://script.google.com/macros/')) {
      res.status(400).json({ error: 'URL Web App Google Apps Script harus berawalan https://script.google.com/macros/.' });
      return;
    }

    const fetchOptions: RequestInit = {
      method: method === 'POST' ? 'POST' : 'GET',
      redirect: 'follow',
      headers: method === 'POST' ? { 'Content-Type': 'application/json' } : undefined,
      body: method === 'POST' ? JSON.stringify(payload ?? {}) : undefined,
    };

    const upstream = await fetch(url, fetchOptions);
    const text = await upstream.text();
    let parsed: unknown = null;
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = { rawText: text.slice(0, 1500) };
    }

    res.json({
      ok: upstream.ok,
      status: upstream.status,
      contentType: upstream.headers.get('content-type') || 'unknown',
      data: parsed,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Gagal menghubungi endpoint Google Apps Script.';
    res.status(502).json({ error: message });
  }
});

const crcTable = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function collectFilesRecursive(rootDir: string, baseDir = rootDir): Array<{ relPath: string; absPath: string }> {
  const entries = fs.readdirSync(rootDir, { withFileTypes: true });
  const results: Array<{ relPath: string; absPath: string }> = [];
  for (const entry of entries) {
    if (entry.name === 'build' || entry.name === '.gradle' || entry.name === '.idea') continue;
    const absPath = path.join(rootDir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFilesRecursive(absPath, baseDir));
    } else if (entry.isFile()) {
      results.push({
        relPath: path.relative(baseDir, absPath).split(path.sep).join('/'),
        absPath,
      });
    }
  }
  return results;
}

function buildZipBuffer(files: Array<{ relPath: string; absPath: string }>): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const file of files) {
    const data = fs.readFileSync(file.absPath);
    const compressed = zlib.deflateRawSync(data);
    const nameBuf = Buffer.from(file.relPath, 'utf8');
    const crc = crc32(data);

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0x0800, 6);
    localHeader.writeUInt16LE(8, 8);
    localHeader.writeUInt16LE(0, 10);
    localHeader.writeUInt16LE(0, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(data.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0x0800, 8);
    centralHeader.writeUInt16LE(8, 10);
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(compressed.length, 20);
    centralHeader.writeUInt32LE(data.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    localParts.push(localHeader, nameBuf, compressed);
    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + compressed.length;
  }

  const centralSize = centralParts.reduce((s, b) => s + b.length, 0);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(files.length, 8);
  eocd.writeUInt16LE(files.length, 10);
  eocd.writeUInt32LE(centralSize, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, ...centralParts, eocd]);
}

app.get('/api/download-android-native', (_req, res) => {
  try {
    const androidDir = path.resolve(__dirname, 'android');
    if (!fs.existsSync(androidDir)) {
      res.status(404).json({ error: 'Folder project Android native tidak ditemukan.' });
      return;
    }
    const files = collectFilesRecursive(androidDir);
    const zipBuffer = buildZipBuffer(files);
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="PersonalFinanceManager-Android-Kotlin.zip"');
    res.send(zipBuffer);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Gagal membuat arsip project Android.';
    res.status(500).json({ error: message });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer();
