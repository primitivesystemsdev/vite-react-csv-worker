# Run a background CSV export with Vite, React and Node

What happens if you close the tab before the server replies?

Save a November export from React, shut down the web server, then run a separate Node worker. Reopen the app to find the same request and verify a CSV with 100,000 synthetic rows. SQLite keeps the request and the result on one machine. No account, broker or API key needed.

**Already tried to save November?** Go straight to [Recover](#recover) in your original folder.

## Try it without npm

Use macOS or Linux with Node 24.24+ on 24.x or 26.15.1+ on 26.x and a filesystem that supports hard links. Download the source or choose **Use this template** and clone your copy. From the project root, review and run [the check](check.mjs).

```sh
node check.mjs
```

Expect **November survived a restart. Verified 100,000 rows and 2,377,880 bytes.** The check runs the route and worker in separate processes, then removes its temporary database and CSV. It leaves any export in your project alone.

## Try it in React

For a new export, stay in one private copy of the project. Record the path from `pwd -P`. The [worker](first-export/worker.mjs) and [CSV copier](first-export/save-csv.mjs) are already here.

1. With npm 11, install the locked packages and build the UI. This replaces `node_modules/` and `web/dist/`. Stop on any error.

   ```sh
   npm ci --ignore-scripts --include=dev --no-audit --no-fund &&
   npm run build &&
   npm run preview
   ```

2. Open [127.0.0.1:4173](http://127.0.0.1:4173/) and choose **Check November**. The preview accepts that exact host. For a first run, expect **No export found here**.
3. Only if this is your first attempt, tick the box and choose **Save once and ignore the reply**. The [button](web/src/App.jsx) deliberately drops the response. Expect **No confirmed reply**.
4. Choose **Check November** again. Continue only on **Saved**. Close the tab and stop the preview with Ctrl+C.
5. With no other worker running, finish the saved export.

   ```sh
   node finish-november.mjs
   ```

   Expect `succeeded`, 100,000 rows and 2,377,880 bytes. If the command stops early, [check the original request](#recover) before deciding what to do next.

6. Run `npm run preview` again, reopen the app and check November. On **Ready**, choose **Download November CSV**. The [server](web/download.mjs) checks the saved receipt and all 2,377,880 bytes. React checks the file again before handing it to the browser. Look in your downloads for `november.csv`, then stop the preview.

   If the browser blocks the download, you can also copy the finished export from the terminal. Use this once for a new file in `first-export/`.

   ```sh
   (cd first-export && node save-csv.mjs november 2026-11 november.csv)
   ```

### Verify the file

For a browser download, run this with the actual path to the file.

```sh
node -e 'const b = require("node:fs").readFileSync(process.argv[1]); console.log(b.length, require("node:crypto").createHash("sha256").update(b).digest("hex"))' "$HOME/Downloads/november.csv"
```

Expect `2377880` and the SHA-256 below. For the terminal copy in `first-export/`, compare it directly with the saved export.

```sh
(cd first-export && node save-csv.mjs --check november 2026-11 november.csv)
```

Look for `verified` and SHA-256 `0521686ea4ff8ff6890666933705c377ba11b5cbc4a9bc39f91a015d6b43b10e`. If the file differs, keep it and check the original queue. The copy command refuses to overwrite an existing file.

## Recover

Return to the original project. Keep `first-export/` intact, including any SQLite sidecars and `november-attempt`. A fresh clone has no record of your request.

If you have a file, [verify it](#verify-the-file) first. Otherwise restart `npm run preview`, open [the app](http://127.0.0.1:4173/) and choose **Check November**.

| What you see | What to do |
| --- | --- |
| **Saved** | Stop the preview. With no active worker, continue at step 5. |
| **Ready** | If you have no copy yet, download the saved result in step 6. |
| **Could not verify or start the download** | Check November again. If the problem persists, stop the preview and try the terminal copy in step 6 with a new filename. Keep any earlier file. |
| **No export found here** after a save attempt | Check the original folder and disk. Keep the existing files. |
| **A save may already exist**, **No confirmed reply** or **Could not confirm November** | Check again in the original folder. If still uncertain, stop. |

Checking November is read-only. For a finished request, the server verifies the saved CSV before showing **Ready**. Never repeat Save or delete a file to recover a lost reply.

Changing the CSV columns? Even renaming `account` to `user_id` keeps the row and byte counts but changes the SHA-256. The demo will refuse that file. Keep the original project intact for recovery. In your own app, verify each file against the receipt [the worker](first-export/worker.mjs) saves with it.

## Use this pattern in your app

**Showing 25 of 2,207 matching rows?** [Export every match](examples/all-matches/README.md) with the filter from TanStack Table. This separate example shows how to keep the original filter even if the user changes pages before the export finishes.

The [local preview](web/preview.mjs) hosts both the UI and the [Node route](report+api.mjs). The route saves a fixed export ID before returning 202. A [separate command](finish-november.mjs) runs the calculation and verifies the saved result. For an existing app, see [how to add the button and route](https://github.com/primitivesystemsdev/examples/tree/4555d745f8ab9403411e9f73d7c814dbddc21e0a/examples/vite-export).

This single-user preview has no sign-in. Anyone on this machine can act as the demo user. Use synthetic data. Before handling customer exports, authenticate callers, authorize each read and write, and bind the ID and input to the owner. Keep the database and files private.

A static Vite deployment cannot run this route or worker. Put the API and worker on a machine with persistent disk or [choose a queue for separate hosts](https://primitivesystemsdev.github.io/examples/where/#report).

## Source

Primitive Systems built this starter with the worker and CSV copier from [First Worker 0.61.6](https://www.npmjs.com/package/@primitivesystemsdev/first-worker/v/0.61.6). The first-party starter code and documentation in this repository use the [MIT license](LICENSE). Dependencies retain their own licenses.
