const fs = require('fs');
let content = fs.readFileSync('src/components/BrandWorkspace.jsx', 'utf8');

// Replace occurrences of <img src={tab.favicon} ... /> without onError
const img1 = `<img src={tab.favicon} alt="" style={{ width: 13, height: 13, borderRadius: 2, pointerEvents: 'none' }} />`;
const img1_new = `<img src={tab.favicon} alt="" style={{ width: 13, height: 13, borderRadius: 2, pointerEvents: 'none' }} onError={(e) => { e.target.onerror = null; e.target.src = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIyNCIgaGVpZ2h0PSIyNCIgdmlld0JveD0iMCAwIDI0IDI0IiBmaWxsPSJub25lIiBzdHJva2U9ImN1cnJlbnRDb2xvciIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiPjxjaXJjbGUgY3g9IjEyIiBjeT0iMTIiIHI9IjEwIi8+PHBhdGggZD0iTTEyIDJhMTUuMyAxNS4zIDAgMCAxIDQgMTAgMTUuMyAxNS4zIDAgMCAxLTQgMTAgMTUuMyAxNS4zIDAgMCAxLTQtMTAgMTUuMyAxNS4zIDAgMCAxIDQtMTB6Ii8+PHBhdGggZD0iTTIgMTJoMjAiLz48L3N2Zz4='; }} />`;
content = content.replace(img1, img1_new);

const img2 = `<img
                                src={tab.favicon}
                                alt=""
                                style={{ width: 12, height: 12, borderRadius: 2, flexShrink: 0 }}
                              />`;
const img2_new = `<img src={tab.favicon} alt="" style={{ width: 12, height: 12, borderRadius: 2, flexShrink: 0 }} onError={(e) => { e.target.onerror = null; e.target.src = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIyNCIgaGVpZ2h0PSIyNCIgdmlld0JveD0iMCAwIDI0IDI0IiBmaWxsPSJub25lIiBzdHJva2U9ImN1cnJlbnRDb2xvciIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiPjxjaXJjbGUgY3g9IjEyIiBjeT0iMTIiIHI9IjEwIi8+PHBhdGggZD0iTTEyIDJhMTUuMyAxNS4zIDAgMCAxIDQgMTAgMTUuMyAxNS4zIDAgMCAxLTQgMTAgMTUuMyAxNS4zIDAgMCAxLTQtMTAgMTUuMyAxNS4zIDAgMCAxIDQtMTB6Ii8+PHBhdGggZD0iTTIgMTJoMjAiLz48L3N2Zz4='; }} />`;
content = content.replace(img2, img2_new);

const img3 = `<img src={tab.favicon} alt="" className="w-3 h-3 rounded-sm" />`;
const img3_new = `<img src={tab.favicon} alt="" className="w-3 h-3 rounded-sm" onError={(e) => { e.target.onerror = null; e.target.src = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIyNCIgaGVpZ2h0PSIyNCIgdmlld0JveD0iMCAwIDI0IDI0IiBmaWxsPSJub25lIiBzdHJva2U9ImN1cnJlbnRDb2xvciIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiPjxjaXJjbGUgY3g9IjEyIiBjeT0iMTIiIHI9IjEwIi8+PHBhdGggZD0iTTEyIDJhMTUuMyAxNS4zIDAgMCAxIDQgMTAgMTUuMyAxNS4zIDAgMCAxLTQgMTAgMTUuMyAxNS4zIDAgMCAxLTQtMTAgMTUuMyAxNS4zIDAgMCAxIDQtMTB6Ii8+PHBhdGggZD0iTTIgMTJoMjAiLz48L3N2Zz4='; }} />`;
content = content.replace(img3, img3_new);

fs.writeFileSync('src/components/BrandWorkspace.jsx', content, 'utf8');
console.log('Replaced');
