# Supplier Directory

A dependency-free static website for viewing supplier records, updating supplier categories, and exporting the currently filtered rows to CSV. Supplier names and IFS Cloud supplier IDs are read-only.

## Local testing

Because browsers block `fetch()` from `file://` pages, run a small local web server from the project directory:

```sh
python3 -m http.server 8000
```

Open <http://localhost:8000/>. The site reads `./data/supplier-data.csv`; keep its three column headers unchanged.

Run the export unit tests with Node.js 18 or newer (no package installation is needed):

```sh
node --test tests/csv-export.test.js
```

## Deploying to GitHub Pages

1. Push these files to the repository's default branch.
2. In the GitHub repository, open **Settings → Pages**.
3. Under **Build and deployment**, select **Deploy from a branch**.
4. Select the default branch and the `/(root)` folder, then save.
5. After deployment finishes, open `https://<account>.github.io/<repository>/`.

All website paths are relative, so the site works when hosted beneath a GitHub project URL. It has no backend, API keys, dependencies, or build step.

## Data and edits

Edit `data/supplier-data.csv` to change the initial supplier data. Values containing commas, quotes, or line breaks must use standard CSV quoting. Category edits made in the table last for the current browser session and are included in exports; they do not modify the source CSV file.
