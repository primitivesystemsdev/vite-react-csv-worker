import React, { useRef, useState } from 'react'

const messages = {
  idle: 'Check the original request before saving.',
  checking: 'Checking November…',
  empty: 'No export found here. If you tried before, check the original folder.',
  missing: 'A save may already exist. Do not save again. Check November in the original folder.',
  saving: 'Saving November…',
  uncertain: 'No confirmed reply. Check November again in the original folder. Do not save again.',
  pending: 'Saved. You can close this tab and finish November in the worker.',
  succeeded: 'Ready. The worker saved 100,000 rows. You can copy the CSV now.',
  unknown: 'Could not confirm November. Keep the original folder and check again.',
}

// One fixed demo request. This flag can block Save, never confirm a receipt.
const attemptKey = 'vite-export:november-2026'
let attempted = false

function rememberAttempt() {
  attempted = true
  try { window.sessionStorage.setItem(attemptKey, '1') } catch { /* Keep the page guard. */ }
}

function mayHaveSaved() {
  if (attempted) return true
  try {
    attempted = window.sessionStorage.getItem(attemptKey) === '1'
  } catch { /* Storage may be blocked. */ }
  return attempted
}

export default function App() {
  const [status, setStatus] = useState('idle')
  const [first, setFirst] = useState(false)
  const busy = useRef(false)

  async function check(save) {
    if (busy.current) return
    if (save) {
      if (status !== 'empty' || !first) return
      if (mayHaveSaved()) return setStatus('missing')
      rememberAttempt()
    }
    busy.current = true
    setFirst(false)
    setStatus(save ? 'saving' : 'checking')
    try {
      const response = await fetch('/api/november', {
        method: save ? 'POST' : 'GET',
        headers: save ? { 'x-save-export': 'november' } : {},
        mode: 'same-origin', cache: 'no-store', redirect: 'error',
        signal: AbortSignal.timeout(15_000),
      })
      if (save) {
        // Deliberately lose the reply. Only a later GET confirms the save.
        await response.body?.cancel()
        setStatus('uncertain')
        return
      }
      if (!response.headers.get('content-type')?.startsWith('application/json')) throw Error()
      const receipt = await response.json()
      if (response.status === 202 && receipt.status === 'pending') {
        rememberAttempt()
        setStatus('pending')
      } else if (response.status === 200 && receipt.status === 'empty') {
        setStatus(mayHaveSaved() ? 'missing' : 'empty')
      } else if (response.status === 200 && receipt.status === 'succeeded' && receipt.rows === 100_000) {
        rememberAttempt()
        setStatus('succeeded')
      } else setStatus('unknown')
    } catch {
      setStatus(save ? 'uncertain' : 'unknown')
    } finally {
      busy.current = false
    }
  }

  return (
    <>
      <header>
        <div className="wrap masthead">
          <strong>Primitive Systems</strong>
          <span>Local CSV demo</span>
        </div>
      </header>
      <main>
        <div className="intro">
          <div className="wrap">
            <h1>November 2026 export</h1>
            <p>A local worker builds a CSV with 100,000 sample rows. You can close
              the tab once the request is saved.</p>
          </div>
        </div>

        <div className="wrap workspace">
          <section aria-labelledby="status-heading" className="request" data-state={status}>
            <h2 id="status-heading">Request status</h2>
            <p role="status" aria-atomic="true">{messages[status]}</p>
            <button type="button" disabled={status === 'checking' || status === 'saving'}
              onClick={() => check(false)}>Check November</button>

            {status === 'idle' && (
              <p className="note">Checking only reads the status in this folder. It won’t
                save a request or start the worker.</p>
            )}

            {status === 'empty' && (
              <div className="next">
                <p>This demo drops the save reply on purpose. Check November again
                  to find out if the request was saved.</p>
                <label>
                  <input type="checkbox" checked={first} onChange={event => setFirst(event.target.checked)} />
                  <span>This is my first attempt to save November.</span>
                </label>
                <button type="button" disabled={!first}
                  onClick={() => check(true)}>Save once and ignore the reply</button>
              </div>
            )}

            {status === 'uncertain' && (
              <p className="note">This demo ignores the save reply on purpose. Checking
                the status won’t submit the export a second time.</p>
            )}

            {(status === 'missing' || status === 'unknown') && (
              <div className="next">
                <h3>Find the original export</h3>
                <p>Keep the entire <code>first-export/</code> folder intact. Stop the preview
                  and restart it from the project folder you used the first time.</p>
                <Command>NODE_ENV=development LOCAL_EXPORT=1 node web/preview.mjs</Command>
                <p>Reopen the local page and choose <strong>Check November</strong>.
                  If you still can’t confirm the export, stop here.</p>
              </div>
            )}

            {status === 'pending' && (
              <div className="next">
                <h3>Finish November in the terminal</h3>
                <p>Stop the preview with <kbd>Ctrl</kbd> + <kbd>C</kbd>. If no worker is running,
                  run this once from the original project folder, beside <code>web/</code>.</p>
                <Command>node finish-november.mjs</Command>
                <p>Even if the command fails, restart the preview, reopen this page
                  and choose <strong>Check November</strong> before doing anything else.</p>
                <Command>NODE_ENV=development LOCAL_EXPORT=1 node web/preview.mjs</Command>
              </div>
            )}

            {status === 'succeeded' && (
              <div className="next">
                <h3>Copy the CSV outside the web app</h3>
                <p>Stop the preview with <kbd>Ctrl</kbd> + <kbd>C</kbd>. From the original project
                  folder, use this only for a new <code>first-export/november.csv</code>.</p>
                <Command>(cd first-export &amp;&amp; node save-csv.mjs november 2026-11 november.csv)</Command>
                <p>Already tried to copy it? Check the existing file instead.
                  Look for <code>verified</code> and 2,377,880 bytes.</p>
                <Command>(cd first-export &amp;&amp; node save-csv.mjs --check november 2026-11 november.csv)</Command>
              </div>
            )}
          </section>

          <SampleRows />
        </div>
      </main>
    </>
  )
}

function Command({ children }) {
  return <pre><code>{children}</code></pre>
}

// A static illustration of the worker's first rows. No receipt or file is read here.
function SampleRows() {
  return (
    <aside aria-labelledby="sample-heading">
      <h2 id="sample-heading">Sample rows</h2>
      <table aria-label="First five synthetic rows in the CSV format">
        <thead>
          <tr>
            <th scope="col">account</th>
            <th scope="col">month</th>
            <th scope="col">row</th>
            <th scope="col">total_cents</th>
          </tr>
        </thead>
        <tbody>
          {[0, 1, 2, 3, 4].map(row => (
            <tr key={row}>
              <td>alice</td><td>2026-11</td><td>{row}</td><td>{(17 * row) % 997}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>Example data only. Check the request status to see if your file is ready.</p>
    </aside>
  )
}
