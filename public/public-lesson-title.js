// Remove only the terminal editorial marker; never alter the stored catalog title.
// Callers retain their original string validation/coercion and HTML escaping.
export function stripFreeDemoSuffix(title){
 return title.replace(/\s*\(Free Demo\)\s*$/i,'');
}
