// Original doodle stickers, drawn for this app. Each is SVG markup on a 100x100 box.

const ink = '#4a3f35'
const s = `stroke="${ink}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"`

const wrap = (inner: string) => `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">${inner}</svg>`

const label = (text: string, fill: string, size = 17) =>
  wrap(`<g transform="rotate(-4 50 50)"><rect x="4" y="30" width="92" height="40" rx="8" fill="${fill}" ${s}/>
  <rect x="34" y="22" width="32" height="14" fill="#e8d9b5" opacity=".85" transform="rotate(6 50 29)"/>
  <text x="50" y="57" text-anchor="middle" font-family="Caveat, cursive" font-weight="700" font-size="${size}" fill="${ink}">${text}</text></g>`)

export type StickerDef = { id: string; name: string; group: 'doodles' | 'words' | 'planner'; svg: string }

export const STICKERS: StickerDef[] = [
  { id: 'sun', name: 'Sun', group: 'doodles', svg: wrap(`<g ${s}>${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<line x1="50" y1="12" x2="50" y2="22" transform="rotate(${a} 50 50)"/>`).join('')}</g>
    <circle cx="50" cy="50" r="20" fill="#f7cf7a" ${s}/><circle cx="43" cy="48" r="2" fill="${ink}"/><circle cx="57" cy="48" r="2" fill="${ink}"/>
    <path d="M44 56 q6 5 12 0" fill="none" ${s}/><circle cx="38" cy="55" r="3" fill="#f2a0a0" opacity=".7"/><circle cx="62" cy="55" r="3" fill="#f2a0a0" opacity=".7"/>`) },
  { id: 'heart', name: 'Heart', group: 'doodles', svg: wrap(`<path d="M50 82 C20 62 12 45 20 32 C28 20 44 22 50 34 C56 22 72 20 80 32 C88 45 80 62 50 82Z" fill="#f2a7a7" ${s}/>
    <path d="M30 36 q3-6 9-6" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".8"/>`) },
  { id: 'star', name: 'Star', group: 'doodles', svg: wrap(`<path d="M50 12 L60 38 L88 39 L66 56 L74 84 L50 68 L26 84 L34 56 L12 39 L40 38Z" fill="#f6d77a" ${s}/>`) },
  { id: 'daisy', name: 'Daisy', group: 'doodles', svg: wrap(`${[0, 60, 120, 180, 240, 300].map((a) => `<ellipse cx="50" cy="28" rx="11" ry="17" fill="#f7c5cf" ${s} transform="rotate(${a} 50 50)"/>`).join('')}
    <circle cx="50" cy="50" r="12" fill="#f5cf6b" ${s}/>`) },
  { id: 'tulip', name: 'Tulip', group: 'doodles', svg: wrap(`<path d="M50 52 L50 92" ${s}/><path d="M50 78 q-18-4-22-20 q16 2 22 14" fill="#9fcb96" ${s}/>
    <path d="M32 22 L40 34 L50 18 L60 34 L68 22 Q72 50 50 54 Q28 50 32 22Z" fill="#ee9aa6" ${s}/>`) },
  { id: 'sprig', name: 'Leafy sprig', group: 'doodles', svg: wrap(`<path d="M30 90 Q50 50 70 12" fill="none" ${s}/>
    ${[[38, 72, -40], [46, 56, -40], [55, 40, -40], [62, 26, -40]].map(([x, y, r]) => `<ellipse cx="${x - 8}" cy="${y - 4}" rx="9" ry="5" fill="#a9d0a0" ${s} transform="rotate(${r} ${x} ${y})"/><ellipse cx="${x + 9}" cy="${y + 3}" rx="9" ry="5" fill="#bfdcb3" ${s} transform="rotate(${-r - 20} ${x} ${y})"/>`).join('')}`) },
  { id: 'coffee', name: 'Coffee', group: 'doodles', svg: wrap(`<path d="M40 12 q-5 6 0 12 q5 6 0 12 M54 12 q-5 6 0 12 q5 6 0 12" fill="none" ${s} opacity=".6"/>
    <path d="M22 42 h48 v26 a16 16 0 0 1 -16 16 h-16 a16 16 0 0 1 -16 -16z" fill="#d8b28c" ${s}/>
    <path d="M70 48 h6 a10 10 0 0 1 0 20 h-7" fill="none" ${s}/><path d="M40 60 c-4-6 6-8 6-2 c0-6 10-4 6 2 l-6 6z" fill="#f2a7a7" stroke="none"/>`) },
  { id: 'books', name: 'Books', group: 'doodles', svg: wrap(`<rect x="16" y="64" width="68" height="16" rx="3" fill="#9cc7d8" ${s}/><rect x="22" y="48" width="58" height="16" rx="3" fill="#f3c47a" ${s}/>
    <rect x="18" y="32" width="62" height="16" rx="3" fill="#c7b2e0" ${s}/><path d="M28 32 v16 M70 48 v16 M26 64 v16" ${s}/>
    <path d="M58 32 L58 18 L64 24 L70 18 L70 32" fill="#f2a7a7" ${s}/>`) },
  { id: 'cloud', name: 'Cloud', group: 'doodles', svg: wrap(`<path d="M24 70 a14 14 0 0 1 2-28 a18 18 0 0 1 34-6 a14 14 0 0 1 20 12 a11 11 0 0 1 -2 22z" fill="#fff" ${s}/>
    <circle cx="44" cy="56" r="2" fill="${ink}"/><circle cx="58" cy="56" r="2" fill="${ink}"/><path d="M47 62 q4 3 8 0" fill="none" ${s}/>
    <path d="M36 80 v6 M52 80 v8 M68 80 v6" stroke="#8ec3e0" stroke-width="3" stroke-linecap="round"/>`) },
  { id: 'moon', name: 'Moon', group: 'doodles', svg: wrap(`<path d="M60 16 a34 34 0 1 0 22 52 a28 28 0 1 1 -22 -52z" fill="#f3dc8f" ${s}/>
    <path d="M78 20 l2 6 l6 2 l-6 2 l-2 6 l-2-6 l-6-2 l6-2z" fill="#c7b2e0" ${s} stroke-width="2"/><circle cx="36" cy="58" r="3" fill="#e9c86a"/>`) },
  { id: 'sparkle', name: 'Sparkle', group: 'doodles', svg: wrap(`<path d="M50 10 Q54 46 90 50 Q54 54 50 90 Q46 54 10 50 Q46 46 50 10Z" fill="#cdb9ea" ${s}/>
    <path d="M80 14 l2 5 l5 2 l-5 2 l-2 5 l-2-5 l-5-2 l5-2z" fill="#f6d77a" ${s} stroke-width="2"/>`) },
  { id: 'plant', name: 'House plant', group: 'doodles', svg: wrap(`<path d="M50 60 Q30 40 22 22 Q44 28 50 56 M50 60 Q70 40 80 26 Q58 30 50 56 M50 60 Q48 36 52 14 Q60 38 50 58" fill="#a9d0a0" ${s}/>
    <path d="M30 60 h40 l-6 30 h-28z" fill="#e7a98a" ${s}/><path d="M30 66 h40" ${s}/>`) },
  { id: 'letter', name: 'Letter', group: 'doodles', svg: wrap(`<rect x="14" y="28" width="72" height="48" rx="4" fill="#fbf3e2" ${s}/><path d="M14 30 L50 58 L86 30" fill="none" ${s}/>
    <path d="M50 66 c-5-7 7-10 7-2 c0-8 12-5 7 2 l-7 7z" transform="translate(-7 -2)" fill="#ee9aa6" ${s} stroke-width="2"/>`) },
  { id: 'water', name: 'Water glass', group: 'doodles', svg: wrap(`<path d="M28 18 h44 l-6 66 h-32z" fill="#fff" ${s}/><path d="M31 44 h38 l-3.6 40 h-30.8z" fill="#a9d6ee" opacity=".9"/>
    <path d="M28 18 h44 l-6 66 h-32z" fill="none" ${s}/><circle cx="44" cy="60" r="3" fill="#fff"/><circle cx="54" cy="70" r="2" fill="#fff"/>`) },
  { id: 'weights', name: 'Workout', group: 'doodles', svg: wrap(`<rect x="30" y="46" width="40" height="8" rx="3" fill="#d9d2c5" ${s}/><rect x="14" y="32" width="12" height="36" rx="4" fill="#9ccbd6" ${s}/>
    <rect x="74" y="32" width="12" height="36" rx="4" fill="#9ccbd6" ${s}/><rect x="24" y="38" width="8" height="24" rx="3" fill="#c3e1e8" ${s}/><rect x="68" y="38" width="8" height="24" rx="3" fill="#c3e1e8" ${s}/>`) },
  { id: 'music', name: 'Music', group: 'doodles', svg: wrap(`<path d="M38 70 V24 L76 16 V62" fill="none" ${s}/><path d="M38 24 L76 16 V28 L38 36z" fill="${ink}"/>
    <ellipse cx="30" cy="72" rx="10" ry="8" fill="#c7b2e0" ${s}/><ellipse cx="68" cy="64" rx="10" ry="8" fill="#f2a7a7" ${s}/>`) },
  { id: 'rainbow', name: 'Rainbow', group: 'doodles', svg: wrap(`<path d="M12 74 a38 38 0 0 1 76 0" fill="none" stroke="#f2a7a7" stroke-width="9"/><path d="M22 74 a28 28 0 0 1 56 0" fill="none" stroke="#f6d77a" stroke-width="9"/>
    <path d="M32 74 a18 18 0 0 1 36 0" fill="none" stroke="#a9d0a0" stroke-width="9"/><path d="M8 74 a42 42 0 0 1 84 0 M36 74 a14 14 0 0 1 28 0" fill="none" ${s}/>
    <path d="M6 78 a8 8 0 0 1 16-4 a6 6 0 0 1 8 6 h-26z M70 78 a8 8 0 0 1 16-4 a6 6 0 0 1 8 6 h-26z" fill="#fff" ${s}/>`) },
  { id: 'cake', name: 'Birthday cake', group: 'doodles', svg: wrap(`<rect x="20" y="50" width="60" height="32" rx="4" fill="#f7d6dc" ${s}/><path d="M20 60 q7 7 15 0 q7 7 15 0 q7 7 15 0 q7 7 15 0" fill="#fff" ${s}/>
    <path d="M50 50 v-14" ${s}/><path d="M50 22 q6 6 0 12 q-6-6 0-12z" fill="#f6c46a" ${s} stroke-width="2"/>`) },
  { id: 'clip', name: 'Paper clip', group: 'planner', svg: wrap(`<path d="M40 86 V28 a12 12 0 0 1 24 0 V74 a7 7 0 0 1 -14 0 V34" fill="none" stroke="#e59aa8" stroke-width="5" stroke-linecap="round"/>`) },
  { id: 'pin', name: 'Push pin', group: 'planner', svg: wrap(`<path d="M50 60 L50 90" ${s}/><path d="M34 22 h32 l-4 18 l10 14 h-44 l10-14z" fill="#9ccbd6" ${s}/>`) },
  { id: 'note', name: 'Sticky note', group: 'planner', svg: wrap(`<path d="M14 14 h72 v56 l-16 16 h-56z" fill="#fbe9a0" ${s}/><path d="M86 70 h-16 v16" fill="#f1d77c" ${s}/>
    <path d="M24 32 h48 M24 46 h40 M24 60 h30" stroke="#d9c06a" stroke-width="2"/>`) },
  { id: 'check', name: 'Done', group: 'planner', svg: wrap(`<circle cx="50" cy="50" r="34" fill="#cfe7c8" ${s}/><path d="M34 52 l11 11 l22-26" fill="none" ${s} stroke-width="5"/>`) },
  { id: 'tape-pink', name: 'Pink tape', group: 'planner', svg: wrap(`<path d="M4 38 l92 -8 l2 24 l-92 8z" fill="#f2b8c0" opacity=".85"/><path d="M14 37 l4 23 M30 36 l4 23 M46 34 l4 23 M62 33 l4 23 M78 31 l4 23" stroke="#fff" stroke-width="3" opacity=".6"/>`) },
  { id: 'tape-sage', name: 'Sage tape', group: 'planner', svg: wrap(`<path d="M4 36 l92 6 l-2 24 l-92 -6z" fill="#b9d6b4" opacity=".85"/>${[14, 30, 46, 62, 78].map((x) => `<circle cx="${x}" cy="${48 + (x - 50) * 0.06}" r="3" fill="#fff" opacity=".7"/>`).join('')}`) },
  { id: 'w-yougotthis', name: 'you got this', group: 'words', svg: label('you got this!', '#fde2b8', 16) },
  { id: 'w-selfcare', name: 'self care', group: 'words', svg: label('self care', '#dcecd6') },
  { id: 'w-today', name: 'today', group: 'words', svg: label('today ✿', '#f7d6dc', 20) },
  { id: 'w-remember', name: 'remember', group: 'words', svg: label('remember', '#d9eaf4', 19) },
  { id: 'w-yay', name: 'yay', group: 'words', svg: label('yay!!', '#fbe9a0', 22) },
  { id: 'w-rest', name: 'rest day', group: 'words', svg: label('rest day', '#e6dcf3', 19) },
  { id: 'w-grateful', name: 'grateful', group: 'words', svg: label('grateful for…', '#f9dcd0', 15) },
  { id: 'w-goals', name: 'goals', group: 'words', svg: label('goals', '#d6efe8', 22) },
]

export const STICKER_MAP: Record<string, StickerDef> = Object.fromEntries(STICKERS.map((x) => [x.id, x]))

export const MOODS = [
  { value: 1, label: 'rough', face: 'M38 66 q12-9 24 0', color: '#e8a3a3' },
  { value: 2, label: 'meh', face: 'M38 64 h24', color: '#f1c48d' },
  { value: 3, label: 'okay', face: 'M38 62 q12 5 24 0', color: '#f3dc8f' },
  { value: 4, label: 'good', face: 'M37 60 q13 10 26 0', color: '#b8d9a8' },
  { value: 5, label: 'great', face: 'M36 58 q14 16 28 0z', color: '#9fd3c7' },
]
