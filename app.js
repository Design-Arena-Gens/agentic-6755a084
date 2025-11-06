(function() {
  const svg = document.getElementById('flowSvg');
  const caption = document.getElementById('schemeCaption');
  const select = document.getElementById('schemeSelect');
  const exportSvgBtn = document.getElementById('exportSvgBtn');
  const exportPngBtn = document.getElementById('exportPngBtn');
  const printBtn = document.getElementById('printBtn');

  const SCHEMES = {
    main: {
      title: '????? 1 ? main() (???????? ???????? ?????????)',
      viewBox: [0, 0, 1000, 900],
      nodes: [
        n('m_start', 'terminator', '??????', 400, 60, 220, 50),
        n('m_input', 'io', '???? N', 400, 160, 240, 60),
        n('m_checkN', 'decision', 'N > 0?', 400, 280, 120, 120),
        n('m_err', 'process', '?????????\n?? ??????', 150, 280, 220, 60),
        n('m_end_bad', 'terminator', '??????????', 150, 380, 220, 50),
        n('m_create', 'process', 'create_array(N) ? a', 400, 380, 260, 60),
        n('m_checkA', 'decision', 'a == NULL?', 400, 500, 140, 140),
        n('m_end_null', 'terminator', '??????????', 150, 620, 220, 50),
        n('m_fill', 'process', 'fill_array(a, N)', 400, 620, 240, 60),
        n('m_end', 'terminator', '?????', 400, 740, 220, 50),
      ],
      edges: [
        e('m_start', 'm_input'),
        e('m_input', 'm_checkN'),
        e('m_checkN', 'm_err', '???', routeLeft('m_checkN', -180)),
        e('m_err', 'm_end_bad'),
        e('m_checkN', 'm_create', '??'),
        e('m_create', 'm_checkA'),
        e('m_checkA', 'm_end_null', '??', routeLeft('m_checkA', -220)),
        e('m_checkA', 'm_fill', '???'),
        e('m_fill', 'm_end'),
      ]
    },
    create_array: {
      title: '????? 2 ? create_array(N)',
      viewBox: [0, 0, 1000, 800],
      nodes: [
        n('c_start', 'terminator', '??????', 400, 60, 220, 50),
        n('c_alloc', 'process', '????????? ??????\n??? N ?????', 400, 170, 300, 70),
        n('c_ok', 'decision', '?????\n??????????', 400, 310, 140, 140),
        n('c_ret_a', 'process', '??????? ?????? a', 620, 450, 240, 60),
        n('c_ret_null', 'process', '??????? NULL', 180, 450, 220, 60),
        n('c_end_r', 'terminator', '?????', 620, 560, 200, 50),
        n('c_end_l', 'terminator', '?????', 180, 560, 200, 50),
      ],
      edges: [
        e('c_start', 'c_alloc'),
        e('c_alloc', 'c_ok'),
        e('c_ok', 'c_ret_a', '??', routeRight('c_ok', 180)),
        e('c_ok', 'c_ret_null', '???', routeLeft('c_ok', -180)),
        e('c_ret_a', 'c_end_r'),
        e('c_ret_null', 'c_end_l'),
      ]
    },
    fill_array: {
      title: '????? 3 ? fill_array(a, N)',
      viewBox: [0, 0, 1000, 900],
      nodes: [
        n('f_start', 'terminator', '??????', 400, 60, 220, 50),
        n('f_init', 'process', 'i := 0', 400, 160, 200, 60),
        n('f_check', 'decision', 'i < N?', 400, 280, 120, 120),
        n('f_input', 'io', '???? a[i]', 620, 280, 220, 60),
        n('f_inc', 'process', 'i := i + 1', 620, 380, 200, 60),
        n('f_end', 'terminator', '?????', 400, 460, 220, 50),
      ],
      edges: [
        e('f_start', 'f_init'),
        e('f_init', 'f_check'),
        e('f_check', 'f_input', '??', routeRight('f_check', 160)),
        e('f_input', 'f_inc'),
        // back edge to decision
        e('f_inc', 'f_check', '', [
          ['rightOf', 'f_inc', 50],
          ['vertTo', 'f_check', 'mid'],
          ['horizTo', 'f_check', 'right']
        ]),
        e('f_check', 'f_end', '???'),
      ]
    }
  };

  // Helpers to define nodes and edges
  function n(id, type, text, cx, cy, w, h) {
    return { id, type, text, cx, cy, w, h };
  }
  function e(from, to, label = '', route = null) {
    return { from, to, label, route };
  }

  // Routing helpers (orthogonal)
  function routeLeft(nodeId, dx) { return [ ['horizOf', nodeId, dx], ['vertTo', nodeId, 'mid'], ['horizTo', nodeId, 'left'] ]; }
  function routeRight(nodeId, dx) { return [ ['horizOf', nodeId, dx], ['vertTo', nodeId, 'mid'], ['horizTo', nodeId, 'right'] ]; }

  // Geometry helpers
  function bbox(node) {
    return { left: node.cx - node.w/2, right: node.cx + node.w/2, top: node.cy - node.h/2, bottom: node.cy + node.h/2, midx: node.cx, midy: node.cy };
  }
  function anchor(node, side) {
    const b = bbox(node);
    switch (node.type) {
      case 'decision':
        // diamond anchors a bit outside for clearer joins
        if (side === 'top') return { x: node.cx, y: b.top - 2 };
        if (side === 'bottom') return { x: node.cx, y: b.bottom + 2 };
        if (side === 'left') return { x: b.left - 2, y: node.cy };
        if (side === 'right') return { x: b.right + 2, y: node.cy };
        break;
      default:
        if (side === 'top') return { x: node.cx, y: b.top };
        if (side === 'bottom') return { x: node.cx, y: b.bottom };
        if (side === 'left') return { x: b.left, y: node.cy };
        if (side === 'right') return { x: b.right, y: node.cy };
    }
    return { x: node.cx, y: node.cy };
  }

  // Rendering
  function render(schemeKey) {
    const scheme = SCHEMES[schemeKey];
    caption.textContent = scheme.title;
    // Setup viewBox
    svg.setAttribute('viewBox', scheme.viewBox.join(' '));

    while (svg.firstChild) svg.removeChild(svg.firstChild);

    // defs (arrowhead)
    const defs = el('defs');
    const marker = el('marker', {
      id: 'arrowhead', markerWidth: 10, markerHeight: 7, refX: 10, refY: 3.5, orient: 'auto', markerUnits: 'strokeWidth'
    });
    marker.appendChild(el('polygon', { points: '0 0, 10 3.5, 0 7', fill: '#0f172a' }));
    defs.appendChild(marker);
    svg.appendChild(defs);

    // Build node map
    const map = new Map(scheme.nodes.map(n => [n.id, n]));

    // Draw edges first
    for (const edge of scheme.edges) {
      drawEdge(map.get(edge.from), map.get(edge.to), edge);
    }

    // Draw nodes
    for (const node of scheme.nodes) {
      drawNode(node);
    }
  }

  function drawNode(node) {
    const g = el('g', { 'data-id': node.id });
    const { cx, cy, w, h } = node;

    switch (node.type) {
      case 'terminator': {
        const rect = el('rect', { x: cx - w/2, y: cy - h/2, width: w, height: h, rx: h/2, ry: h/2, class: 'node-shape' });
        g.appendChild(rect);
        break;
      }
      case 'process': {
        const rect = el('rect', { x: cx - w/2, y: cy - h/2, width: w, height: h, class: 'node-shape' });
        g.appendChild(rect);
        break;
      }
      case 'io': {
        const s = Math.min(20, w * 0.12);
        const left = cx - w/2, top = cy - h/2, right = cx + w/2, bottom = cy + h/2;
        const points = [ left + s, top, right, top, right - s, bottom, left, bottom ].map((v, i, arr) => (i % 2 === 0 ? arr[i] : arr[i])).join(' ');
        const poly = el('polygon', { points: `${left + s},${top} ${right},${top} ${right - s},${bottom} ${left},${bottom}`, class: 'node-shape' });
        g.appendChild(poly);
        break;
      }
      case 'decision': {
        const left = cx - w/2, top = cy - h/2, right = cx + w/2, bottom = cy + h/2;
        const path = el('path', { d: `M ${cx},${top} L ${right},${cy} L ${cx},${bottom} L ${left},${cy} Z`, class: 'node-shape' });
        g.appendChild(path);
        break;
      }
      default: {
        const rect = el('rect', { x: cx - w/2, y: cy - h/2, width: w, height: h, class: 'node-shape' });
        g.appendChild(rect);
      }
    }

    // Text (multi-line)
    const text = el('text', { x: cx, y: cy, class: 'node-text' });
    const lines = String(node.text || '').split('\n');
    const lineHeight = 18;
    const total = (lines.length - 1) * lineHeight;
    lines.forEach((line, idx) => {
      const tspan = el('tspan', { x: cx, y: cy - total/2 + idx * lineHeight });
      tspan.textContent = line;
      text.appendChild(tspan);
    });
    g.appendChild(text);

    svg.appendChild(g);
  }

  function drawEdge(from, to, edge) {
    const { route } = edge;
    const start = anchor(from, 'bottom');
    const end = anchor(to, 'top');

    // Default orthogonal: straight vertical then horizontal if needed
    let points = [];
    if (Array.isArray(route)) {
      points = buildRoutedPoints(from, to, route, start, end);
    } else {
      // Simple: down then down again to end
      points = [ [start.x, start.y], [start.x, (start.y + end.y)/2], [end.x, (start.y + end.y)/2], [end.x, end.y] ];
    }

    const d = polylineToPath(points);
    const path = el('path', { d, class: 'edge', 'marker-end': 'url(#arrowhead)' });
    svg.appendChild(path);

    if (edge.label) {
      const midIdx = Math.floor(points.length/2);
      const [mx, my] = points[midIdx];
      const label = el('text', { x: mx + 6, y: my - 6, class: 'edge-label' });
      label.textContent = edge.label;
      svg.appendChild(label);
    }
  }

  function buildRoutedPoints(from, to, route, start, end) {
    const points = [ [start.x, start.y] ];
    for (const step of route) {
      const [kind, ref, val] = step;
      if (kind === 'horizOf') {
        // go horizontally to x = bbox(ref).midx + dx
        const node = getNode(ref);
        const x = bbox(node).midx + val;
        const last = points[points.length - 1];
        points.push([x, last[1]]);
      } else if (kind === 'vertTo') {
        const node = getNode(ref);
        let y;
        if (val === 'mid') y = bbox(node).midy;
        else if (val === 'top') y = bbox(node).top;
        else if (val === 'bottom') y = bbox(node).bottom;
        else y = val;
        const last = points[points.length - 1];
        points.push([last[0], y]);
      } else if (kind === 'horizTo') {
        const node = getNode(ref);
        let x;
        if (val === 'mid') x = bbox(node).midx;
        else if (val === 'left') x = bbox(node).left;
        else if (val === 'right') x = bbox(node).right;
        else x = val;
        const last = points[points.length - 1];
        points.push([x, last[1]]);
      } else if (kind === 'rightOf') {
        const node = getNode(ref);
        const x = bbox(node).right + val;
        const last = points[points.length - 1];
        points.push([x, last[1]]);
      } else if (kind === 'leftOf') {
        const node = getNode(ref);
        const x = bbox(node).left + val;
        const last = points[points.length - 1];
        points.push([x, last[1]]);
      }
    }
    // finally to end
    const last = points[points.length - 1];
    if (last[0] !== end.x) points.push([end.x, last[1]]);
    if (last[1] !== end.y) points.push([end.x, end.y]);
    return points;
  }

  function polylineToPath(points) {
    if (!points.length) return '';
    const [sx, sy] = points[0];
    let d = `M ${sx} ${sy}`;
    for (let i = 1; i < points.length; i++) {
      const [x, y] = points[i];
      d += ` L ${x} ${y}`;
    }
    return d;
  }

  function el(tag, attrs = {}) {
    const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
    return e;
  }

  function getNode(id) {
    const scheme = currentScheme();
    return scheme.nodes.find(n => n.id === id);
  }

  function currentSchemeKey() { return select.value; }
  function currentScheme() { return SCHEMES[currentSchemeKey()]; }

  // Export
  function exportSVG() {
    const clone = svg.cloneNode(true);
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    const data = new XMLSerializer().serializeToString(clone);
    download('scheme.svg', new Blob([data], { type: 'image/svg+xml;charset=utf-8' }));
  }
  function exportPNG() {
    const clone = svg.cloneNode(true);
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    const data = new XMLSerializer().serializeToString(clone);
    const svgUrl = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(data);
    const img = new Image();
    img.onload = () => {
      const vb = clone.getAttribute('viewBox').split(/\s+/).map(Number);
      const width = vb[2], height = vb[3];
      const canvas = document.createElement('canvas');
      canvas.width = width; canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0);
      canvas.toBlob(blob => download('scheme.png', blob), 'image/png', 1);
    };
    img.src = svgUrl;
  }
  function printDiagram() {
    const clone = svg.cloneNode(true);
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    const data = new XMLSerializer().serializeToString(clone);
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>${caption.textContent}</title><style>body{margin:0} .wrap{padding:20px} svg{width:100%;height:auto}</style></head><body><div class="wrap">${data}</div><script>setTimeout(()=>window.print(), 50)<\/script></body></html>`;
    const w = window.open('', '_blank');
    w.document.open();
    w.document.write(html);
    w.document.close();
  }
  function download(filename, blob) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // Events
  select.addEventListener('change', () => render(currentSchemeKey()));
  exportSvgBtn.addEventListener('click', exportSVG);
  exportPngBtn.addEventListener('click', exportPNG);
  printBtn.addEventListener('click', printDiagram);

  // Initial render
  render('main');
})();
