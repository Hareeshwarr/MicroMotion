// Record calibrated relative displacement only. No device commands or automatic reconnect.
const HEADER = 'time_s,position_mm'
const MAX_BYTES = 2_000_000
const MAX_ROWS = 50_000
const MAX_LINE = 128
const number = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i

function recording() {
  let last = -Infinity
  const rows = []
  return {
    get count() { return Math.max(0, rows.length - 1) },
    append(line) {
      if (line.length > MAX_LINE) throw Error('Line exceeds 128 characters.')
      if (!rows.length) {
        if (line.trim() !== HEADER) throw Error('Start with time_s,position_mm and then one sample per line.')
        rows.push(HEADER)
        return
      }
      if (this.count >= MAX_ROWS) throw Error('Limit the recording to 50,000 samples.')
      const values = line.split(',').map(v => v.trim())
      if (values.length !== 2 || !values.every(v => number.test(v) && Number.isFinite(+v) && Math.abs(+v) <= 1e10)) {
        throw Error('Invalid sample on line ' + (rows.length + 1) + '.')
      }
      const t = +values[0]
      if (t <= last) throw Error('Time must increase on line ' + (rows.length + 1) + '.')
      last = t
      rows.push(values.join(','))
    },
    text() {
      if (this.count < 48) throw Error('Record at least 48 samples. Received ' + this.count + '.')
      return rows.join('\n')
    }
  }
}

export function mountDevice(el, onTrace) {
  el.innerHTML = `
    <p class="text-small">Calibrated displacement · time_s,position_mm · 48–50,000 samples · 2 MB. Start the stream with the header after connecting.</p>
    <div class="viz-row">
      <button type="button" class="btn" data-capture>Read serial · 115200</button>
      <button type="button" class="btn" data-stop disabled>Stop</button>
    </div>
    <label class="form-label">Import CSV<input type="file" class="form-control" accept=".csv,text/csv" data-file></label>
    <p class="text-small" data-status role="status"></p>
    <button type="button" class="btn" data-use disabled>Use recording</button>`
  const get = key => el.querySelector('[data-' + key + ']')
  const open = get('capture'), stop = get('stop'), file = get('file'), use = get('use'), status = get('status')
  const serial = window.isSecureContext && navigator.serial
  let busy = false, pending = null, session = null, disposed = false
  function update(message) {
    status.textContent = message
    open.disabled = busy || !serial || disposed
    file.disabled = busy || disposed
    stop.disabled = !session?.reader || session.ended || disposed
    use.disabled = busy || !pending || disposed
  }
  function begin(message) {
    busy = true
    pending = null
    update(message)
  }
  function ready(trace, source, message) {
    pending = { csv: trace.text(), source }
    update(message + ' · ' + trace.count + ' samples ready.')
  }
  file.onchange = async () => {
    const input = file.files[0]
    file.value = ''
    if (!input || busy || disposed) return
    begin('Checking CSV…')
    try {
      if (input.size > MAX_BYTES) throw Error('CSV exceeds 2 MB.')
      const trace = recording()
      const lines = (await input.text()).trimEnd().split(/\r?\n/)
      for (const line of lines) trace.append(line)
      if (!disposed) ready(trace, 'file', 'CSV')
    } catch (e) {
      update(e.message)
    } finally {
      busy = false
      update(status.textContent)
    }
  }
  function finish(reason) {
    if (!session || session.ended) return
    session.ended = reason
    stop.disabled = true
    session.reader?.cancel().catch(() => {})
  }
  stop.onclick = () => finish('Stopped')
  open.onclick = async () => {
    if (!serial || busy || disposed) return
    begin('Choose a serial port.')
    const trace = recording()
    const s = session = {}
    let port, timer, idle, total = 0, tail = '', lastUpdate = 0
    const disconnected = () => finish('Disconnected')
    const resetIdle = () => {
      clearTimeout(idle)
      idle = setTimeout(() => finish('5 s without data'), 5000)
    }
    try {
      port = await serial.requestPort()
      if (s.ended) return
      await port.open({ baudRate: 115200 })
      s.open = true
      if (s.ended) return
      port.addEventListener('disconnect', disconnected)
      if (!port.readable) throw Error('Port has no readable stream.')
      s.reader = port.readable.getReader()
      const decoder = new TextDecoder('utf-8', { fatal: true })
      timer = setTimeout(() => finish('30 s limit'), 30000)
      resetIdle()
      update('Listening · send the CSV header now.')
      while (!s.ended) {
        const { done, value } = await s.reader.read()
        if (s.ended || done) break
        total += value.byteLength
        if (total > MAX_BYTES) throw Error('Capture exceeds 2 MB. Use a shorter recording.')
        resetIdle()
        const lines = (tail + decoder.decode(value, { stream: true })).split('\n')
        tail = lines.pop()
        if (tail.length > MAX_LINE) throw Error('Check the serial line endings and baud rate.')
        for (const line of lines) {
          trace.append(line)
          if (trace.count === MAX_ROWS) { finish('Sample limit'); break }
        }
        if (Date.now() - lastUpdate >= 150) {
          update('Reading · ' + trace.count + ' samples')
          lastUpdate = Date.now()
        }
      }
      if (!disposed) {
        if (s.ended === 'Disconnected') throw Error('Device disconnected. Repeat the capture.')
        // Never treat a cut-off serial line as a complete measurement.
        const reason = (s.ended || 'End of stream') + (tail ? ' · partial last line discarded' : '')
        ready(trace, 'serial', reason)
      }
    } catch (e) {
      update(e.name === 'NotFoundError' ? 'No port selected.' : e.message)
    } finally {
      clearTimeout(timer)
      clearTimeout(idle)
      port?.removeEventListener('disconnect', disconnected)
      if (s.reader) {
        try { await s.reader.cancel() } catch {}
        s.reader.releaseLock()
      }
      if (s.open) {
        try { await port.close() }
        catch { update(status.textContent + ' Check the port before reconnecting.') }
      }
      busy = false
      session = null
      update(status.textContent)
    }
  }
  use.onclick = () => {
    if (!pending || busy || disposed) return
    onTrace(pending.csv, pending.source)
    pending = null
    update('Recording transferred.')
  }
  const leave = () => finish('Capture interrupted')
  window.addEventListener('pagehide', leave)
  update(serial ? 'Read only · 30 s limit · 5 s idle timeout' : 'Web Serial unavailable in this browser. Import a CSV instead.')
  return () => {
    disposed = true
    pending = null
    window.removeEventListener('pagehide', leave)
    leave()
    update('Capture closed.')
  }
}
