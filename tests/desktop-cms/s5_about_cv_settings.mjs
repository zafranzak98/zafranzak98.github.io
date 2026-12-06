// Test S5 (automated part): About, Site settings (CV) and Desktop and Dock, edited in Sveltia, update
// the desktop windows, each change in its own place only. Includes the Contacts assets (photo and the
// Email, Instagram and LinkedIn icons): they appear in the built Contacts window, and when they are
// removed again the window falls back to the initial and its drawn icons. No code change.
//
// Run from the repository folder:  node tests/desktop-cms/s5_about_cv_settings.mjs
//
// Same method as s1_new_project.mjs (see harness.mjs): a temporary copy, deleted at the end.
// Three preview builds: as it is, edited, and with the Contacts assets removed again.
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parse, stringify } from 'yaml'
import { build, builtJs, check, run, withSite } from './harness.mjs'

const NEW = {
  intro: 'An intro changed by the S5 test.',
  role: 'S5 Test Role',
  cv: '/files/s5-test-cv.pdf',
  dockIcon: '/media/desktop/dock/s5-dock-cv.png',
  dockLabel: 'S5 Pictures',
  folderIcon: '/media/desktop/dock/s5-folder.png',
  wallDesktop: '/media/desktop/s5-wall-desktop.webp',
  wallPhone: '/media/desktop/s5-wall-phone.webp',
  interest: 'S5 test interest',
  errorText: 'An error message changed by the S5 test.',
  reference: { image: '/media/desktop/references/s5-reference.webp', alt: 'S5 test reference description', title: 'S5 test reference', type: 'Design: Typography', by: 'S5 Studio' },
  photo: { image: '/media/desktop/s5-photo.webp', alt: 'S5 test photo description' },
}
const CONTACT = {
  photo: '/media/desktop/contacts/s5-photo.png',
  email_icon: '/media/desktop/contacts/s5-email.png',
  instagram_icon: '/media/desktop/contacts/s5-instagram.png',
  linkedin_icon: '/media/desktop/contacts/s5-linkedin.png',
}

// Everything the windows read from the settings, to compare one state with another.
const snapshot = ({ desktop, site }) => ({ dock: desktop.dockItems(), settings: desktop.desktopSettings(), cv: site.cvUrl, folders: desktop.desktopIcons().filter((i) => i.kind === 'folder') })

// Checks the Contacts window falls back: the first letter in a circle and the drawn icons.
function checkFallback(render, ContactBody, js) {
  const html = render(ContactBody)
  check(/class="contacts-avatar" aria-hidden="true">Z</.test(html), 'Contacts window: no photo, the initial "Z" in a circle instead')
  check(['email', 'instagram', 'linkedin'].every((k) => html.includes(`contacts-icon contacts-icon-${k}`)) && !html.includes('contacts-icon-image'), 'Contacts window: the drawn Email, Instagram and LinkedIn icons')
  check(Object.values(CONTACT).every((p) => !html.includes(p) && !js.includes(p)), 'Contacts window: none of the removed images is used')
}

await run('S5', async (tmp) => {
  const path = (p) => join(tmp, 'public', p)
  const desktopFile = join(tmp, 'content/desktop.yml')
  const originalDesktop = readFileSync(desktopFile, 'utf8')

  // Start from no Contacts uploads (Zafran has his own in the real content), so the fallback is always checked.
  {
    const start = parse(originalDesktop)
    for (const k of Object.keys(CONTACT)) if (start.contact) delete start.contact[k]
    writeFileSync(desktopFile, stringify(start))
  }

  console.log('\n-- 1. Without Contacts uploads')
  build(tmp, 'preview')
  const before = await withSite(tmp, 'preview', async (s) => {
    const { ContactBody } = await s.load('/src/components/desktop/window-bodies.tsx')
    checkFallback(s.render, ContactBody, builtJs(tmp))
    return snapshot(s)
  })

  console.log('\n-- 2. Edit About, the CV, Desktop and Dock, and the Contacts assets')
  // Uploads, as the editor would put them in the repository.
  mkdirSync(path('/media/desktop/contacts'), { recursive: true })
  copyFileSync(path('/files/zafran-zakaria-cv.pdf'), path(NEW.cv))
  copyFileSync(path('/media/desktop/dock/dock-cv.png'), path(NEW.dockIcon))
  copyFileSync(path('/media/desktop/dock/desktop-folder.png'), path(NEW.folderIcon))
  copyFileSync(path('/media/desktop/wallpaper-desktop.webp'), path(NEW.wallDesktop))
  copyFileSync(path('/media/desktop/wallpaper-phone.webp'), path(NEW.wallPhone))
  copyFileSync(path('/media/desktop/wallpaper-phone.webp'), path(NEW.photo.image))
  mkdirSync(path('/media/desktop/references'), { recursive: true })
  copyFileSync(path('/media/desktop/wallpaper-phone.webp'), path(NEW.reference.image))
  copyFileSync(path('/media/desktop/dock/dock-notes.png'), path(CONTACT.photo))
  copyFileSync(path('/media/desktop/dock/dock-mail.png'), path(CONTACT.email_icon))
  copyFileSync(path('/media/desktop/dock/dock-error.png'), path(CONTACT.instagram_icon))
  copyFileSync(path('/media/desktop/dock/dock-publications.png'), path(CONTACT.linkedin_icon))

  // About: the intro and the first experience line.
  const aboutFile = join(tmp, 'content/about.md')
  const aboutText = readFileSync(aboutFile, 'utf8')
  const oldIntro = aboutText.match(/^intro: (.*)$/m)[1]
  const oldRole = aboutText.match(/^experience:\n {2}- years: .*\n {4}role: (.*)$/m)[1]
  writeFileSync(aboutFile, aboutText.replace(/^intro: .*$/m, `intro: ${NEW.intro}`).replace(/^(experience:\n {2}- years: .*\n {4}role: ).*$/m, `$1${NEW.role}`))
  // Site settings: a new CV.
  const siteFile = join(tmp, 'content/site.yml')
  const oldCv = parse(readFileSync(siteFile, 'utf8')).cv
  writeFileSync(siteFile, readFileSync(siteFile, 'utf8').replace(/^cv: .*$/m, `cv: ${NEW.cv}`))
  // Desktop and Dock: one Dock icon, one Dock label, the folder icon, the wallpapers, one interest,
  // the error message, the Bin text, a photo, and the Contacts assets.
  const d = parse(originalDesktop)
  const oldInterest = d.interests[0]
  d.dock.find((i) => i.key === 'cv').icon = NEW.dockIcon
  d.dock.find((i) => i.key === 'photos').label = NEW.dockLabel
  d.photos_icon = NEW.folderIcon
  d.wallpaper.desktop = NEW.wallDesktop
  d.wallpaper.phone = NEW.wallPhone
  d.interests[0] = NEW.interest
  d.error.text = NEW.errorText
  d.references = [NEW.reference]
  d.photos = [NEW.photo]
  d.contact = { ...d.contact, ...CONTACT }
  writeFileSync(desktopFile, stringify(d))

  build(tmp, 'preview')
  const js = builtJs(tmp)
  const index = readFileSync(join(tmp, 'dist/index.html'), 'utf8')
  // One preload tag per wallpaper; its attributes (srcset, sizes) may sit between href and media.
  const preload = (href, media) => (index.match(/<link [^>]*rel="preload"[^>]*>/g) ?? []).some((t) => t.includes(`href="${href}"`) && t.includes(`media="${media}"`))
  check(preload(NEW.wallDesktop, '(min-width: 600px)') && preload(NEW.wallPhone, '(max-width: 599px)'), 'the homepage loads the new computer and phone wallpapers')
  const published = [NEW.cv, NEW.dockIcon, NEW.folderIcon, NEW.wallDesktop, NEW.wallPhone, NEW.photo.image, NEW.reference.image, ...Object.values(CONTACT)]
  check(published.every((p) => existsSync(join(tmp, 'dist', p))), 'every new upload is published in dist/')
  check(!existsSync(join(tmp, 'dist', oldCv)), `the old CV (${oldCv}) is no longer published`)

  await withSite(tmp, 'preview', async (s) => {
    const { render } = s
    const { NotesBody, PhotosBody, ErrorBody, ReferencesBody, ContactBody } = await s.load('/src/components/desktop/window-bodies.tsx')
    const after = snapshot(s)

    // About and CV, in the Notes window.
    const aboutTab = render(NotesBody, { start: 'about' })
    check(aboutTab.includes(NEW.intro) && !aboutTab.includes(oldIntro.replace(/\*\*/g, '').slice(0, 30)), 'Notes (About me) shows the new intro, not the old one')
    const cvTab = render(NotesBody, { start: 'cv' })
    check(cvTab.includes(`<b>${NEW.role}</b>`) && !cvTab.includes(`<b>${oldRole}</b>`), 'Notes (CV) shows the new experience line, not the old one')
    check(after.cv === NEW.cv && cvTab.includes(`href="${NEW.cv}"`) && !cvTab.includes(oldCv), 'the CV link opens the new file')
    const interestsTab = render(NotesBody, { start: 'interests' })
    check(interestsTab.includes(NEW.interest) && !interestsTab.includes(`>${oldInterest}<`), 'Notes (Interests) shows the new interest')

    // Desktop and Dock: each change, and only that one.
    const expectDock = before.dock.map((i) => (i.key === 'cv' ? { ...i, icon: NEW.dockIcon } : i.key === 'photos' ? { ...i, label: NEW.dockLabel } : i))
    check(JSON.stringify(after.dock) === JSON.stringify(expectDock), 'the Dock: only the CV icon and the Photos label changed; order and dividers the same')
    const expectSettings = {
      ...before.settings,
      wallpaper: { ...before.settings.wallpaper, desktop: NEW.wallDesktop, phone: NEW.wallPhone },
      photos: [NEW.photo],
      interests: [NEW.interest, ...before.settings.interests.slice(1)],
      error: { ...before.settings.error, text: NEW.errorText },
      references: [NEW.reference],
      contact: { ...before.settings.contact, emailIcon: CONTACT.email_icon, instagramIcon: CONTACT.instagram_icon, linkedinIcon: CONTACT.linkedin_icon, photo: CONTACT.photo },
    }
    check(JSON.stringify(after.settings) === JSON.stringify(expectSettings), 'the desktop settings: only the edited ones changed')
    check(after.folders.length === 2 && after.folders.find((f) => f.id === 'photos')?.image === NEW.folderIcon, 'the Photos folder uses its new desktop icon')
    check(after.folders.find((f) => f.id === 'publications')?.image === before.dock.find((i) => i.key === 'publications')?.icon, 'the Publications folder still shows its Dock icon (no desktop icon of its own)')
    const err = render(ErrorBody, { onClose: () => {} })
    check(err.includes(NEW.errorText) && err.includes(before.settings.error.button), 'the error window shows the new message, with its button unchanged')
    const refs = render(ReferencesBody, {})
    check(refs.includes(NEW.reference.title) && refs.includes(NEW.reference.by) && refs.includes(`src="${NEW.reference.image}"`) && refs.includes('Typography'), 'the Bin of References & Ideas shows the new reference under Design, Typography')
    const photos = render(PhotosBody, {})
    check(photos.includes(`src="${NEW.photo.image}"`) && photos.includes(`aria-label="${NEW.photo.alt}"`), 'the Photos window shows the new photo, named by its description (the thumbnail button reads it out)')
    check([NEW.dockLabel, NEW.errorText, NEW.reference.title, NEW.interest, NEW.intro, NEW.role, NEW.photo.alt, ...published].every((t) => js.includes(t)), 'the built website contains every change')

    // Contacts assets, in the Contacts window.
    const contact = render(ContactBody)
    check(contact.includes('contacts-avatar-photo') && contact.includes(`src="${CONTACT.photo}"`) && !/class="contacts-avatar" aria-hidden="true">/.test(contact), 'Contacts window: the photo instead of the initial')
    for (const k of ['email', 'instagram', 'linkedin'])
      check(contact.includes(`src="${CONTACT[`${k}_icon`]}"`) && !contact.includes(`contacts-icon-${k}"`), `Contacts window: the ${k} icon image instead of the drawn icon`)
    check(contact.includes(before.settings.contact.descriptor ?? ''), 'Contacts window: the descriptor is unchanged')
  })

  console.log('\n-- 3. Remove the Contacts assets again')
  const removed = parse(readFileSync(desktopFile, 'utf8'))
  for (const k of Object.keys(CONTACT)) delete removed.contact[k]
  writeFileSync(desktopFile, stringify(removed))
  build(tmp, 'preview')
  const js3 = builtJs(tmp)
  check(Object.values(CONTACT).every((p) => !existsSync(join(tmp, 'dist', p))), 'the removed images are no longer published (they stay in the repository)')
  await withSite(tmp, 'preview', async (s) => {
    const { ContactBody } = await s.load('/src/components/desktop/window-bodies.tsx')
    checkFallback(s.render, ContactBody, js3)
    check(s.render(ContactBody).includes(before.settings.contact.descriptor ?? ''), 'Contacts window: the descriptor is still shown')
    check(s.desktop.desktopSettings().references[0]?.title === NEW.reference.title, 'the other settings keep their edits')
  })
})
