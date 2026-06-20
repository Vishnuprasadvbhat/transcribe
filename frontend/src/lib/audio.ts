import { SAMPLE_RATE } from "./config";

/**
 * Captures the microphone and emits raw 16-bit PCM (mono, 16 kHz) batches.
 * The AudioContext runs at 16 kHz so the worklet doesn't need to resample.
 */
export class AudioCapture {
  private ctx: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private node: AudioWorkletNode | null = null;

  async start(onPcm: (pcm: ArrayBuffer) => void): Promise<void> {
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: true,
      },
    });

    this.ctx = new AudioContext({ sampleRate: SAMPLE_RATE });
    await this.ctx.audioWorklet.addModule("/pcm-worklet.js");

    const source = this.ctx.createMediaStreamSource(this.stream);
    this.node = new AudioWorkletNode(this.ctx, "pcm-processor");
    this.node.port.onmessage = (e: MessageEvent<ArrayBuffer>) => onPcm(e.data);

    source.connect(this.node);
    // Connect to destination to keep the graph pulling; the worklet writes no
    // output, so nothing is played back.
    this.node.connect(this.ctx.destination);
  }

  async stop(): Promise<void> {
    this.node?.port.close();
    this.node?.disconnect();
    this.stream?.getTracks().forEach((t) => t.stop());
    await this.ctx?.close();
    this.node = null;
    this.stream = null;
    this.ctx = null;
  }
}
