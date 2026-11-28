// WF-1 "Handbook sections" (Run Once for All Items)
// Splits the handbook (Appendix A) into one item per section; the FAQ section is split per product
// so each answer is its own retrievable chunk. HANDBOOK is injected by n8n/build_workflows.py.
const HANDBOOK = __HANDBOOK__;
const SOURCE = 'hometech-handbook';

const items = [];
let current = null;
for (const raw of HANDBOOK.split('\n')) {
  const line = raw.trim();
  if (!line) continue;
  const h = line.match(/^##\s+(.*)$/);
  if (h) {
    current = { section: h[1], lines: [] };
    items.push(current);
  } else if (current) {
    current.lines.push(line);
  }
}

const out = [];
for (const s of items) {
  if (/^6\./.test(s.section)) {
    s.lines.forEach((line, i) => {
      out.push({ section: s.section, topic: line.split(':')[0], chunk: i + 1, text: `${s.section}\n${line}`, source: SOURCE });
    });
  } else {
    out.push({ section: s.section, topic: s.section, chunk: 1, text: `${s.section}\n${s.lines.join('\n')}`, source: SOURCE });
  }
}

return out.map((json) => ({ json }));
