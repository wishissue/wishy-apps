/* posts-ui.js (Patch 03): draws news, notices and posts. Shared by index.html and news.html.

   Calm on purpose, like the rest of the site:
   - A notice is one slim black strip with slowly running text (index.html only).
   - A blog card is the quiet, compact card from before (fixed size, centred title, a line of text, label and time), with the
     reactive banner on top: a dotted panel and a flower-shaped blob behind the post's picture. The picture is the post's first
     image, else the app's icon, else a large initial. A picture that fails falls back to the initial.
   - A note (notice or short update) is one small row: a bell (or page) icon, title, a line of text, and the logo of the place
     its link goes to (Discord, GitHub, YouTube...). Tapping it opens a small popup with the whole note and that link.
   - The notice strip on index.html stays reachable: once you scroll past it, a floating copy docks at the bottom of the screen.
   - An opened blog shows its picture once, at the top; the same picture is not repeated in the text.
   - Every blog wears its own colour theme (class bt bt-<name>): the card and the opened page share it. The post's
     `theme` field picks one; otherwise it comes from the post number, so neighbouring blogs never look alike.

   Needs the icon sprite of the page (notifications, arrow_back, arrow_forward, close, chevron_left, chevron_right, open_in_new).
   Plain ES5 on purpose, like the rest of the site, so older phones keep working. */
(function () {
  'use strict';

  var TICKER_SPEED = 70;    /* px per second: slow enough to read */
  var DRIFT_SPEED = 0.026;  /* px per millisecond, about 26px a second */
  var MS = { open: 'open_in_new', close: 'close', back: 'arrow_back', next: 'arrow_forward' };
  /* Material Symbols Rounded paths drawn inline, so they never depend on the page's sprite */
  var ICON = {
    campaign: '<svg class="mi" viewBox="0 -960 960 960" aria-hidden="true"><path d="M850-450h-90q-12.75 0-21.37-8.68-8.63-8.67-8.63-21.5 0-12.82 8.63-21.32 8.62-8.5 21.37-8.5h90q12.75 0 21.38 8.68 8.62 8.67 8.62 21.5 0 12.82-8.62 21.32-8.63 8.5-21.38 8.5ZM677-274q8-10 19.83-12 11.82-2 22.17 6l73 54q10 8 12 19.83 2 11.82-6 22.17-8 10-19.83 12-11.82 2-22.17-6l-73-54q-10-8-12-19.83-2-11.82 6-22.17Zm115-460-70 53q-10.35 8-22.17 6Q688-677 680-687q-8-10-6-22t12-20l70-53q10.35-8 22.17-6Q790-786 798-776q8 10 6 22t-12 20ZM210-360h-70q-24.75 0-42.37-17.63Q80-395.25 80-420v-120q0-24.75 17.63-42.38Q115.25-600 140-600h180l155-93q15-9 30-.06 15 8.93 15 26.06v374q0 17.13-15 26.06-15 8.94-30-.06l-155-93h-50v130q0 12.75-8.68 21.37-8.67 8.63-21.5 8.63-12.82 0-21.32-8.63-8.5-8.62-8.5-21.37v-130Zm350 14v-268q27 24 43.5 58.5T620-480q0 41-16.5 75.5T560-346Z"/></svg>',
    article: '<svg class="mi" viewBox="0 -960 960 960" aria-hidden="true"><path d="M180-120q-24 0-42-18t-18-42v-600q0-24 18-42t42-18h600q24 0 42 18t18 42v600q0 24-18 42t-42 18H180Zm127-159h215q12.75 0 21.38-8.68 8.62-8.67 8.62-21.5 0-12.82-8.62-21.32-8.63-8.5-21.38-8.5H307q-12.75 0-21.37 8.68-8.63 8.67-8.63 21.5 0 12.82 8.63 21.32 8.62 8.5 21.37 8.5Zm0-171h346q12.75 0 21.38-8.68 8.62-8.67 8.62-21.5 0-12.82-8.62-21.32-8.63-8.5-21.38-8.5H307q-12.75 0-21.37 8.68-8.63 8.67-8.63 21.5 0 12.82 8.63 21.32 8.62 8.5 21.37 8.5Zm0-171h346q12.75 0 21.38-8.68 8.62-8.67 8.62-21.5 0-12.82-8.62-21.32-8.63-8.5-21.38-8.5H307q-12.75 0-21.37 8.68-8.63 8.67-8.63 21.5 0 12.82 8.63 21.32 8.62 8.5 21.37 8.5Z"/></svg>',
    go: '<svg class="mi" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17L17 7M8.5 7H17v8.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  };
  ICON.bell = '<svg class="mi" viewBox="0 -960 960 960" aria-hidden="true"><path d="M190-200q-13 0-21.5-8.5T160-230q0-13 8.5-21.5T190-260h50v-304q0-84 49.5-150.5T420-798v-22q0-25 17.5-42.5T480-880q25 0 42.5 17.5T540-820v22q81 17 130.5 83.5T720-564v304h50q13 0 21.5 8.5T800-230q0 13-8.5 21.5T770-200H190ZM480-80q-33 0-56.5-23.5T400-160h160q0 33-23.5 56.5T480-80Z"/></svg>';
  ICON.link = '<svg class="mi" viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  /* logos for the places a note can link to (paths from simple-icons, CC0). c = brand colour; empty = use the ink colour */
  var BRANDS = {
    discord: { n: 'Discord', c: '#5865F2', d: 'M20.317 4.3698a19.7913 19.7913 0 00-4.8851-1.5152.0741.0741 0 00-.0785.0371c-.211.3753-.4447.8648-.6083 1.2495-1.8447-.2762-3.68-.2762-5.4868 0-.1636-.3933-.4058-.8742-.6177-1.2495a.077.077 0 00-.0785-.037 19.7363 19.7363 0 00-4.8852 1.515.0699.0699 0 00-.0321.0277C.5334 9.0458-.319 13.5799.0992 18.0578a.0824.0824 0 00.0312.0561c2.0528 1.5076 4.0413 2.4228 5.9929 3.0294a.0777.0777 0 00.0842-.0276c.4616-.6304.8731-1.2952 1.226-1.9942a.076.076 0 00-.0416-.1057c-.6528-.2476-1.2743-.5495-1.8722-.8923a.077.077 0 01-.0076-.1277c.1258-.0943.2517-.1923.3718-.2914a.0743.0743 0 01.0776-.0105c3.9278 1.7933 8.18 1.7933 12.0614 0a.0739.0739 0 01.0785.0095c.1202.099.246.1981.3728.2924a.077.077 0 01-.0066.1276 12.2986 12.2986 0 01-1.873.8914.0766.0766 0 00-.0407.1067c.3604.698.7719 1.3628 1.225 1.9932a.076.076 0 00.0842.0286c1.961-.6067 3.9495-1.5219 6.0023-3.0294a.077.077 0 00.0313-.0552c.5004-5.177-.8382-9.6739-3.5485-13.6604a.061.061 0 00-.0312-.0286zM8.02 15.3312c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9555-2.4189 2.157-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.9555 2.4189-2.1569 2.4189zm7.9748 0c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9554-2.4189 2.1569-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.946 2.4189-2.1568 2.4189Z' },
    github: { n: 'GitHub', c: '', d: 'M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12' },
    youtube: { n: 'YouTube', c: '#FF0000', d: 'M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z' },
    x: { n: 'X', c: '', d: 'M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z' },
    telegram: { n: 'Telegram', c: '#26A5E4', d: 'M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z' },
    reddit: { n: 'Reddit', c: '#FF4500', d: 'M12 0C5.373 0 0 5.373 0 12c0 3.314 1.343 6.314 3.515 8.485l-2.286 2.286C.775 23.225 1.097 24 1.738 24H12c6.627 0 12-5.373 12-12S18.627 0 12 0Zm4.388 3.199c1.104 0 1.999.895 1.999 1.999 0 1.105-.895 2-1.999 2-.946 0-1.739-.657-1.947-1.539v.002c-1.147.162-2.032 1.15-2.032 2.341v.007c1.776.067 3.4.567 4.686 1.363.473-.363 1.064-.58 1.707-.58 1.547 0 2.802 1.254 2.802 2.802 0 1.117-.655 2.081-1.601 2.531-.088 3.256-3.637 5.876-7.997 5.876-4.361 0-7.905-2.617-7.998-5.87-.954-.447-1.614-1.415-1.614-2.538 0-1.548 1.255-2.802 2.803-2.802.645 0 1.239.218 1.712.585 1.275-.79 2.881-1.291 4.64-1.365v-.01c0-1.663 1.263-3.034 2.88-3.207.188-.911.993-1.595 1.959-1.595Zm-8.085 8.376c-.784 0-1.459.78-1.506 1.797-.047 1.016.64 1.429 1.426 1.429.786 0 1.371-.369 1.418-1.385.047-1.017-.553-1.841-1.338-1.841Zm7.406 0c-.786 0-1.385.824-1.338 1.841.047 1.017.634 1.385 1.418 1.385.785 0 1.473-.413 1.426-1.429-.046-1.017-.721-1.797-1.506-1.797Zm-3.703 4.013c-.974 0-1.907.048-2.77.135-.147.015-.241.168-.183.305.483 1.154 1.622 1.964 2.953 1.964 1.33 0 2.47-.81 2.953-1.964.057-.137-.037-.29-.184-.305-.863-.087-1.795-.135-2.769-.135Z' },
    instagram: { n: 'Instagram', c: '#E4405F', d: 'M7.0301.084c-1.2768.0602-2.1487.264-2.911.5634-.7888.3075-1.4575.72-2.1228 1.3877-.6652.6677-1.075 1.3368-1.3802 2.127-.2954.7638-.4956 1.6365-.552 2.914-.0564 1.2775-.0689 1.6882-.0626 4.947.0062 3.2586.0206 3.6671.0825 4.9473.061 1.2765.264 2.1482.5635 2.9107.308.7889.72 1.4573 1.388 2.1228.6679.6655 1.3365 1.0743 2.1285 1.38.7632.295 1.6361.4961 2.9134.552 1.2773.056 1.6884.069 4.9462.0627 3.2578-.0062 3.668-.0207 4.9478-.0814 1.28-.0607 2.147-.2652 2.9098-.5633.7889-.3086 1.4578-.72 2.1228-1.3881.665-.6682 1.0745-1.3378 1.3795-2.1284.2957-.7632.4966-1.636.552-2.9124.056-1.2809.0692-1.6898.063-4.948-.0063-3.2583-.021-3.6668-.0817-4.9465-.0607-1.2797-.264-2.1487-.5633-2.9117-.3084-.7889-.72-1.4568-1.3876-2.1228C21.2982 1.33 20.628.9208 19.8378.6165 19.074.321 18.2017.1197 16.9244.0645 15.6471.0093 15.236-.005 11.977.0014 8.718.0076 8.31.0215 7.0301.0839m.1402 21.6932c-1.17-.0509-1.8053-.2453-2.2287-.408-.5606-.216-.96-.4771-1.3819-.895-.422-.4178-.6811-.8186-.9-1.378-.1644-.4234-.3624-1.058-.4171-2.228-.0595-1.2645-.072-1.6442-.079-4.848-.007-3.2037.0053-3.583.0607-4.848.05-1.169.2456-1.805.408-2.2282.216-.5613.4762-.96.895-1.3816.4188-.4217.8184-.6814 1.3783-.9003.423-.1651 1.0575-.3614 2.227-.4171 1.2655-.06 1.6447-.072 4.848-.079 3.2033-.007 3.5835.005 4.8495.0608 1.169.0508 1.8053.2445 2.228.408.5608.216.96.4754 1.3816.895.4217.4194.6816.8176.9005 1.3787.1653.4217.3617 1.056.4169 2.2263.0602 1.2655.0739 1.645.0796 4.848.0058 3.203-.0055 3.5834-.061 4.848-.051 1.17-.245 1.8055-.408 2.2294-.216.5604-.4763.96-.8954 1.3814-.419.4215-.8181.6811-1.3783.9-.4224.1649-1.0577.3617-2.2262.4174-1.2656.0595-1.6448.072-4.8493.079-3.2045.007-3.5825-.006-4.848-.0608M16.953 5.5864A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.4424M5.8385 12.012c.0067 3.4032 2.7706 6.1557 6.173 6.1493 3.4026-.0065 6.157-2.7701 6.1506-6.1733-.0065-3.4032-2.771-6.1565-6.174-6.1498-3.403.0067-6.156 2.771-6.1496 6.1738M8 12.0077a4 4 0 1 1 4.008 3.9921A3.9996 3.9996 0 0 1 8 12.0077' },
    kofi: { n: 'Ko-fi', c: '#FF5E5B', d: 'M11.351 2.715c-2.7 0-4.986.025-6.83.26C2.078 3.285 0 5.154 0 8.61c0 3.506.182 6.13 1.585 8.493 1.584 2.701 4.233 4.182 7.662 4.182h.83c4.209 0 6.494-2.234 7.637-4a9.5 9.5 0 0 0 1.091-2.338C21.792 14.688 24 12.22 24 9.208v-.415c0-3.247-2.13-5.507-5.792-5.87-1.558-.156-2.65-.208-6.857-.208m0 1.947c4.208 0 5.09.052 6.571.182 2.624.311 4.13 1.584 4.13 4v.39c0 2.156-1.792 3.844-3.87 3.844h-.935l-.156.649c-.208 1.013-.597 1.818-1.039 2.546-.909 1.428-2.545 3.064-5.922 3.064h-.805c-2.571 0-4.831-.883-6.078-3.195-1.09-2-1.298-4.155-1.298-7.506 0-2.181.857-3.402 3.012-3.714 1.533-.233 3.559-.26 6.39-.26m6.547 2.287c-.416 0-.65.234-.65.546v2.935c0 .311.234.545.65.545 1.324 0 2.051-.754 2.051-2s-.727-2.026-2.052-2.026m-10.39.182c-1.818 0-3.013 1.48-3.013 3.142 0 1.533.858 2.857 1.949 3.897.727.701 1.87 1.429 2.649 1.896a1.47 1.47 0 0 0 1.507 0c.78-.467 1.922-1.195 2.623-1.896 1.117-1.039 1.974-2.364 1.974-3.897 0-1.662-1.247-3.142-3.039-3.142-1.065 0-1.792.545-2.338 1.298-.493-.753-1.246-1.298-2.312-1.298' },
    googleplay: { n: 'Google Play', c: '#01875F', d: 'M22.018 13.298l-3.919 2.218-3.515-3.493 3.543-3.521 3.891 2.202a1.49 1.49 0 0 1 0 2.594zM1.337.924a1.486 1.486 0 0 0-.112.568v21.017c0 .217.045.419.124.6l11.155-11.087L1.337.924zm12.207 10.065l3.258-3.238L3.45.195a1.466 1.466 0 0 0-.946-.179l11.04 10.973zm0 2.067l-11 10.933c.298.036.612-.016.906-.183l13.324-7.54-3.23-3.21z' },
    patreon: { n: 'Patreon', c: '', d: 'M22.957 7.21c-.004-3.064-2.391-5.576-5.191-6.482-3.478-1.125-8.064-.962-11.384.604C2.357 3.231 1.093 7.391 1.046 11.54c-.039 3.411.302 12.396 5.369 12.46 3.765.047 4.326-4.804 6.068-7.141 1.24-1.662 2.836-2.132 4.801-2.618 3.376-.836 5.678-3.501 5.673-7.031Z' },
    bluesky: { n: 'Bluesky', c: '#0285FF', d: 'M12 10.8c-1.087-2.114-4.046-6.053-6.798-7.995C2.566.944 1.561 1.266.902 1.565.139 1.908 0 3.08 0 3.768c0 .69.378 5.65.624 6.479.815 2.736 3.713 3.66 6.383 3.364.136-.02.275-.039.415-.056-.138.022-.276.04-.415.056-3.912.58-7.387 2.005-2.83 7.078 5.013 5.19 6.87-1.113 7.823-4.308.953 3.195 2.05 9.271 7.733 4.308 4.267-4.308 1.172-6.498-2.74-7.078a8.741 8.741 0 0 1-.415-.056c.14.017.279.036.415.056 2.67.297 5.568-.628 6.383-3.364.246-.828.624-5.79.624-6.478 0-.69-.139-1.861-.902-2.206-.659-.298-1.664-.62-4.3 1.24C16.046 4.748 13.087 8.687 12 10.8Z' }
  };
  var HOSTS = [
    [/(^|\.)(discord\.(com|gg)|discordapp\.com)$/, 'discord'], [/(^|\.)github\.(com|io)$/, 'github'],
    [/(^|\.)(youtube\.com|youtu\.be)$/, 'youtube'], [/(^|\.)(x|twitter)\.com$/, 'x'], [/(^|\.)(t\.me|telegram\.(org|me))$/, 'telegram'],
    [/(^|\.)(reddit\.com|redd\.it)$/, 'reddit'], [/(^|\.)instagram\.com$/, 'instagram'], [/(^|\.)ko-fi\.com$/, 'kofi'],
    [/^play\.google\.com$/, 'googleplay'], [/(^|\.)patreon\.com$/, 'patreon'], [/(^|\.)bsky\.(app|social)$/, 'bluesky']
  ];
  /* blog colour themes. Keep in sync with THEMES in scripts/lib/posts.js and the .bt-* rules in style.css */
  var THEMES = ['ocean', 'coral', 'sage', 'plum', 'sun', 'teal', 'rose', 'berry'];
  function themeOf(p) {
    var t = String(p && p.theme || '').toLowerCase();
    if (THEMES.indexOf(t) > -1) return t;
    return THEMES[Math.abs(p && p.id || 0) % THEMES.length];
  }
  function tcls(p) { return p && p.type === 'blog' ? 'bt bt-' + themeOf(p) : ''; }
  var reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- small helpers ---------- */
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function safe(u) { return /^https?:\/\//i.test(u || '') ? u : ''; }
  function mi(n) { return ICON[n] || '<svg class="mi" aria-hidden="true"><use href="#i-' + MS[n] + '"/></svg>'; }
  function live(p) { return !p.expires || Date.parse(p.expires) > Date.now(); }
  function label(p) { return p.type === 'notification' ? 'Notice' : p.type === 'blog' ? 'Blog' : 'Update'; }
  function ago(iso) {
    var s = (Date.now() - Date.parse(iso)) / 1000, m = s / 60, h = m / 60, d = h / 24;
    if (s < 90) return 'Just now';
    if (m < 60) return Math.round(m) + ' min ago';
    if (h < 24) return Math.round(h) + ' h ago';
    if (d < 7) return Math.round(d) + ' d ago';
    return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  }
  function mins(p) { var w = String(p.body || '').trim().split(/\s+/).length; return Math.max(1, Math.round(w / 200)); }
  function norm(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, ''); }
  function iconOf(app) { var u = app && app.iconUrl || ''; return /^https?:\/\//i.test(u) || /^data:image\//i.test(u) ? u : ''; }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function dateMono(iso) { var d = new Date(iso); return pad(d.getDate()) + ' \u00b7 ' + d.toLocaleDateString('en', { month: 'short' }).toUpperCase() + ' ' + d.getFullYear(); }
  /* where a link goes: the brand's name and logo, or the plain host name with a link icon */
  function brand(u) {
    var m = String(u || '').match(/^https?:\/\/([^\/?#:]+)/i), host = m ? m[1].toLowerCase().replace(/^www\./, '') : '', i, b;
    for (i = 0; i < HOSTS.length; i++) if (HOSTS[i][0].test(host)) { b = BRANDS[HOSTS[i][1]]; return { n: b.n, c: b.c, host: host, svg: '<svg class="mi" viewBox="0 0 24 24" aria-hidden="true"><path d="' + b.d + '"/></svg>' }; }
    return { n: host || 'Link', c: '', host: host, svg: ICON.link };
  }
  function logo(b, cls) { return '<span class="lgb' + (cls ? ' ' + cls : '') + '"' + (b.c ? ' style="background:' + b.c + ';color:#fff"' : '') + ' aria-hidden="true">' + b.svg + '</span>'; }
  function initial(p) { return esc(String(p.title || p.excerpt || '?').trim().charAt(0).toUpperCase()); }

  /* reveal on scroll: the page's own observer when there is one (index.html), otherwise a private one */
  var ownIO = null;
  function observe(el) {
    if (window.io) { window.io.observe(el); return; }
    if (!('IntersectionObserver' in window)) { el.classList.add('in'); return; }
    if (!ownIO) ownIO = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); ownIO.unobserve(e.target); } }); }, { threshold: 0.12 });
    ownIO.observe(el);
  }

  /* ---------- which app is a post about ---------- */
  function appFor(p, apps) {
    var i, a, t, m, slug = '';
    if (!apps || !apps.length) return null;
    m = String(p.link || '').match(/#\/app\/([^\/?#]+)/);
    if (m) { try { slug = decodeURIComponent(m[1]).toLowerCase(); } catch (e) { slug = m[1].toLowerCase(); } }
    if (slug) for (i = 0; i < apps.length; i++) if (apps[i].slug === slug) return apps[i];
    t = norm(p.title);
    if (t) for (i = 0; i < apps.length; i++) {
      a = apps[i];
      if (norm(a.name).length > 3 && t.indexOf(norm(a.name)) > -1) return a;
      if (String(a.slug).length > 3 && t.indexOf(norm(a.slug)) > -1) return a;
    }
    return null;
  }

  /* ---------- the banner: dotted panel, a flower-shaped blob, the picture on top ---------- */
  /* The blob is a circle pushed in and out by a few cosine "petals". A shape is just a set of petal strengths ({8: .075} is
     an eight-petal flower), so two shapes can be blended by blending their strengths. That is how it changes shape smoothly. */
  var TAU = 6.2831853;
  var SHAPES = [{ 8: 0.075 }, { 6: 0.1 }, { 4: 0.075 }, { 9: 0.065 }, { 5: 0.09 }, { 3: 0.1, 6: 0.02 }, { 12: 0.05 }, { 7: 0.08 }, {}];
  var KS = [3, 4, 5, 6, 7, 8, 9, 12];
  var HOLD = 0.45, PERIOD = 6200; /* each shape is held for 45% of its time, then it melts into the next */
  function blobD(A, B, e) {
    var d = '', N = 96, i, j, t, r, k, amp;
    for (i = 0; i < N; i++) {
      t = i / N * TAU; r = 1;
      for (j = 0; j < KS.length; j++) { k = KS[j]; amp = (A[k] || 0) * (1 - e) + (B[k] || 0) * e; if (amp) r += amp * Math.cos(k * t); }
      r *= 0.9; d += (i ? 'L' : 'M') + (Math.cos(t) * r).toFixed(3) + ' ' + (Math.sin(t) * r).toFixed(3);
    }
    return d + 'Z';
  }
  function ease(x) { return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }
  /* each post starts on a different shape, so a row of cards is never a row of copies */
  function blob(p) {
    var seed = (p.id || 0) % SHAPES.length;
    return '<svg class="blob" data-s="' + seed + '" viewBox="-1.1 -1.1 2.2 2.2" aria-hidden="true"><path d="' + blobD(SHAPES[seed], SHAPES[seed], 0) + '"/></svg>';
  }
  /* one shared animation loop for every blob on the page; blobs that are off screen are skipped */
  var blobIO = null, lastFrame = 0;
  function frame(now) {
    var els, i, el, t, idx, f, n = SHAPES.length;
    requestAnimationFrame(frame);
    if (document.hidden || now - lastFrame < 30) return; /* about 33 frames a second is plenty for a slow shape change */
    lastFrame = now;
    els = document.querySelectorAll('.blob');
    for (i = 0; i < els.length; i++) {
      el = els[i];
      if (!el._p) {
        el._p = el.firstChild; el._seed = +el.getAttribute('data-s') || 0; el._v = true;
        el._calm = !!(el.closest && el.closest('.pdt')); /* an opened post keeps its shape still: reading, not watching */
        if ('IntersectionObserver' in window) {
          if (!blobIO) blobIO = new IntersectionObserver(function (es) { es.forEach(function (x) { x.target._v = x.isIntersecting; }); });
          blobIO.observe(el);
        }
      }
      if (!el._v || el._calm) continue;
      t = (now + el._seed * 1900) / PERIOD; idx = Math.floor(t); f = t - idx;
      el._p.setAttribute('d', blobD(SHAPES[(idx + el._seed) % n], SHAPES[(idx + el._seed + 1) % n], f < HOLD ? 0 : ease((f - HOLD) / (1 - HOLD))));
    }
  }
  if (!reduced) requestAnimationFrame(frame);

  /* the dotted panel follows a mouse: a lit patch of dots under the pointer, and the blob leans a little towards it */
  var lastArt = null, pe = null, praf = 0;
  function calm(a) { a.style.removeProperty('--px'); a.style.removeProperty('--py'); }
  document.addEventListener('pointermove', function (e) {
    var a;
    if (e.pointerType === 'touch') return;
    a = e.target.closest ? e.target.closest('.art') : null;
    if (a !== lastArt) { if (lastArt) calm(lastArt); lastArt = a; }
    if (!a) return;
    pe = e;
    if (!praf) praf = requestAnimationFrame(function () {
      var r;
      praf = 0;
      if (!lastArt || !pe) return;
      r = lastArt.getBoundingClientRect();
      lastArt.style.setProperty('--mx', (pe.clientX - r.left) + 'px');
      lastArt.style.setProperty('--my', (pe.clientY - r.top) + 'px');
      lastArt.style.setProperty('--px', ((pe.clientX - r.left) / r.width - 0.5) * 2);
      lastArt.style.setProperty('--py', ((pe.clientY - r.top) / r.height - 0.5) * 2);
    });
  }, { passive: true });
  document.addEventListener('pointerleave', function () { if (lastArt) { calm(lastArt); lastArt = null; } }, true);

  /* ---------- loading placeholders: the same shapes as the real thing, so nothing jumps when it arrives ---------- */
  function skeleton(n, kind) {
    var h = '', i;
    for (i = 0; i < n; i++) h += kind === 'notes'
      ? '<div class="sk sk-n" aria-hidden="true"><i class="sk-c"></i><span><i></i><i></i></span></div>'
      : '<div class="sk" aria-hidden="true"><i class="sk-a"></i><i class="sk-l"></i><i class="sk-l s"></i></div>';
    return h;
  }
  /* the one picture a blog shows: its own first image, else the icon of the app it is about */
  function heroOf(p, app) {
    var pic = safe(p.images && p.images[0]), u = iconOf(app);
    if (pic) return { src: pic, cls: 'bp' };
    if (u) return { src: u, cls: 'bi' };
    return null;
  }
  function banner(p, app, cls) {
    var h = heroOf(p, app), inner;
    if (h) inner = '<img class="' + h.cls + '" src="' + esc(h.src) + '" alt="" decoding="async" data-l="' + initial(p) + '">';
    else inner = '<span class="bl" aria-hidden="true">' + initial(p) + '</span>';
    return '<div class="art' + (cls ? ' ' + cls : '') + '">' + blob(p) + inner + '</div>';
  }
  /* a banner picture that cannot be fetched becomes the initial instead */
  document.addEventListener('error', function (e) {
    var im = e.target;
    if (!im || im.tagName !== 'IMG' || !im.parentNode || !im.parentNode.classList || !im.parentNode.classList.contains('art')) return;
    var s = document.createElement('span');
    s.className = 'bl'; s.setAttribute('aria-hidden', 'true'); s.textContent = im.getAttribute('data-l') || '?';
    im.replaceWith(s);
  }, true);

  /* ---------- cards ---------- */
  function meta(p, long) {
    var bits = [label(p), long ? dateMono(p.created) : ago(p.created)];
    if (long && p.type === 'blog') bits.push(mins(p) + ' min read');
    if (p.pinned) bits.push('Pinned');
    return '<span class="pm"><time datetime="' + esc(p.created) + '" title="' + esc(new Date(p.created).toLocaleString()) + '">' + bits.map(esc).join(' \u00b7 ') + '</time></span>';
  }
  function wrap(cls, i) {
    var w = document.createElement('article');
    w.className = 'pcw rv' + (cls ? ' ' + cls : '');
    w.style.setProperty('--d', (0.05 + (i || 0) * 0.08) + 's');
    return w;
  }
  function card(p, app, i) {
    var head = p.title || p.excerpt || 'Update', more = p.title && p.excerpt && p.excerpt !== p.title, w = wrap(tcls(p), i);
    w.innerHTML = '<a class="pc" href="#/post/' + p.id + '" data-post="' + p.id + '">' + banner(p, app) +
      '<div class="px"><h3>' + esc(head) + '</h3>' + (more ? '<p class="ex">' + esc(p.excerpt) + '</p>' : '') + meta(p) + '</div></a>';
    observe(w);
    return w;
  }
  /* a note (notice or short update): one small row. It opens the note in a popup; the logo on the right says where its link goes. */
  var NOTES = {};
  function notice(p, i) {
    var w = wrap('nt', i), l = safe(p.link), b = l ? brand(l) : null, more = p.title && p.excerpt && p.excerpt !== p.title;
    NOTES[p.id] = p;
    w.innerHTML = '<a class="nc" href="#/post/' + p.id + '" data-note="' + p.id + '" aria-haspopup="dialog"><span class="nb" aria-hidden="true">' + mi(p.type === 'notification' ? 'bell' : 'article') + '</span>' +
      '<span class="nx"><b>' + esc(p.title || p.excerpt) + '</b>' + (more ? '<span class="nd">' + esc(p.excerpt) + '</span>' : '') + '<span class="nt2">' + esc(label(p) + ' \u00b7 ' + ago(p.created)) + (b ? ' \u00b7 ' + esc(b.n) : '') + '</span></span>' +
      (b ? logo(b) : '') + '</a>';
    observe(w);
    return w;
  }

  /* ---------- a note, opened: a small popup that grows out of what was tapped, with the link as a logo button ---------- */
  var dlg = null;
  function shut() {
    if (!dlg || !dlg.open || dlg.classList.contains('out')) return;
    if (reduced) { dlg.close(); return; }
    dlg.classList.remove('in'); dlg.classList.add('out');
    setTimeout(function () { if (dlg.open) dlg.close(); dlg.classList.remove('out'); }, 320);
  }
  function sheet(p, from) {
    var l = safe(p.link), b = l ? brand(l) : null, r, o, x, y;
    if (!dlg) {
      dlg = document.createElement('dialog');
      dlg.className = 'nsheet';
      dlg.addEventListener('cancel', function (e) { e.preventDefault(); shut(); });
      dlg.addEventListener('click', function (e) { if (e.target === dlg || (e.target.closest && e.target.closest('.ns-x'))) shut(); });
      dlg.addEventListener('close', function () { dlg.classList.remove('out', 'in'); });
      document.body.appendChild(dlg);
    }
    if (typeof dlg.showModal !== 'function') { location.hash = '#/post/' + p.id; return; } /* very old browsers: the post page instead */
    dlg.setAttribute('aria-label', label(p));
    dlg.innerHTML = '<div class="ns-top"><span class="nb" aria-hidden="true">' + mi(p.type === 'notification' ? 'bell' : 'article') + '</span>' +
      '<span class="ns-m">' + esc(label(p) + ' \u00b7 ' + ago(p.created)) + '</span>' +
      '<button type="button" class="ns-x" aria-label="Close">' + mi('close') + '</button></div>' +
      (p.title ? '<h2 class="ns-h">' + esc(p.title) + '</h2>' : '') +
      '<div class="ns-b">' + (p.html || '') + '</div>' +
      (b ? '<a class="ns-l" href="' + esc(l) + '" target="_blank" rel="noopener">' + logo(b) + '<span class="ns-lt"><b>' + esc(p.button || 'Open ' + b.n) + '</b><small>' + esc(b.host) + '</small></span>' + mi('open') + '</a>' : '');
    harden(dlg);
    dlg.classList.remove('out', 'in');
    if (!dlg.open) dlg.showModal();
    /* grow out of the row or strip that was tapped */
    r = dlg.getBoundingClientRect();
    if (from) { o = from.getBoundingClientRect(); x = o.left + o.width / 2; y = o.top + o.height / 2; } else { x = r.left + r.width / 2; y = r.top + r.height / 2; }
    dlg.style.transformOrigin = Math.round(Math.max(0, Math.min(r.width, x - r.left))) + 'px ' + Math.round(y - r.top) + 'px';
    void dlg.offsetWidth;
    dlg.classList.add('in');
    var c = dlg.querySelector('.ns-l') || dlg.querySelector('.ns-x');
    if (c) c.focus();
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest ? e.target.closest('a[data-note]') : null, p;
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return;
    p = NOTES[a.getAttribute('data-note')];
    if (!p) return;
    e.preventDefault();
    sheet(p, a);
  });

  /* ---------- the notice strip ---------- */
  function ticker(el, p, onDismiss) {
    var parts = [[p.title, 'tk-t'], [p.excerpt && p.excerpt !== p.title ? p.excerpt : '', 'tk-e']].filter(function (x) { return x[0]; }),
      block = '<span class="tk-b">' + parts.map(function (x) { return '<span class="' + x[1] + '">' + esc(x[0]) + '</span><i class="tk-d" aria-hidden="true"></i>'; }).join('') + '</span>',
      plain = parts.map(function (x) { return x[0]; }).join('. '), main, track, raf = 0;
    if (el._ro) { el._ro.disconnect(); el._ro = null; }
    el.className = 'tick' + (el._dockOf ? ' dock' + (el._on ? ' on' : '') : '');
    el.hidden = false;
    NOTES[p.id] = p;
    el.innerHTML = '<span class="tk-cap l" aria-hidden="true">' + mi('bell') + '</span>' +
      '<a class="tk-main" href="#/post/' + p.id + '" data-note="' + p.id + '" aria-haspopup="dialog" aria-label="Notice: ' + esc(plain) + '. Open"><div class="tk-track" aria-hidden="true"></div></a>' +
      '<span class="tk-cap r"><button type="button" class="tk-x" aria-label="Dismiss notice" title="Dismiss">' + mi('close') + '</button></span>';
    main = el.querySelector('.tk-main');
    track = el.querySelector('.tk-track');
    /* The message is repeated until one group is wider than the strip, then the group is doubled and slid left by exactly
       one group, so the loop never shows a gap. The speed is fixed, so a long message simply takes longer to go round. */
    function fit() {
      var w, reps, g = '', i;
      if (!main.clientWidth) return;
      track.style.animation = 'none';
      track.innerHTML = '<div class="tk-g">' + block + '</div>';
      w = track.firstChild.offsetWidth || 1;
      reps = Math.max(1, Math.ceil((main.clientWidth + 40) / w));
      for (i = 0; i < reps; i++) g += block;
      track.innerHTML = '<div class="tk-g">' + g + '</div><div class="tk-g">' + g + '</div>';
      track.style.setProperty('--dur', Math.max(14, Math.round(w * reps / TICKER_SPEED)) + 's');
      void track.offsetWidth;
      track.style.animation = '';
    }
    function soon() { if (!raf) raf = requestAnimationFrame(function () { raf = 0; fit(); }); }
    if ('ResizeObserver' in window) { el._ro = new ResizeObserver(soon); el._ro.observe(main); } else { soon(); addEventListener('resize', soon); }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(soon);
    el.querySelector('.tk-x').onclick = function (e) { e.preventDefault(); e.stopPropagation(); if (onDismiss) onDismiss(p); };
  }
  var DIS_KEY = 'wishy:dismissed';
  function dismissed() { try { return JSON.parse(localStorage.getItem(DIS_KEY)) || []; } catch (e) { return []; } }
  /* The strip lives under the hero. Once it has been scrolled past, a floating copy of it docks at the bottom of the screen
     (springs in, sinks out again when the strip itself comes back into view), so the notice is never lost. */
  function dockFor(el) {
    var d = el._dock;
    if (d) return d;
    d = el._dock = document.createElement('div');
    d._dockOf = el;
    d.className = 'tick dock';
    d.hidden = true;
    d.setAttribute('role', 'region');
    d.setAttribute('aria-label', 'Notice');
    d.inert = true;
    document.body.appendChild(d);
    function check(rect) { var on = !el.hidden && !d.hidden && rect.bottom < 0 && rect.height > 0; setDock(d, on, !on); }
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) { var e = es[es.length - 1]; check(e.isIntersecting ? { bottom: 1, height: 1 } : e.boundingClientRect); }).observe(el);
    }
    d._check = function () { check(el.getBoundingClientRect()); };
    return d;
  }
  function setDock(d, on, instant) {
    if (on === !!d._on) { if (instant && !on && d.classList.contains('off')) { clearTimeout(d._t); d.classList.remove('off'); } return; }
    d._on = on;
    clearTimeout(d._t);
    d.inert = !on;
    if (on) { d.classList.remove('off'); d.classList.add('on'); return; }
    d.classList.remove('on');
    if (reduced || instant) { d.classList.remove('off'); return; }
    d.classList.add('off');
    d._t = setTimeout(function () { d.classList.remove('off'); }, 420);
  }
  function clear(el) { if (el._ro) { el._ro.disconnect(); el._ro = null; } el.hidden = true; el.innerHTML = ''; el.removeAttribute('data-pid'); }
  var DIS_KEY = 'wishy:dismissed';
  function dismissed() { try { return JSON.parse(localStorage.getItem(DIS_KEY)) || []; } catch (e) { return []; } }
  function idle(el, list, again) {
    if (el.getAttribute('data-pid') === 'idle' && !el.hidden) return;
    if (el._ro) { el._ro.disconnect(); el._ro = null; }
    el.setAttribute('data-pid', 'idle');
    el.className = 'tick idle' + (again ? ' swapin' : '');
    el.hidden = false;
    el.innerHTML = '<span class="tk-cap l" aria-hidden="true">' + mi('bell') + '</span>' +
      '<span class="tk-idle">You\u2019re all caught up</span>' +
      '<span class="tk-cap r"><button type="button" class="tk-undo">Show again</button></span>';
    el.querySelector('.tk-undo').onclick = function () {
      var g = dismissed().filter(function (k) { return !list.some(function (x) { return x.type === 'notification' && k === x.id + ':' + x.updated; }); });
      try { localStorage.setItem(DIS_KEY, JSON.stringify(g)); } catch (e) { /* storage unavailable: fine */ }
      el.setAttribute('data-pid', '');
      el.classList.add('leave');
      setTimeout(function () { bar(el, list); }, reduced ? 0 : 200);
    };
  }
  function bar(el, list) {
    var gone = dismissed(), d = dockFor(el), p, id, again = el.classList.contains('leave');
    p = list.filter(function (x) { return x.type === 'notification' && gone.indexOf(x.id + ':' + x.updated) < 0; })[0];
    if (!p) {
      setDock(d, false); clear(d);
      /* every notice was dismissed: the strip itself stays, quiet, with a way to bring the notices back */
      if (list.some(function (x) { return x.type === 'notification'; })) idle(el, list, again); else clear(el);
      return;
    }
    id = p.id + ':' + p.updated;
    if (el.getAttribute('data-pid') === id && !el.hidden) return; /* already showing this one: do not restart it */
    el.setAttribute('data-pid', id);
    function onDismiss(q) {
      var g = dismissed(); g.push(q.id + ':' + q.updated);
      try { localStorage.setItem(DIS_KEY, JSON.stringify(g.slice(-50))); } catch (e) { /* storage unavailable: fine */ }
      if (reduced) { bar(el, list); return; }
      /* exit: the strip folds shut and the floating copy sinks away, then the next notice (if any) takes its place */
      el.classList.add('leave');
      setDock(d, false);
      setTimeout(function () { bar(el, list); }, 260);
    }
    ticker(el, p, onDismiss);
    if (again) { el.classList.add('swapin'); }
    ticker(d, p, onDismiss);
    if (d._check) requestAnimationFrame(d._check);
  }

  /* ---------- one post, opened: label, title, the picture once, then the text like a page ---------- */
  /* the picture shown at the top is taken out of the text, so it is never shown twice */
  function bodyOf(p, src) {
    var d, imgs, pics, i, n;
    if (!src || !p.html) return p.html || '';
    d = document.createElement('div');
    d.innerHTML = p.html;
    imgs = d.querySelectorAll('img');
    for (i = 0; i < imgs.length; i++) if (imgs[i].getAttribute('src') === src) imgs[i].parentNode.removeChild(imgs[i]);
    pics = d.querySelectorAll('.pics');
    for (i = 0; i < pics.length; i++) {
      n = pics[i].querySelectorAll('img').length;
      if (!n) pics[i].parentNode.removeChild(pics[i]); else pics[i].className = 'pics n' + n;
    }
    return d.innerHTML;
  }
  function detail(p, app, o) {
    var l = safe(p.link), blog = p.type === 'blog', h = blog ? heroOf(p, app) : null;
    o = o || {};
    return '<article class="pdt' + (blog ? ' ' + tcls(p) : ' plain') + '">' +
      '<div class="top"><a class="rb" href="' + esc(o.back || '#news') + '" aria-label="' + esc(o.backLabel || 'Back to news') + '">' + mi('back') + '</a>' + (o.all ? '<a class="nall" href="news.html">All posts' + mi('go') + '</a>' : '') + '</div>' +
      meta(p, true) + (p.title ? '<h1>' + esc(p.title) + '</h1>' : '') + (blog ? banner(p, app, 'wide') : '') +
      '<div class="pb">' + bodyOf(p, h && h.src) + '</div>' +
      (l ? '<div class="pact"><a class="btn ink" href="' + esc(l) + '" target="_blank" rel="noopener">' + esc(p.button || 'Open') + mi('open') + '</a></div>' : '') + '</article>';
  }
  /* pictures inside a post are the author's own links; one that cannot be fetched is dropped instead of leaving a broken box */
  function harden(root) {
    [].forEach.call(root.querySelectorAll('.pb img'), function (im) {
      im.addEventListener('error', function () {
        im.remove();
        [].forEach.call(root.querySelectorAll('.pics'), function (g) { if (!g.querySelector('img')) g.remove(); });
      });
    });
  }

  /* ---------- the rail: drifts slowly one way, then back ---------- */
  function drift(rail) {
    var pos = 0, dir = 1, hold = 2400, last = 0, mine = -1, raf = 0, paused = false, onScreen = true, io = null;
    if (rail._d) rail._d();
    if (reduced) { rail._d = null; return; }
    function step(t) {
      var dt = last ? Math.min(50, t - last) : 16, max;
      raf = requestAnimationFrame(step);
      last = t;
      if (paused || !onScreen || document.hidden) return;
      max = rail.scrollWidth - rail.clientWidth;
      if (max < 12) return;
      if (Math.abs(rail.scrollLeft - mine) > 2.5) { pos = rail.scrollLeft; hold = 3500; } /* the visitor scrolled: wait */
      if (hold > 0) { hold -= dt; return; }
      pos += dir * dt * DRIFT_SPEED;
      if (pos >= max) { pos = max; dir = -1; hold = 2600; } else if (pos <= 0) { pos = 0; dir = 1; hold = 2600; }
      rail.scrollLeft = pos;
      mine = rail.scrollLeft;
    }
    function on() { paused = true; }
    function off() { paused = false; }
    function touch() { hold = 4500; }
    rail.addEventListener('pointerenter', on);
    rail.addEventListener('pointerleave', off);
    rail.addEventListener('focusin', on);
    rail.addEventListener('focusout', off);
    rail.addEventListener('touchstart', touch, { passive: true });
    if ('IntersectionObserver' in window) { io = new IntersectionObserver(function (es) { onScreen = es[0].isIntersecting; }); io.observe(rail); }
    raf = requestAnimationFrame(step);
    rail._d = function () {
      cancelAnimationFrame(raf);
      if (io) io.disconnect();
      rail.removeEventListener('pointerenter', on);
      rail.removeEventListener('pointerleave', off);
      rail.removeEventListener('focusin', on);
      rail.removeEventListener('focusout', off);
      rail.removeEventListener('touchstart', touch);
    };
  }
  function nudge(rail, dir) { rail.scrollBy({ left: dir * Math.max(240, rail.clientWidth * 0.8), behavior: reduced ? 'auto' : 'smooth' }); }

  window.WishyPosts = { skeleton: skeleton, esc: esc, safe: safe, mi: mi, live: live, appFor: appFor, card: card, notice: notice, ticker: ticker, bar: bar, sheet: sheet, brand: brand, detail: detail, themeOf: themeOf, harden: harden, drift: drift, nudge: nudge, observe: observe, ago: ago };
})();
