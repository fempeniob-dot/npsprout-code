/**
 * Deleting an older website and starting a new one. Word for word from choice.html of
 * 2026-12-31_graphic-artist_ui_old-website-choice, except the lines marked below.
 */
export const START_NEW = {
  button: 'Delete it and start a new one',
  say: {
    offer: 'Your website was made in an older editor. Move it here so I can change it for you, or delete it and start a new one.',
    cannot: 'I cannot copy this website yet. Our team can look at it with you, or you can delete it and start a new one.',
    gone: 'Your old website is deleted. Shall we start the new one?',
  },
  title: 'Delete your old website and start a new one?',
  offlineBold: 'Your old website goes offline right away.',
  offlineRest: 'Visitors will not find a website until you put the new one live.',
  removed: 'Your old text, pictures, earlier versions and website settings are removed.',
  removedWithReviews: 'Your old text, pictures, patient reviews, earlier versions and website settings are removed.',
  domain: 'If you use your own domain, it is disconnected. Connect it again after you put the new website live.',
  copyKeep: 'NP Sprout keeps a safety copy for 90 days.',
  askSupport: 'Ask support',
  copyAskRest: 'if you want your website back, or if you want the copy deleted too.',
  typeDelete: 'Type DELETE to confirm',
  keep: 'Keep my website',
  confirm: 'Delete and start new',
  copyingTitle: 'Making a safety copy',
  copyingBody: 'Your website is deleted only after the copy is saved. Keep this page open.',
  failedTitle: 'Your website was not deleted',
  retry: 'Try again',
  close: 'Close',
  goneTitle: 'Your old website is deleted',
  goneKeep: 'We keep a safety copy for 90 days.',
  goneAskRest: 'if you want it back.',
  start: 'Start my new website',
  noSiteTitle: 'No website yet',
  noSiteBody: 'Your new website will show here.',

  // Existing server sentences (delete/route.ts and SETTINGS.deleteUnknown), not drawn in choice.html.
  notDeleted: 'Your website was not deleted. Nothing has changed. Try again.',
  deleteUnknown: 'We could not tell if your website was deleted. Open this page again to check.',
} as const;
