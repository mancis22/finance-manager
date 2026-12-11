import 'dotenv/config';
import express from 'express';
import path from 'path';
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
