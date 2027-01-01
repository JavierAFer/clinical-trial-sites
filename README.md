# Clinical Trial Sites

Search ClinicalTrials.gov by NCT ID and review sites listed as recruiting in each available Record History version. Filter by site, country or contact and export the selection as CSV. Site contacts and central study contacts are shown separately.

## Run on Windows

Install Node.js 22.13 or later with npm and Microsoft Edge. Open a terminal in the project folder and run:

```powershell
npm.cmd ci
npm.cmd start
```

Open http://127.0.0.1:3081/ or use Centros.cmd after installing dependencies. To add a desktop shortcut, create a shortcut to Centros.cmd with the project folder as its working directory.

Enter an ID such as NCT05843643 and select **Search and save**. If Edge opens, complete any verification and leave it open while the app retrieves versions. Run the search again to resume an interrupted download.

The current record comes from the ClinicalTrials.gov v2 API. Historical versions depend on internal Record History endpoints that may change or restrict access. Historical recruiting status and contact details may be outdated. A missing contact means none was available in the retrieved record.

## Local files

The app creates centros.sqlite locally. Browser profiles, database files, logs and CSV exports are excluded from Git. Keep these files private. The optional verificar.cjs script checks the original NCT05843643 example and writes a contact CSV only when exactly 213 historical versions are stored.

The earlier Spanish-language search prototype is available via Iniciar.cmd on port 3080. Its source files are index.html and server.cjs.
