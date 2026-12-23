// Demo photos shown in the reel. All CC0 from Wikimedia Commons; sources in CREDITS.md.
window.SILL_DEMOS = [['living-room', 'Living room'], ['dog', 'Yawning dog'], ['cat', 'Cat by the window']]
  .map(([f, label]) => ({ src: `/photos/${f}.jpg`, thumb: `/photos/thumb/${f}.jpg`, label }));
