// Adds "Upload a large PDF (over 30 MB)" to the Publication PDF uploader (/admin/books/): a button in its top bar on
// computers and a link on its Menu page on phones. It opens the private repository's release
// "Publications" ready to edit, where a PDF of any size up to 2 GiB is dropped in. The uploader
// itself saves through GitHub's API, which refuses saves over 45 MB (a PDF of about 30 MB), and
// every book is larger than that. Loaded after Sveltia, from the site itself.
;(function add(tries) {
  if (window.CMS && typeof window.CMS.registerCustomPage === 'function') {
    window.CMS.registerCustomPage({
      id: 'large-pdfs',
      label: 'Upload a large PDF (over 30 MB)',
      url: 'https://github.com/zafranzak98/portfolio-publications/releases/edit/publications',
      newTab: true,
    })
    // The direct uploader (/admin/upload/): any size up to 1 GB, from this site, no GitHub page.
    window.CMS.registerCustomPage({ id: 'upload-large-pdf', label: 'Upload a large PDF', url: '/admin/upload/' })
  } else if (tries < 100) setTimeout(() => add(tries + 1), 100)
})(0)
