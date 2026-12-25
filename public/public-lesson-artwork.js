// Shared decorative, lazy public lesson artwork. Source selection and visibility
// belong to the caller; the renderer's existing attribute escape is required.
export function renderLazyLessonArtwork(src,escapeAttribute){
 return '<img data-lesson-artwork src="'+escapeAttribute(src)+'" alt="" loading="lazy" decoding="async">';
}
