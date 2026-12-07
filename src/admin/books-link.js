// Adds two buttons to the Publication PDF uploader (/admin/books/), in its top bar on computers and on
// its Menu page on phones: "Upload a large PDF (over 30 MB)", the direct uploader (/admin/upload/),
// and "Large PDFs on GitHub (backup)", the private release "Publications" ready to edit, where a PDF
// of up to 2 GiB is dropped in by hand. This page itself saves through GitHub's API, which refuses
// saves over 45 MB (a PDF of about 30 MB). Loaded after Sveltia, from the site itself.
;(function add(tries) {
  if (window.CMS && typeof window.CMS.registerCustomPage === 'function') {
    window.CMS.registerCustomPage({
      id: 'large-pdfs',
      label: 'Large PDFs on GitHub (backup)',
      url: 'https://github.com/zafranzak98/portfolio-publications/releases/edit/publications',
      newTab: true,
    })
    // The direct uploader (/admin/upload/): any size up to 1 GB, from this site, no GitHub page.
    window.CMS.registerCustomPage({ id: 'upload-large-pdf', label: 'Upload a large PDF (over 30 MB)', url: '/admin/upload/' })
  } else if (tries < 100) setTimeout(() => add(tries + 1), 100)
})(0)
