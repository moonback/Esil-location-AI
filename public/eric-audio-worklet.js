// Eric microphone capture: downsamples the context rate to 16 kHz mono PCM16 and posts ~100 ms chunks.
const TARGET_RATE = 16000;
const CHUNK_SAMPLES = 1600;

class EricCaptureProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.ratio = sampleRate / TARGET_RATE;
    this.position = 0;
    this.buffer = new Int16Array(CHUNK_SAMPLES);
    this.length = 0;
  }

  process(inputs) {
    const channel = inputs[0] && inputs[0][0];
    if (!channel) return true;
    // Average the source samples that fall into each 16 kHz slot (simple anti-aliasing).
    while (this.position < channel.length) {
      const start = Math.floor(this.position);
      const end = Math.min(channel.length, Math.max(start + 1, Math.floor(this.position + this.ratio)));
      let sum = 0;
      for (let i = start; i < end; i++) sum += channel[i];
      const sample = Math.max(-1, Math.min(1, sum / (end - start)));
      this.buffer[this.length++] = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
      if (this.length === CHUNK_SAMPLES) {
        this.port.postMessage(this.buffer.buffer, [this.buffer.buffer]);
        this.buffer = new Int16Array(CHUNK_SAMPLES);
        this.length = 0;
      }
      this.position += this.ratio;
    }
    this.position -= channel.length;
    return true;
  }
}

registerProcessor("eric-capture", EricCaptureProcessor);
