let timerId: ReturnType<typeof setInterval> | null = null

self.onmessage = (e: MessageEvent) => {
  if (e.data === 'start') {
    if (timerId !== null) return
    timerId = setInterval(() => {
      self.postMessage('tick')
    }, 25)
  } else if (e.data === 'stop') {
    if (timerId !== null) {
      clearInterval(timerId)
      timerId = null
    }
  }
}
