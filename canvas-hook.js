// Runs in the page's own world. Sheets and Docs paint pictures into the same
// canvas as text, where CSS cannot reach them, so flip each one as it is drawn;
// the page-wide filter then flips it back to its original colors.
(() => {
  // Opaque canvases get subpixel (ClearType) text, whose red and blue edges keep
  // their hue through the page filter and tint the text pink. A canvas with alpha
  // gets grayscale text. This is fixed at creation, so do it even while dark is off.
  const getContext = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, options, ...rest) {
    if (type === '2d' && options?.alpha === false) options = { ...options, alpha: true };
    return getContext.call(this, type, options, ...rest);
  };

  const proto = CanvasRenderingContext2D.prototype;
  const drawImage = proto.drawImage;
  const MIN_SIZE = 24; // CSS px; smaller images are UI icons that should follow the theme

  function isPicture(source) {
    if (source instanceof HTMLImageElement) {
      return !/^https:\/\/(?:www|ssl)\.gstatic\.com\//.test(source.currentSrc || source.src);
    }
    return source instanceof ImageBitmap || source instanceof HTMLVideoElement;
  }

  function drawnSize(ctx, args) {
    const [source] = args;
    const width = args.length >= 9 ? args[7] : args.length >= 5 ? args[3] : source.videoWidth || source.width;
    const height = args.length >= 9 ? args[8] : args.length >= 5 ? args[4] : source.videoHeight || source.height;
    const m = ctx.getTransform();
    const dpr = window.devicePixelRatio || 1;
    return Math.min(
      (Math.abs(width) * Math.hypot(m.a, m.b)) / dpr,
      (Math.abs(height) * Math.hypot(m.c, m.d)) / dpr
    );
  }

  proto.drawImage = function (...args) {
    // Detached canvases may be used for export or copy; leave their pixels alone.
    const flip =
      document.documentElement.classList.contains('wsd-on') &&
      this.canvas.isConnected &&
      this.filter === 'none' &&
      isPicture(args[0]) &&
      drawnSize(this, args) >= MIN_SIZE;
    if (!flip) return drawImage.apply(this, args);

    this.filter = 'url(#wsd-image)';
    try {
      return drawImage.apply(this, args);
    } finally {
      this.filter = 'none';
    }
  };
})();
