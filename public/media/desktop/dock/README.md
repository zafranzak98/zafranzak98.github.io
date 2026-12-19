# Desktop and Dock icons

This folder holds the icon images for the desktop version of the website. There is one image for each icon in the Dock, and two for icons on the desktop itself.

Replacing a file changes only that one icon. The desktop layout, the order of the Dock and everything else on the website stay exactly as they are.

## What each file is

| File name | What it is | Where it appears | Recommended size |
| --- | --- | --- | --- |
| dock-publications.png | Publications | Dock. Opens the Publications flipbook. | 512 x 512 px |
| dock-all-projects.png | All projects | Dock. Opens the list of all projects. | 512 x 512 px |
| spotlight.webp | Spotlight | Dock. Opens Recruiter Spotlight, the search for skills and experience. Changed in the website editor under Recruiter Spotlight, not under Desktop and Dock. | 512 x 512 px |
| dock-cv.png | CV | Dock. Opens the CV PDF in a new tab. | 512 x 512 px |
| dock-error.png | Error | Dock. Opens the joke error message. | 512 x 512 px |
| dock-notes.png | Notes | Dock. Opens Notes (About me, CV and Interests). | 512 x 512 px |
| dock-calendar.png | Calendar | Dock. Opens the Calendar (month view). | 512 x 512 px |
| dock-stickies.png | Stickies | Dock. Adds a sticky note to the desktop. | 512 x 512 px |
| dock-photos.png | Photos | Dock. Opens the Photos archive of work. | 512 x 512 px |
| dock-music.png | Music | Dock. Opens the Music window (your Apple Music playlist). Left out of the live Dock until a playlist link is set. | 512 x 512 px |
| dock-mail.png | Mail | Dock. Opens Contact. | 512 x 512 px |
| dock-bin.png | Bin, full | Dock. Opens the Bin of References & Ideas. Shown while it has at least one reference. | 512 x 512 px |
| dock-bin-empty.png | Bin, empty | Dock. Shown while the Bin of References & Ideas has no references. | 512 x 512 px |
| desktop-folder.png | Folder | Desktop. Used for the Publications and Photos folders. | About 296 x 240 px |
| desktop-document.png | Document | Desktop. Used for a project that has no image of its own. | About 200 x 250 px |

## Going back to the default icon

In the website editor (About and site settings > Desktop and Dock > Dock icons, or the Bin section for the Bin's full and empty images), click Remove on an icon and save. The Dock then shows the built-in default for that slot, the dock-<key>.png file in this folder listed above. Your uploaded file stays in the media library, so you can choose it again later.

## What a new image must be

- A PNG file.
- A transparent background.
- Dock icons must be square. 512 x 512 px is best. The smallest allowed is 256 x 256 px.
- desktop-folder.png and desktop-document.png: either the shape of the icon itself (about 296 x 240 and 200 x 250 px) or a square 512 x 512 px canvas exported from macOS. Both display correctly.
- No bigger than 1 MB for each file. The website shows a small copy, so the size of the original does not slow the page.
- sRGB colour. This is the normal setting when you export for the web.
- The exact file name from the table above, all in lower case. A different name will not be used by the website.

## Where to replace icons: staging only

**Never change these icons on the live website. Its editor (zafranzakaria.com/admin) saves to main, and main is the live website.**

Use the staging editor (recommended, below) or GitHub (alternative). Both save only to the desktop-redesign branch, which the staging preview is built from.

## How to replace an icon in the staging editor (recommended)

1. Open https://zafran-desktop-staging.pages.dev/admin/ and sign in with GitHub.
2. Check that the editor's title ends in "(staging)". If it does not, stop: you are in the live editor.
3. Open About and site settings, then Desktop and Dock.
4. Under Dock icons, open the slot you want to change (for example Notes). For the folder or document icon, use the two fields below the Dock icons.
5. Click Replace, choose your image, then Save.
6. The staging preview rebuilds by itself after a few minutes. Reload it to see the new icon.

The file name does not matter here: the editor records which file each slot uses. It may save the image as WebP, keeping the transparent background. Each slot is separate, so replacing one icon leaves every other icon as it is. To undo, Replace again with the previous image.

## How to replace an icon on GitHub (alternative)

**Never upload these icons to the main branch. Main is the live website.**

1. Go to github.com/zafranzak98/zafranzak98.github.io and sign in.
2. Find the branch selector. It is the button above the list of files, at the top left. It normally says main.
3. Click it and choose desktop-redesign. Check that it now says desktop-redesign. Check this again before every upload.
4. Open the folder called public, then media, then desktop, then dock.
5. Click Add file, then Upload files.
6. Drag in your new image or images. Each one must have the exact file name from the table. A file with the same name replaces the old one.
7. At the bottom of the page, choose "Commit directly to the desktop-redesign branch".
8. Click Commit changes.

### Looking at an uploaded image

Open the dock folder on the desktop-redesign branch and click the file name. GitHub shows the image.

### Undoing a change

- Open the file and click History. This lists every version of the file. Open an older version and download it, then upload it again using the steps above.
- Or simply upload your previous image again with the same file name.

## Checking the status

Each time the website is built, it prints an "Icon inventory". It shows which icons are still placeholders, which have been replaced and any problems, such as a wrong size or a wrong file name. Claude reports the inventory to you after each change.

## Inventory checklist

| Slot | File | Source (Zafran's choice) | Status |
| --- | --- | --- | --- |
| Publications | dock-publications.png | Around Sketch, 49 Apple App Icons | Placeholder |
| All projects | dock-all-projects.png | Around Sketch, 49 Apple App Icons | Placeholder |
| CV | dock-cv.png | Around Sketch, 49 Apple App Icons | Placeholder |
| Error | dock-error.png | Around Sketch, 49 Apple App Icons | Placeholder |
| Notes | dock-notes.png | Around Sketch, 49 Apple App Icons | Placeholder |
| Photos | dock-photos.png | Around Sketch, 49 Apple App Icons | Placeholder |
| Music | dock-music.png | Drawn by Claude as a stand-in (11 Dec 2026); replace with your own Music icon | Placeholder |
| Calendar | dock-calendar.png | Around Sketch, 49 Apple App Icons | Placeholder |
| Stickies | dock-stickies.png | Around Sketch, 49 Apple App Icons, or sourced separately | Placeholder |
| Mail | dock-mail.png | Around Sketch, 49 Apple App Icons | Placeholder |
| Bin (full) | dock-bin.png | Sourced separately by Zafran (Trash, full) | Placeholder |
| Bin (empty) | dock-bin-empty.png | Sourced separately by Zafran (Trash, empty) | Placeholder |
| Desktop folder | desktop-folder.png | Around Sketch, or sourced separately | Placeholder |
| Desktop document | desktop-document.png | Around Sketch, or sourced separately | Placeholder |

## Sources and licence notes

Zafran chooses and sources the artwork. Every icon is an ordinary image file in this folder, served by the website itself; nothing is loaded from another site.

| Artwork | Source | Licence note |
| --- | --- | --- |
| Around Sketch, 49 Apple App Icons | aroundsketch.com, via Freebie Supply | The pack's README says it is free to download and use for personal projects. It names no other licence. Icons that recreate Apple's own app icons remain Apple's designs. |
| Trash icons | Sourced by Zafran (add the link here when uploaded) | To be recorded when uploaded. |

Icons replaced in the website editor are saved as WebP (the editor converts every uploaded image); the transparent background is kept and the website shows them the same way. Icons uploaded on GitHub stay PNG.

## Contacts assets (Contacts window)

The Contacts window has four optional pictures of its own: an Email icon, an Instagram icon, a LinkedIn icon and a profile photograph. They are not in this folder and are not uploaded through GitHub. They are managed in the website editor, under About and site settings > Desktop and Dock > Contacts assets, and saved in public/media/desktop/contacts/.

- **Each slot is separate.** Upload, Replace or Remove one and the others stay as they are.
- **Icons:** a square PNG with a transparent background, at least 256 x 256 px (512 x 512 px is best). All three are shown at the same size. The editor may turn the upload into a WebP file; the transparent background is kept.
- **Photograph:** JPG, PNG or WebP, ideally square and at least 400 x 400 px, with the face near the centre. It is cropped to the circle automatically and never stretched.
- **Empty slots:** until something is uploaded, the window keeps its built-in drawn icons and the first letter of the name in a grey circle.
- **Checking:** each build prints a "Contacts assets" table after the icon inventory, showing what is uploaded and any warnings (not square, no transparent background, too small). Warnings never stop the build.
- **Staging only:** use the editor of the staging (preview) build. A staging build's editor saves to the branch it was built from, such as desktop-redesign, and its title ends in "(staging)". The editor on the live website saves to main, which publishes to the live website.

## Previewing the whole website

The staging preview is https://zafran-desktop-staging.pages.dev. It is rebuilt from desktop-redesign after every saved change, and nothing on it reaches the live website. See also the Preview section of docs/desktop.md.
