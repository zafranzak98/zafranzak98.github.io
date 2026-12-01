# Font library files

The font files added in the visual editor (Fonts), one folder per font: `content/fonts/<font id>/`.
Their details (name, weights, licence, source) are in `content/typography.yml`.

These originals are never published as they are. The build publishes only the fonts the website
uses, converted to WOFF2 and trimmed to Latin characters (see `scripts/fonts.ts`). Keeping them here,
outside `public/media`, means the website editor (/admin) never lists or deletes them.
