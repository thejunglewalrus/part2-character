// Group only saved effects on the equipped pieces. The recorded examples
// on sample tooltips are not player selections.
(function (global) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const R = node ? require('./rolls.js') : global.Rolls;
  const G = node ? require('./gear.js') : global.Gear;

  // Values arrive already truncated by the roll model. Add those exact
  // displayed hundredths (or whole points) without rounding them again.
  function parseValue(text) {
    const percent = text.endsWith('%');
    const [whole, decimals = ''] = text.replace(/[,%]/g, '').split('.');
    const amount = percent ? Number(whole) * 100 + Number(decimals.padEnd(2, '0')) : Number(whole);
    return { percent, amount };
  }
  function plus(n, percent) {
    return '+' + (percent ? (n / 100).toFixed(2) + '%' : n.toLocaleString('en-US'));
  }

  function compute(rows) {
    const effects = new Map();
    const coverage = { magic: 0, refine: 0, top: 0, flash: 0, open: 0, phase11: 0 };
    function add(piece, view, line, name, value, quality) {
      const { percent, amount } = parseValue(value);
      const key = name + (percent ? '%' : '#');
      if (!effects.has(key)) effects.set(key, { name, percent, amount: 0, entries: [] });
      const stat = effects.get(key);
      stat.amount += amount;
      stat.entries.push({ piece, view, line, amount, quality });
      coverage[view]++;
      piece[view]++;
    }
    const pieces = rows.map(({slot, item, pin, refinement}) => {
      const open = R.openLines(item);
      coverage.open += open;
      const piece = { slot, item, magic: 0, refine: 0, open, phase: pin?.phase };
      if (slot.id >= 8 && pin) {
        // Infusions belong to the slot and survive changes to the gear.
        const cfg = { ...pin, artifact: slot.group === 'Artifact' };
        pin.lines.slice(0, 3).forEach((pick, i) => {
          if (!pick) return;
          const { effect, grade } = pick;
          add(piece, 'magic', i + 1, R.name(effect, pin.support), R.amount(cfg, effect, grade), R.grades[grade]);
          if (grade === 0) coverage.top++;
        });
        if (piece.magic && pin.phase === 11) coverage.phase11++;
      }
      if (refinement && open) {
        refinement.lines.slice(0, open).forEach((pick, i) => {
          if (!pick) return;
          const {name, value, flash} = R.refineValue(slot, i, pick, refinement.support);
          add(piece, 'refine', i + 1, name, value, flash ? 'Flash' : 'Standard');
          if (flash) coverage.flash++;
        });
      }
      return piece;
    });
    const stats = [...effects.values()].sort((a,b) =>
      b.entries.length - a.entries.length || a.name.localeCompare(b.name, 'en'));
    return { coverage, pieces, stats };
  }

  function icon({slot, item}) {
    return '<i class="icon g' + item.grade + '" aria-hidden="true" style="--art:url(assets/gear' +
      G.appearance(slot, item) + '.webp);--pos:' + (slot.id / 15 * 100) + '%"></i>';
  }
  function edit(piece, view) {
    return 'type="button" data-edit-slot="' + piece.slot.id + '" data-edit-view="' + view + '"';
  }
  const arrow = '<svg aria-hidden="true"><use href="#i-chevron"/></svg>';
  function coverageBar(kind, label, value, limit, note) {
    const id = kind === 'magic' ? 'rtMagicCount' : 'rtRefineCount';
    return '<div class="rt-meter rt-' + kind + '">' +
      '<div><b>' + label + '</b><strong id="' + id + '">' + value + ' / ' + limit + '</strong></div>' +
      '<div class="rt-track" aria-hidden="true"><i style="width:' + (100 * value / limit) + '%"></i></div>' +
      '<small>' + note + '</small></div>';
  }
  function statLine(stat) {
    // One edit link per piece and system, even if several lines on that
    // piece contribute to the same effect.
    const groups = new Map();
    for (const entry of stat.entries) {
      const id = entry.view + entry.piece.slot.id;
      if (!groups.has(id)) groups.set(id, []);
      groups.get(id).push(entry);
    }
    const sources = [...groups.values()].map(entries => {
      const {piece, view} = entries[0];
      const total = entries.reduce((sum, entry) => sum + entry.amount, 0);
      const same = entries.length > 1 && entries.every(e =>
        e.amount === entries[0].amount && e.quality === entries[0].quality);
      const breakdown = same
        ? 'Lines ' + entries.map(e=>e.line).join(', ') + ' · ' + entries[0].quality +
          ' · ' + plus(entries[0].amount,stat.percent) + ' each'
        : entries.map(entry => '<span>Line ' + entry.line + ' · ' + entry.quality +
          (entries.length > 1 ? ' · ' + plus(entry.amount,stat.percent) : '') + '</span>').join('');
      return '<button class="rt-source" ' + edit(piece, view) + '>' + icon(piece) +
        '<span>' + piece.slot.name + ' · ' + (view === 'magic' ? 'Phase ' + piece.phase : 'Refine') +
        '<small>' + breakdown + '</small></span><b>' + plus(total, stat.percent) + '</b>' + arrow + '</button>';
    }).join('');
    const count = stat.entries.length;
    return '<details class="rt-stat"><summary>' + arrow + '<span>' + stat.name + '</span><small>' +
      count + (count === 1 ? ' line' : ' lines') + '</small><b class="rt-total">' +
      plus(stat.amount, stat.percent) + '</b></summary>' + sources + '</details>';
  }
  function slotButton(piece, view) {
    const magic = view === 'magic';
    const open = magic ? 3 : piece.open;
    const value = open ? piece[view] + ' / ' + open : 'Preview';
    const title = (open ? 'Edit' : 'Preview') + ' ' + piece.slot.name +
      (magic ? ' infusion' : ' Refine') + (open ? ', ' + value + ' lines set' : '');
    return '<button class="rt-pick rt-' + view + (open ? '' : ' rt-locked') + '" ' + edit(piece,view) +
      ' aria-label="' + title + '">' + value + arrow + '</button>';
  }
  function slotList(pieces, right) {
    return '<div class="rt-list' + (right ? ' rt-right' : '') + '">' +
      '<div class="rt-column-head"><span>' + (right ? 'Accessories &amp; artifacts' : 'Weapons &amp; armor') +
      '</span>' + (right ? '<span>Infusion</span>' : '') + '<span>Refine</span></div>' +
      pieces.filter(p => (p.slot.id >= 8) === right).map(piece =>
        '<div class="rt-piece"><span>' + icon(piece) + piece.slot.name + '</span>' +
        (right ? slotButton(piece, 'magic') : '') + slotButton(piece,'refine') + '</div>'
      ).join('') + '</div>';
  }

  function html(rows) {
    const { coverage: c, stats, pieces } = compute(rows);
    const details = stats.length
      ? '<h3>Effects <small>Expand a stat to see each contribution</small></h3>' +
        '<div class="rt-effects">' + stats.map(statLine).join('') + '</div>' +
        '<p class="rt-note">Sums of saved lines only. Base Phase bonuses, stacking rules and Combat Power are excluded.</p>'
      : '<p class="rt-empty">Choose a slot below to save your first roll. The example lines shown on gear are excluded.</p>';
    return '<div class="rt-panel"><div class="rt-coverage">' +
      coverageBar('magic', 'Magick Infusion', c.magic, 24,
        c.top + ' Top · ' + c.phase11 + (c.phase11 === 1 ? ' slot' : ' slots') + ' at Phase&nbsp;11') +
      coverageBar('refine', 'Refine', c.refine, 80, c.flash + ' Flash · ' + c.open + (c.open===1?' line':' lines') + ' unlocked') +
      '</div>' + details + '<h3>Edit by slot <small>Saved / unlocked lines</small></h3>' +
      '<div class="rt-slots">' + slotList(pieces,false) + slotList(pieces,true) + '</div>' +
      (c.open < 80 ? '<p class="rt-note">Each Refine level on Tier 4 Ancient gear unlocks one line. Preview lines are excluded from totals.</p>' : '') +
      '</div>';
  }
  const api = { compute, html };
  if (node) module.exports = api;
  else global.RollTotals = api;
})(globalThis);
