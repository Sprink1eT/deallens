import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/**
 * 打包时把 onnxruntime-web 的多线程运行时（.mjs + .wasm）原样放到 dist/ort/。
 * 多线程会再开子线程去加载这个 .mjs，所以它必须是独立文件，不能被打进 OCR Worker 里。
 */
const ORT_FILES = ['ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm'];
function ortRuntime(): Plugin {
  return {
    name: 'ort-runtime',
    apply: 'build',
    generateBundle() {
      for (const f of ORT_FILES) {
        this.emitFile({ type: 'asset', fileName: `ort/${f}`, source: fs.readFileSync(path.resolve('node_modules/onnxruntime-web/dist', f)) });
      }
    },
  };
}

export default defineConfig(({ command }) => ({
  plugins: [react(), tailwindcss(), ortRuntime()],
  // 打包时用“外置 wasm”版本的 onnxruntime-web（运行时从 /ort/ 加载），开发时用自带 wasm 的版本
  resolve:
    command === 'build'
      ? { alias: [{ find: /^onnxruntime-web\/wasm$/, replacement: path.resolve('node_modules/onnxruntime-web/dist/ort.wasm.min.mjs') }] }
      : {},
  build: { outDir: 'dist', assetsInlineLimit: 0 },
  // 跨源隔离后浏览器才允许 OCR 用多线程（SharedArrayBuffer）；线上由 public/coi-sw.js 补上这两个响应头
  server: { headers: { 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp' } },
  preview: { headers: { 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp' } },
  worker: { format: 'es' },
  // onnxruntime-web 自己按 import.meta.url 找 .wasm，预构建会打乱路径
  optimizeDeps: { exclude: ['onnxruntime-web'] },
}));
