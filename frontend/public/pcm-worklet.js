// AudioWorklet processor: converts mono Float32 frames to 16-bit PCM and posts
// them to the main thread in ~100ms batches. The AudioContext is created at
// 16 kHz, so no resampling is needed here.
class PCMProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this._batch = new Int16Array(1600); // 100ms @ 16kHz
    this._offset = 0;
  }

  process(inputs) {
    const channel = inputs[0] && inputs[0][0];
    if (!channel) return true;

    for (let i = 0; i < channel.length; i++) {
      // Clamp and scale float [-1,1] to int16.
      let s = Math.max(-1, Math.min(1, channel[i]));
      this._batch[this._offset++] = s < 0 ? s * 0x8000 : s * 0x7fff;

      if (this._offset === this._batch.length) {
        const out = this._batch.slice(0); // copy
        this.port.postMessage(out.buffer, [out.buffer]);
        this._offset = 0;
      }
    }
    return true;
  }
}

registerProcessor("pcm-processor", PCMProcessor);
