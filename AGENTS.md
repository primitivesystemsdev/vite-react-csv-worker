# Working on the November export

For a synthetic end-to-end check, run `node check.mjs` from the project root on Node 24.24+ on 24.x or 26.15.1+ on 26.x. It uses a new temporary directory and opens no ports. It tests a separate worker process, restart recovery and all 2,377,880 CSV bytes. It does not inspect the user's queue.

If someone is looking for a previous export, [recover that export](README.md#recover) in the original folder first. A new clone has a different queue. Never submit again or delete, move or regenerate the queue to recover a missing receipt.

- The React view lives in [web/src/App.jsx](web/src/App.jsx). Checking reads status and verifies the finished CSV against the demo receipt. Saving deliberately discards its response.
- [web/preview.mjs](web/preview.mjs) serves the built app and passes local requests to [report+api.mjs](report+api.mjs). Run `npm run build` after UI changes. Keep the server bound to 127.0.0.1.
- [web/download.mjs](web/download.mjs) reads the finished file from SQLite. Only the fixed November receipt and matching CSV can be downloaded. Never run the worker to retry a download.
- [finish-november.mjs](finish-november.mjs) runs the saved November request. Use it only for a confirmed pending export when no other worker is running.
- Keep SQLite, its sidecars, the attempt marker and the CSV on the original private disk, outside `web/` and Git. Never use a real customer dataset in this single-user demo.
- For an existing CSV, use [the read-only check](README.md#verify-the-file). If verification fails, keep both files for inspection.
