const asyncWrapper = require('../../middleware/asyncWrapper');
const loadConfig = require('../../utils/loadConfig');

const DEFAULT_BACKGROUND = '#242B33';

// Same formats as theme colors in validation/themes.js
const HEX_COLOR = /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;

// The default theme is saved as PAB - primary;accent;background
const getBackground = (theme) => {
  const background = String(theme || '').split(';')[2];

  return HEX_COLOR.test(background) ? background : DEFAULT_BACKGROUND;
};

// @desc      Get web app manifest, used by browsers to install Flame as an app
// @route     GET /manifest.webmanifest
// @access    Public
const getManifest = asyncWrapper(async (req, res, next) => {
  const { customTitle, defaultTheme } = await loadConfig();
  const name = String(customTitle || '').trim() || 'Flame';
  const background = getBackground(defaultTheme);

  // The title and theme can change at any time
  res.set('Cache-Control', 'no-cache');
  res.type('application/manifest+json').send(
    JSON.stringify({
      id: '/',
      name,
      short_name: name,
      start_url: '/',
      scope: '/',
      display: 'standalone',
      background_color: background,
      theme_color: background,
      icons: [
        {
          src: '/icons/icon-192.png',
          sizes: '192x192',
          type: 'image/png',
          purpose: 'any',
        },
        {
          src: '/icons/icon-512.png',
          sizes: '512x512',
          type: 'image/png',
          purpose: 'any',
        },
        {
          src: '/icons/icon-maskable-512.png',
          sizes: '512x512',
          type: 'image/png',
          purpose: 'maskable',
        },
      ],
    })
  );
});

module.exports = getManifest;
