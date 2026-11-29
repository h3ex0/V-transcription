/* On-device speech-to-text for the shared call audio (Whisper via transformers.js, runs in the browser — audio never leaves this computer).
   Messages in : {type:'load', model}  ·  {type:'transcribe', audio:Float32Array(16 kHz), language?}
   Messages out: {type:'progress', pct} · {type:'ready'} · {type:'result', text} · {type:'error', message} */
import { pipeline, env } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.5.1';

env.allowLocalModels = false;
let asr = null;

self.onmessage = async ({ data }) => {
  try {
    if (data.type === 'load') {
      const files = {};
      asr = await pipeline('automatic-speech-recognition', data.model, {
        dtype: 'q8', device: 'wasm',
        progress_callback: p => {
          if (p.status === 'progress' && p.file) {
            files[p.file] = p;
            const all = Object.values(files);
            const loaded = all.reduce((s, f) => s + (f.loaded || 0), 0), total = all.reduce((s, f) => s + (f.total || 0), 0);
            if (total) self.postMessage({ type: 'progress', pct: Math.min(99, Math.round(loaded / total * 100)) });
          }
        },
      });
      self.postMessage({ type: 'ready' });
    } else if (data.type === 'transcribe') {
      const opts = { chunk_length_s: 30, return_timestamps: false };
      if (data.language) { opts.language = data.language; opts.task = 'transcribe'; }
      const out = await asr(data.audio, opts);
      self.postMessage({ type: 'result', text: (out.text || '').trim() });
    }
  } catch (e) {
    self.postMessage({ type: 'error', message: String(e && e.message || e) });
  }
};
