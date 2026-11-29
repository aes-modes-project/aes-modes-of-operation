/* llm-worker.js - runs the AES Assistant's language model (Qwen3, through WebLLM) in a
   background thread, so the page stays responsive while it loads and writes.
   The model runs on this device with WebGPU: no server, no API key, nothing is sent anywhere.
   Loaded by assistant.js only when the visitor turns on "AI answers". */
import { WebWorkerMLCEngineHandler } from "https://esm.run/@mlc-ai/web-llm@0.2.84";

const handler = new WebWorkerMLCEngineHandler();
self.onmessage = (msg) => handler.onmessage(msg);
