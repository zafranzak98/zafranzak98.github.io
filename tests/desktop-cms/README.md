# Desktop homepage: content and editor tests

Test plan for the desktop homepage (desktop-redesign) with the website editor (Sveltia, `/admin`). It proves that everything on the desktop comes from the content, so Zafran can change it without code, and that the editor still saves safely.

Where the desktop gets its data: `src/lib/desktop.ts` reads `content/projects/*.md` (icons and windows) and `content/desktop.yml` (Dock, folders, wallpaper, Photos, Interests, error and Bin text).

## Who runs what

| Test | Automated locally (no real GitHub) | Needs Zafran |
|---|---|---|
| S1 Add a published project | Yes: `s1_new_project.mjs` (data and build). Browser check of the icon and window once the desktop UI exists | Final look in Chrome on the test site |
| S2 Edits show everywhere | Yes: `s2_edits_everywhere.mjs` (three preview builds: edit, desktop icon fields filled, emptied) | One real edit on the test site |
| S3 Draft only in the preview build | Yes: `s3_draft_preview_only.mjs` (preview and production builds) | No |
| S4 Delete a project | Yes: `s4_delete_project.mjs` (three preview builds, old address checked with `tests/serve.py`) | No |
| S5 About, CV and desktop settings | Yes: `s5_about_cv_settings.mjs` (three preview builds; includes the Contacts assets and their fallback) | One real edit on the test site |
| S6 Sign-in, saving, uploads | No | Yes: real sign-in, save and upload |

"Same method" means: copy the repository to a temporary folder, change the content there as Sveltia would save it, run the build, check the result, delete the copy. The real `content/` folder is never changed and nothing reaches GitHub. `s1_new_project.mjs` is the model for the others; S2 to S5 share its steps through `harness.mjs`.

## Running the automated tests

```bash
node tests/desktop-cms/s1_new_project.mjs
node tests/desktop-cms/s2_edits_everywhere.mjs
node tests/desktop-cms/s3_draft_preview_only.mjs
node tests/desktop-cms/s4_delete_project.mjs
node tests/desktop-cms/s5_about_cv_settings.mjs
```

Each prints PASS or FAIL per check and "Sn PASSED" at the end. Each takes under a minute (one to three builds). Each removes its temporary copy itself, also when a check fails, and S2 to S5 also check that nothing under `content/` or `public/` in the repository changed. Windows (Notes, Photos, Error, Bin, Contacts) are drawn from the website's own components with React, at data level; the final look is still checked in Chrome.

## Website editor (Sveltia) tests

### S1 Add a published project

1. In `/admin`, Projects, New project. Fill in the required fields, choose a cover image, set Status to Published, leave "Desktop icon (optional)" empty. Save.
2. Wait for the test site to rebuild (about two minutes).
3. Open the homepage. Expected: a new icon, using the cover image and the title, at an empty spot (not on top of another icon).
4. Open the icon. Expected: a window with the title, the subtitle (Homepage label, or the category name), the summary, the type line ("Category > Project type"), Role and When, preview images, and a case study button.
5. Open All projects. Expected: the project is listed. Open its case study button. Expected: its case study page.
6. Without a cover image, expected: the document icon instead of a picture, and everything else the same.

Automated: `s1_new_project.mjs` covers steps 2 to 5 at data level (icon, label, position, window, case study page built).

### S2 Edits show everywhere

1. Edit an existing project: title, summary, role, cover image, Homepage label. Save.
2. After the rebuild, check the desktop icon label and picture, the window (title, subtitle, summary, Role, preview), All projects and the case study page. Expected: the new words and picture in every place, the old ones nowhere.
3. Fill in "Desktop icon (optional)": a different name, a different icon image, and a position (for example 45 across, 70 down). Expected: only the desktop icon changes; the case study and All projects keep the title and cover.
4. Empty those fields again. Expected: the icon goes back to the title, the cover and its automatic position.

### S3 A draft appears only in the preview build

1. Set a project's Status to Draft, or add a new project as Draft. Save.
2. Test site (preview build): the icon appears, with the Draft badge in its window if the UI shows one.
3. Production build (`bun run build`, or the production check in the deploy workflow): no icon, no window, no case study page, and no image file of the draft in `dist/`. The build log line "N draft(s) excluded" counts it.

Automated: as S1, with `status: Draft`, running `bun run build` and `bun run build:preview` and checking `desktopIcons()` and `dist/` in each.

### S4 Deleting a project

1. In `/admin`, open a test project, Delete. Confirm.
2. After the rebuild: its icon has gone from the desktop, the other icons keep their places (hand-placed ones exactly, automatic ones in project order), and All projects no longer lists it.
3. Visit its old address, `/projects/<category>/<address>/`. Expected: the site's not-found page.

Automated: as S1, adding then removing the file and building twice; check `dist/404.html` is served for the old address with `tests/serve.py`.

### S5 About, CV and desktop settings update the windows

1. About: change the intro and one experience line. Expected: the Notes window (About) shows them.
2. Site settings: upload a new CV. Expected: the CV in the Dock opens the new file.
3. Desktop and Dock: change one Dock icon image and one Dock label, the folder icon, the wallpaper (computer and phone), one Interest, the error message and the Bin text. Expected: each changes on the desktop, and only that one. Dock order and dividers stay the same.
4. Add a photo to "Photos window". Expected: it appears in the Photos folder window with its description as alt text.

Automated: as S1, editing `content/about.md`, `content/site.yml` and `content/desktop.yml` in the copy, then checking `desktopSettings()`, `dockItems()` and `dist/`.

### S6 Sign-in, saving and uploads unchanged

1. Sign out of `/admin`, sign in again with GitHub. Expected: as before.
2. Save a small text change in Desktop and Dock. Expected: one commit on main changing only `content/desktop.yml`, and the file still builds (Dock keeps its group numbers, which are hidden in the editor).
3. Upload a new Dock icon. Expected: it goes to `public/media/desktop/dock/`, and the old file is not deleted by the editor.
4. Upload a project desktop icon. Expected: it goes to the projects media folder and is published (it is listed by `scripts/published-media.mjs`).

Real sign-in, a real save and a real upload need Zafran, on the test site.

## Notes

- Dock order is the order of the list in `content/desktop.yml`; `group` sets the dividers. Moving an icon means moving its line (and changing its group number if it moves to another group).
- Positions are percentages of the screen for the centre of each icon. Projects without a hand-set position take the next point of a fixed layout in the site's project order, then a loose grid that keeps clear of every icon already placed. Folders stay where they are.
- Placeholder text in square brackets, such as "[Tools used]", is never shown in a window.
