const svg = (inside) => `<svg viewBox="0 0 24 24" aria-hidden="true">${inside}</svg>`;

export const icons = {
  find: svg('<circle cx="10" cy="10" r="6.5"/><path d="M15 15l6 6"/>'),
  back: svg('<path d="M10 5l-7 7 7 7M3.5 12H21"/>'),
  again: svg('<path d="M20 12a8 8 0 11-2.5-5.8M20 3v4.5h-4.5"/>'),
  done: svg('<path d="M4 12.5l5.5 5.5L20 6.5"/>'),
  home: svg('<path d="M3.5 11.5L12 4l8.5 7.5M6 10v10h12V10M10 20v-5.5h4V20"/>'),
  down: svg('<path d="M12 4v15M5.5 12.5L12 19l6.5-6.5"/>'),
  open: svg('<path d="M12 3v5M12 8L5 13l2 6M12 8l7 5-2 6"/>'),
  soap: svg('<rect x="3" y="11" width="15" height="9" rx="3"/><circle cx="17" cy="6" r="2.6"/><circle cx="10.5" cy="5.5" r="1.7"/>'),
  brush: svg('<rect x="3" y="7" width="18" height="6" rx="2.5"/><path d="M5.5 13v5M9.8 13v5M14.2 13v5M18.5 13v5"/>'),
  cold: svg('<path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5"/>'),
  hot: svg('<path d="M12 21c-4 0-6.5-2.6-6.5-6 0-4.5 4.5-6 4-11.500 4.500 1.500 5 5 5 7.500 1-.5 1.500-1.500 1.500-2.500 1.700 1.800 2.500 4 2.500 6.500 0 3.400-2.500 6-6.500 6z"/>'),
  thick: svg('<circle class="solid" cx="12" cy="12" r="7.5"/>'),
  thin: svg('<circle class="solid" cx="12" cy="12" r="2.8"/>'),
  // Big pictures for the menu.
  squeeze: svg('<path d="M4 19c-1.500 0-2-1.500-1-3 1.500-2 1-9 9-9s7.500 7 9 9c1 1.500.5 3-1 3z"/><path d="M9 13v.6M15 13v.6M10.500 15.700c1 .8 2 .8 3 0M12 1.500v3M7.500 2.500l1 2.500M16.500 2.500l-1 2.500"/>'),
  memory: svg('<rect x="2.500" y="6" width="9.500" height="13" rx="2" transform="rotate(-9 7 12)"/><rect x="12" y="5" width="9.500" height="13" rx="2" transform="rotate(8 17 12)"/><path d="M16.800 13.800c-3-2.200-2-4.300 0-2.800 2-1.500 3 .6 0 2.800z"/>'),
  paint: svg('<path d="M12 3a9 9 0 100 18c1.800 0 2.300-1.300 1.500-2.500-.9-1.500.1-3 1.800-3H18c1.800 0 3-1.200 3-3.500C21 6.500 17 3 12 3z"/><path d="M7.500 11.500v.1M10.500 7.500v.1M15 7.800v.1M8 15.800v.1" stroke-width="3.400"/>'),
  claw: svg('<path d="M12 2v5M9 7h6v2.500H9zM9.500 9.500L5.500 13l2.500 5M14.500 9.500l4 3.500-2.500 5M12 9.500V15"/><path d="M3 21.500h18"/>'),
  wash: svg('<path d="M4 9a8 8 0 0116 0zM12 1.500V1"/><path d="M7 13l-1 2.500M12 13v2.500M17 13l1 2.500M5.500 18.500l-.8 2.200M12 18.500v2.500M18.500 18.500l.8 2.200"/>'),
};
