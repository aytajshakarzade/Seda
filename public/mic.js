class Input extends AudioWorkletProcessor {
  constructor() {
    super()
    this.buf = new Int16Array(1600)
    this.n = 0
    this.peak = 0
    this.paused = false
    this.port.onmessage = ({ data }) => {
      this.paused = data !== 'resume'
      if (data === 'end') {
        this.flush()
        this.port.postMessage({ done: true })
      }
    }
  }
  flush() {
    if (this.n) this.port.postMessage({ buf: this.buf.slice(0, this.n), level: this.peak })
    this.peak = this.n = 0
  }
  process(inputs) {
    const x = inputs[0][0]
    if (x && !this.paused)
      for (let v of x) {
        this.peak = Math.max(this.peak, Math.abs(v))
        this.buf[this.n++] = Math.max(-32768, Math.min(32767, Math.round(v * 32767)))
        if (this.n === this.buf.length) this.flush()
      }
    return true
  }
}
registerProcessor('seda-input', Input)
