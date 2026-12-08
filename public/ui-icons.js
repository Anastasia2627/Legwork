// Local Lucide SVG paths, retrieved from github.com/lucide-icons/lucide/icons. See /licenses/lucide.txt.
const paths=Object.freeze({"chevron-left":"<path d=\"m15 18-6-6 6-6\"/>","chevron-right":"<path d=\"m9 18 6-6-6-6\"/>","search":"<path d=\"m21 21-4.34-4.34\"/><circle cx=\"11\" cy=\"11\" r=\"8\"/>","bell":"<path d=\"M10.268 21a2 2 0 0 0 3.464 0\"/><path d=\"M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326\"/>","external-link":"<path d=\"M15 3h6v6\"/><path d=\"M10 14 21 3\"/><path d=\"M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6\"/>","pencil":"<path d=\"M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z\"/><path d=\"m15 5 4 4\"/>","image":"<rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\" ry=\"2\"/><circle cx=\"9\" cy=\"9\" r=\"2\"/><path d=\"m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21\"/>","sliders-horizontal":"<path d=\"M10 5H3M12 19H3M14 3v4M16 17v4M21 12h-9M21 19h-5M21 5h-7M8 10v4M8 12H3\"/>","columns-3":"<rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\"/><path d=\"M9 3v18M15 3v18\"/>","download":"<path d=\"M12 15V3\"/><path d=\"M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4\"/><path d=\"m7 10 5 5 5-5\"/>","x":"<path d=\"M18 6 6 18m0-12 12 12\"/>","info":"<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M12 16v-4M12 8h.01\"/>","circle-alert":"<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M12 8v4m0 4h.01\"/>","circle-check":"<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"m16 9-5.5 5.5L8 12\"/>"});
function drawSvg(path,size,cssClass){return '<svg class="'+cssClass+'" aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+path+'</svg>'}
export function icon(name,size=18){return drawSvg(paths[name]||paths.info,size,'ui-icon')}
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function iconButton(name,label,attrs=''){return '<button type="button" class="studio-icon-button" aria-label="'+escape(label)+'" title="'+escape(label)+'" '+attrs+'>'+icon(name)+'</button>'}

// Legacy LEGWORK workspace glyphs use the same renderer and stroke as vendored Lucide paths.
const workspacePaths=Object.freeze({language:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18"/>',security:'<path d="M12 3 4 6v6c0 5 4 8 8 9 4-1 8-4 8-9V6z"/><path d="m9 12 2 2 4-4"/>',sessions:'<rect x="3" y="4" width="13" height="12" rx="2"/><rect x="17" y="9" width="5" height="12" rx="1"/><path d="M7 20h5"/>',email:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 6 9 7 9-7"/>',privacy:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',overview:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',lessons:'<path d="M4 5h6v15H4zM14 5h6v15h-6zM7 9h1m9 0h1"/>',homework:'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6m-6 4h6m-6 4 2 2 4-4"/>',reviews:'<path d="M20 11a8 8 0 0 1-8 8H5l1.7-3.4A8 8 0 1 1 20 11Z"/><path d="M9 11h6"/>',achievements:'<path d="m12 2 4 3 5 1-1 5 1 5-5 1-4 3-4-3-5-1 1-5-1-5 5-1Z"/><path d="m9 11 2 2 4-4"/>',orders:'<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 9h16m-11 6h6"/>',profile:'<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>'});
const studioPaths=Object.freeze({
 overview:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
 video:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m10 9 5 3-5 3z"/>',
 homework:'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6m-6 4h6m-6 4h3"/>',
 certificates:'<circle cx="12" cy="9" r="6"/><path d="m8 14-2 7 6-3 6 3-2-7"/>',
 mentorship:'<path d="M4 4h16v12H9l-5 4zM8 9h8m-8 3h5"/>',
 marketing:'<path d="M3 10v4h4l12 5V5L7 10zM7 14l2 6h3"/>',
 school:'<path d="M12 5v15M3 4h4a5 5 0 0 1 5 4 5 5 0 0 1 5-4h4v15h-4a5 5 0 0 0-5 2 5 5 0 0 0-5-2H3z"/>',
 students:'<circle cx="9" cy="7" r="3"/><path d="M3 20v-3a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v3M16 4a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 5v2"/>',
 business:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18M7 15h4"/>',
 website:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M8 9V4"/>',
 system:'<path d="m12 3 8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="m9 12 2 2 4-4"/>',
 search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',
 bell:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>'
});
export const workspaceGlyph=(key,size=20)=>drawSvg(workspacePaths[key]||workspacePaths.overview,size,'student-nav-icon');
export const studioGlyph=(key,size=19)=>drawSvg(studioPaths[key]||studioPaths.overview,size,'ui-icon');
