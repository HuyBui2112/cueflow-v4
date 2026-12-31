class Pulse extends AudioWorkletProcessor {
  last = -Infinity;
  process(inputs, outputs) {
    const channel = inputs[0][0];
    if (channel) {
      for (let i = 0; i < channel.length; i++) {
        if (Math.abs(channel[i]) > 0.05) {
          if (currentFrame + i - this.last > sampleRate * 0.1)
            this.port.postMessage((currentFrame + i) / sampleRate);
          this.last = currentFrame + i;
        }
      }
    }
    return true;
  }
}
registerProcessor("pulse", Pulse);
