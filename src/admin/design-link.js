// Adds two links to the website editor (/admin): "Visual editor" (/admin/design) and
// "Publication PDFs" (/admin/books, the private PDF uploader), each a button in its top bar on
// computers and a link on its Menu page on phones, opening in a new tab.
// Loaded after Sveltia, from the site itself (the page's security policy allows nothing else).
;(function add(tries) {
  if (window.CMS && typeof window.CMS.registerCustomPage === 'function') {
    window.CMS.registerCustomPage({ id: 'design', label: 'Visual editor', url: '/admin/design/', newTab: true })
    window.CMS.registerCustomPage({ id: 'books', label: 'Publication PDFs', url: '/admin/books/', newTab: true })
    window.CMS.registerCustomPage({ id: 'upload-large-pdf', label: 'Upload a large PDF (over 30 MB)', url: '/admin/upload/', newTab: true })
  } else if (tries < 100) setTimeout(() => add(tries + 1), 100)
})(0)
