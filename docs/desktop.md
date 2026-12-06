# The desktop homepage: maintenance note

This note explains the desktop homepage in plain language. It is for Zafran, the owner of the site. You do not need to read code to follow it.

## What the desktop is

The homepage looks like a computer desktop. It has a wallpaper photograph, a clock in the top corner, an icon for each project, two folders (Publications and Photos) and a Dock along the bottom.

The desktop is the design for the whole public site, not only the homepage. Every other page (About, Projects, each project category, each case study, Publications, Contact and the "Page not found" page) opens inside the desktop, in one large window called the page window. The wallpaper, menu bar, icons and Dock stay on screen and keep working. There is no longer a site header or footer on public pages.

The page window works like the other windows. Its title is the page's name, and the menu bar shows that name while it is at the front. Closing it (red button, Escape, or File > Close window) returns to the homepage. The browser's Back and Forward buttons move between pages as usual, and every page keeps its own address, so a link to a page opens the desktop with that page already showing. A project icon still opens its small "Information about" window; its "Open the full project" link opens the case study in the page window.

Clicking an icon opens a window. Each window has three coloured buttons in its top corner. Red closes it. Amber minimises it to the Dock. Green makes it fill the screen, and a second click puts it back.

On a computer, windows can be moved by their title bar and resized from the bottom corner. The Escape key closes the window at the front.

On a phone (screens narrower than 600 pixels), the Dock runs down the left side. Icons never overlap, and windows fill the screen. Windows cannot be resized on a phone or tablet.

The menu bar across the top works like a Mac menu bar: your mark, the name of the front window, six menus, the weather (its Open-Meteo credit is under Help), a full battery and the clock.

## Which files do what

| Where | What it holds |
| --- | --- |
| `src/components/desktop/` | The parts you see: the desktop, the icons, the windows, the Dock and the clock. |
| `src/lib/desktop.ts` | Gathers everything the desktop shows from your content. It decides where each icon sits and what each window says. |
| `content/desktop.yml` | Your settings: the Dock icons and their names, the folder and document icons, the wallpapers, the Interests list, and the text of the Error and Bin windows. |
| `public/media/desktop/` | The images: the two wallpapers (computer and phone) and, in the `dock` folder, one image file for each Dock icon and desktop icon. |
| `public/admin/config.yml` | Tells the editor at /admin which fields to show. Two parts belong to the desktop: "Desktop and Dock" under Site settings, and "Desktop icon (optional)" on each project. |

You change all of these through the editor at /admin. You should not need to open the files themselves.

## How a new project gets its icon

You do not need to do anything. When a project is published, it appears on the desktop at the next publish of the site.

The icon uses the project title as its name and the cover image as its picture. The project is placed in the next free spot, in the same order as the Projects page. If a project has no cover image, it is shown with the plain document icon.

To change this for one project, open the project in /admin and expand "Desktop icon (optional)". There you can give it a shorter name, a different icon image, or a fixed position. Positions are percentages: 0 across is the left edge and 100 is the right edge; 0 down is the top and 100 is the bottom. Leave the position empty to let the site place it.

Draft projects appear only on the private preview site. They never appear on the live site.

## How to change an icon

Each Dock icon and each desktop icon is its own image. Changing one does not affect the others.

The full guide, including the sizes and file names to use, is in `public/media/desktop/dock/README.md`.

In short: open /admin, go to Site settings, then "Desktop and Dock". Choose the icon you want to change and pick a new image. Use a square PNG with a transparent background, at least 256 by 256 pixels.

## How it can fail, and how you would notice

| What goes wrong | What you would see |
| --- | --- |
| An image file is missing or renamed | A blank square in the Dock, or an icon with no picture. |
| The wallpaper is missing | A plain background colour behind the icons. |
| Two icons are given the same fixed position | Icons sitting on top of each other. |
| A position is set too close to an edge | An icon cut off at the side of the screen, or hidden behind the Dock. |
| A project is published without a cover image | That project shows the plain document icon. This is expected. |
| A fault in the code | Every page now opens inside the desktop, so a fault in the desktop affects the whole site. If a page fails to show, a plain "Something went wrong" page appears without the desktop, with a link back to the homepage. |

The automatic checks run on every publish. If the site does not build, the live site does not change and the old version stays up.

## How to restore

There are three ways back, from smallest to largest.

1. **One setting or image.** Open /admin and change it back. For a Dock or desktop icon, choose the earlier image again.
2. **The old homepage blocks.** The homepage that existed before the desktop is kept in the website editor (U.V.E). Open the editor, open History, and choose the version from before the desktop. This restores the old homepage content. It does not remove the desktop code on its own.
3. **The whole desktop change.** Undo the merge on GitHub (see the rollback steps below). Before the desktop is merged, a tag named `pre-desktop` will be created on `main`. It marks the last version of the site without the desktop, so it is always possible to return to it.

## Preview

The private preview route is still to be decided by Zafran. Nothing has been set up for it yet.

The options are:

- **A private preview hosted by Claude for review.** Claude publishes a copy of the preview build to a private link. Zafran opens it to review. Nothing changes on the live site.
- **A branch preview service that Zafran sets up.** A service connected to the GitHub repository builds a preview for each branch automatically. Zafran would create the account and connect it.

Each option has its own costs in money, set-up time and upkeep. The choice is Zafran's.

## Testing

All the checks run against a built copy of the site on your computer or in Claude's workspace. They do not touch the live site.

First build the site and start a local server (any free port number works):

```bash
bun run build:preview
python3 tests/editor/serve.py dist 4310 &
```

Then run any of these:

| Script | What it checks |
| --- | --- |
| `python3 tests/site/desktop.py http://localhost:4310` | The desktop itself, and every page opening in the page window (direct addresses, Back and Forward, closing, phone): wallpaper, one icon per published project plus the two folders, no overlapping icons at three screen sizes, opening, stacking, moving, resizing, minimising, zooming and closing windows, the Dock, the Instagram and LinkedIn links, the clock, every case study link, and the phone layout at two sizes. |
| `python3 tests/site/desktop_a11y.py http://localhost:4310` | Accessibility: an automatic accessibility scan (axe) with and without windows open and on pages in the page window, use by keyboard alone, the reduced motion setting, and how readable the icon names are against the wallpaper. |
| `python3 tests/site/regression.py http://localhost:4310 --baseline old.json --save new.json` | Every page of the site at three screen widths: that it loads, has no errors, no broken images and no sideways scrolling. With `--baseline`, it compares against an earlier run and lists anything that got worse. |

Each script prints PASS or FAIL for every check and a total at the end, such as "52 of 52 passed". The readability check for icon names prints a warning, not a failure, because it depends on the photograph.

To make a fresh baseline for later comparisons, run the regression script with `--save baseline.json` on a version you are happy with.

## Rollback procedure, step by step

Use this if the desktop causes a problem on the live site and a quick fix in /admin is not enough.

1. Open the repository on GitHub and click **Pull requests**, then **Closed**.
2. Find the pull request that merged the desktop into `main`. Its title mentions the desktop.
3. Open it and click **Revert** near the bottom. GitHub creates a new pull request that undoes the change.
4. Open that new pull request and click **Merge pull request**, then **Confirm merge**.
5. Wait for the publish to finish. On the **Actions** tab, the newest run turns green. This usually takes a few minutes.
6. Open the live site in Chrome and reload it. The old homepage should be back.
7. If the Revert button is missing, or the revert cannot be merged, the tag `pre-desktop` still marks the last version without the desktop. Ask Claude to restore `main` to that tag. This is a larger step and should be checked before it is published.
8. Make a note of what went wrong in the Portfolio Progress Tracker, so it can be fixed before the desktop is tried again.

Your content (projects, About text, images) is not lost by any of these steps.
