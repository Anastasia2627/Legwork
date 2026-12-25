// Explicitly supplied public copy follows the current locale, with English fallback.
// Keep dictionary lookup and HTML escaping in the caller, as before.
export function explicitCopy(locale,en,es,uk){
 return locale==='uk'?uk:locale==='es'?es:en;
}
