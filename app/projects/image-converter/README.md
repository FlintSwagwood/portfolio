# Project 02 · Image converter

Copy the entire `image-converter` folder into your portfolio's `app/projects` directory.
The page should end up at `app/projects/image-converter/page.tsx`. Keep the CSS and TypeScript files beside it.
Your existing Next.js App Router project supplies all dependencies.

## Check it locally

Run `npm run dev` from the portfolio root. Open the local address printed in the terminal and add `/projects/image-converter`.

1. Choose **Try a sample image**. Select WebP or JPG. Set width to 800 and check that the height reads 500.
2. Drag the centre handle to compare. Adjust quality and download the file. Open it to check the dimensions and format.
3. Try a transparent PNG. Exporting to JPG uses the background colour you select. PNG and WebP preserve transparency.
4. Use **Reset** to restore the original dimensions. Try an invalid width and confirm downloading is disabled.

The converter runs on the visitor's device. It processes one still image at a time, up to 25 MB, 24 megapixels and 8,192 pixels per side. It only downsizes. Export uses the browser's canvas encoder, so quality and file sizes can vary. WebP export is disabled if unsupported. The app does not copy original EXIF or other embedded file metadata.

## Optional homepage link

Once the route works, open `app/page.tsx`. Replace only the Project 02 placeholder article with the following block. Keep the existing Project 01 card and surrounding grid.

```tsx
<article className="rounded-2xl border border-neutral-800 bg-neutral-900 p-8">
  <p className="text-sm text-neutral-500">Project 02</p>
  <h3 className="mt-3 text-2xl font-semibold">Image Converter</h3>
  <p className="mt-4 text-neutral-400">
    Convert, resize and compress PNG, JPEG and WebP images. Compare the
    results before downloading, all in your browser.
  </p>
  <p className="mt-4 text-sm text-neutral-500">
    Next.js · React · TypeScript · Canvas
  </p>
  <a
    href="/projects/image-converter"
    className="mt-6 inline-flex rounded-lg border border-neutral-700 px-5 py-3 font-medium text-neutral-100 transition hover:border-neutral-500 hover:bg-neutral-800"
  >
    Open Image Converter →
  </a>
</article>
```

Check the link locally and run `npm run build` before committing. No changes to the monitoring API or Ubuntu services are required.
