/** The phone draws the tab bar itself, so tabs name their icons in the sets of iOS (sf) and Android (md). */
export const TABS = [
  { name: 'index', key: 'home', sf: 'house.fill', md: 'home' },
  { name: 'transactions', key: 'transactions', sf: 'list.bullet.rectangle', md: 'receipt_long' },
  { name: 'loans', key: 'loans', sf: 'person.2.fill', md: 'handshake' },
  { name: 'reports', key: 'reports', sf: 'chart.bar.fill', md: 'bar_chart' },
  { name: 'settings', key: 'settings', sf: 'gearshape.fill', md: 'settings' },
] as const;
