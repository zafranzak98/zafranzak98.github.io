# Desktop and Dock icons

This folder holds the icon images for the desktop version of the website. There is one image for each icon in the Dock, and two for icons on the desktop itself.

Replacing a file changes only that one icon. The desktop layout, the order of the Dock and everything else on the website stay exactly as they are.

## What each file is

| File name | What it is | Where it appears | Recommended size |
| --- | --- | --- | --- |
| dock-publications.png | Publications | Dock. Opens the Publications flipbook. | 512 x 512 px |
| dock-all-projects.png | All projects | Dock. Opens the list of all projects. | 512 x 512 px |
| dock-cv.png | CV | Dock. Opens the CV in Notes. | 512 x 512 px |
| dock-error.png | Error | Dock. Opens the joke error message. | 512 x 512 px |
| dock-notes.png | Notes | Dock. Opens Notes (About me, CV and Interests). | 512 x 512 px |
| dock-photos.png | Photos | Dock. Opens the Photos gallery. | 512 x 512 px |
| dock-instagram.png | Instagram | Dock. Opens the Instagram profile. | 512 x 512 px |
| dock-linkedin.png | LinkedIn | Dock. Opens the LinkedIn profile. Its place in the Dock is still to be confirmed. | 512 x 512 px |
| dock-mail.png | Mail | Dock. Opens Contact. | 512 x 512 px |
| dock-bin.png | Bin, full | Dock. Opens the Bin. Shown while the Bin has files in it. | 512 x 512 px |
| dock-bin-empty.png | Bin, empty | Dock. Shown after a visitor empties the Bin. | 512 x 512 px |
| desktop-folder.png | Folder | Desktop. Used for the Publications and Photos folders. | About 296 x 240 px |
| desktop-document.png | Document | Desktop. Used for a project that has no image of its own. | About 200 x 250 px |

## What a new image must be

- A PNG file.
- A transparent background.
- Dock icons must be square. 512 x 512 px is best. The smallest allowed is 256 x 256 px.
- desktop-folder.png should be about 296 x 240 px. A larger image is fine if it keeps the same proportions.
- desktop-document.png should be about 200 x 250 px. A larger image is fine if it keeps the same proportions.
- No bigger than 300 KB for each file.
- sRGB colour. This is the normal setting when you export for the web.
- The exact file name from the table above, all in lower case. A different name will not be used by the website.

## How to replace an icon on GitHub

**Never upload these icons to the main branch. Main is the live website.**

**Never use the website editors (/admin or the visual editor) for these icons. Both save to main and publish to the live website.**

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

| Slot | File | Planned artwork (Zafran's choice) | Status |
| --- | --- | --- | --- |
| Publications | dock-publications.png | From the Around Sketch Apple App Icons collection (Zafran's choice), where it has a matching icon | Placeholder |
| All projects | dock-all-projects.png | From the Around Sketch Apple App Icons collection (Zafran's choice), where it has a matching icon | Placeholder |
| CV | dock-cv.png | From the Around Sketch Apple App Icons collection (Zafran's choice), where it has a matching icon | Placeholder |
| Error | dock-error.png | From the Around Sketch Apple App Icons collection (Zafran's choice), where it has a matching icon | Placeholder |
| Notes | dock-notes.png | From the Around Sketch Apple App Icons collection (Zafran's choice), where it has a matching icon | Placeholder |
| Photos | dock-photos.png | From the Around Sketch Apple App Icons collection (Zafran's choice), where it has a matching icon | Placeholder |
| Instagram | dock-instagram.png | Instagram icon | Placeholder |
| LinkedIn | dock-linkedin.png | LinkedIn icon | Placeholder |
| Mail | dock-mail.png | From the Around Sketch Apple App Icons collection (Zafran's choice), where it has a matching icon | Placeholder |
| Bin (full) | dock-bin.png | Trash icon (full) | Placeholder |
| Bin (empty) | dock-bin-empty.png | Trash icon (empty) | Placeholder |
| Desktop folder | desktop-folder.png | To be chosen | Placeholder |
| Desktop document | desktop-document.png | To be chosen | Placeholder |

Licensing for the planned artwork is recorded separately in the Portfolio Progress Tracker; nothing here makes it cleared for the live site.

## Previewing the whole website

See the Preview section of docs/desktop.md (the preview route is still to be decided).
