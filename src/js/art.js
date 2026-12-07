// Side-on boat illustrations, used until real photos are added.
// Works in the browser (window.GCArt) and in the build script (require).
(function (root) {
  var PAINT = {
    cadet: { hull: null, tube: '#9AA9B3' },
    stinger: { hull: '#26343D', tube: '#9AA9B3' },
    sniper: { hull: '#26343D', tube: '#6F8FA1' },
    assault: { hull: '#151E24', tube: '#2F363B', console: 'stand' },
    raptor: { hull: '#151E24', tube: '#23292E', console: 'sport' },
    paddleboard: { board: true, tube: '#5C7F92' }
  };
  function boatArt(slug, opts) {
    opts = opts || {};
    var p = PAINT[slug] || PAINT.stinger;
    var tube = opts.hypalon && !p.console ? '#2F363B' : p.tube;
    var cls = opts.cls || 'boat-svg';
    var s = '<svg class="' + cls + '" viewBox="0 0 360 150" aria-hidden="true" focusable="false">';
    if (p.board) {
      s += '<rect x="20" y="96" width="320" height="16" rx="8" fill="' + tube + '"/>' +
        '<rect x="40" y="99" width="270" height="3" rx="1.5" fill="#fff" opacity=".3"/>' +
        '<path d="M150 96 L210 20" stroke="#1A242B" stroke-width="5" stroke-linecap="round"/><path d="M204 18 l14 -10 l6 8 l-14 10 z" fill="#1A242B"/>';
      return s + '</svg>';
    }
    if (slug !== 'cadet') {
      s += '<g><rect x="314" y="74" width="10" height="58" rx="3" fill="#111A20"/><rect x="304" y="38" width="36" height="40" rx="10" fill="#1A242B"/><rect x="310" y="44" width="22" height="4" rx="2" fill="#FF7A2F"/></g>';
    }
    if (p.hull) s += '<path d="M42 98 L318 98 L302 128 Q186 142 66 128 Z" fill="' + p.hull + '"/><path d="M70 120 Q186 132 300 120" stroke="#fff" stroke-opacity=".12" stroke-width="2" fill="none"/>';
    else s += '<rect x="44" y="98" width="252" height="7" rx="3" fill="#7E8E98"/>';
    if (p.console === 'stand') s += '<rect x="168" y="30" width="44" height="42" rx="6" fill="#E3E8EB"/><path d="M172 30 L182 10 L206 10 L210 30 Z" fill="#8FB3C4" opacity=".85"/><rect x="216" y="50" width="54" height="20" rx="6" fill="#F5F2EB"/>';
    if (p.console === 'sport') s += '<rect x="150" y="34" width="46" height="38" rx="6" fill="#E3E8EB"/><path d="M154 34 L162 14 L190 14 L194 34 Z" fill="#8FB3C4" opacity=".85"/><rect x="202" y="46" width="76" height="24" rx="8" fill="#F5F2EB"/><rect x="60" y="56" width="62" height="16" rx="6" fill="#F5F2EB"/>';
    if (!p.console && slug !== 'cadet') s += '<rect x="148" y="58" width="64" height="11" rx="4" fill="#C9D3D8"/>';
    if (slug === 'sniper') s += '<rect x="58" y="58" width="56" height="11" rx="4" fill="#C9D3D8"/>';
    if (slug === 'cadet') s += '<rect x="150" y="60" width="60" height="10" rx="4" fill="#C9D3D8"/><path d="M120 74 L250 40" stroke="#C9A36B" stroke-width="4" stroke-linecap="round"/>';
    s += '<rect x="12" y="66" width="306" height="38" rx="19" fill="' + tube + '"/>' +
      '<rect x="34" y="72" width="262" height="5" rx="2.5" fill="#fff" opacity=".28"/>' +
      '<path d="M40 88 H292" stroke="#fff" stroke-opacity=".35" stroke-width="2" stroke-dasharray="2 12" stroke-linecap="round"/>';
    return s + '</svg>';
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = boatArt;
  else root.GCArt = boatArt;
})(this);
