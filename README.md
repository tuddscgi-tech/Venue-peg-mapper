# Fishing Venue Mapper — Build 0.4.5

## Stabilisation changes
- Retained the fish-stock card layout fix: Remove button remains separate from fish information.
- Retained the water-and-reeds photographic backdrop behind the UI.
- Peg ZIP export now exports the peg photo as JPEG at quality 85, with the longest dimension capped at 1920 pixels.
- Exported feature polygon and depth-point coordinates are scaled consistently with the resized image.
- ZIP contains `peg.json` and `images/peg.jpg` when a photo is present. The JSON references the image file.
- Tabs remain independent. No new mapper features added.

## Upload
Upload the contents of this ZIP directly into the repository root on GitHub Pages (not the enclosing folder).

Browser testing was not performed. The JavaScript syntax and ZIP package structure were checked.
