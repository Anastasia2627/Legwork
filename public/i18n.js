// Compatibility entry for clients that expect synchronous translation in any language.
// The live UI uses i18n-runtime directly and loads only its selected language.
import {loadLanguage} from './i18n-runtime.js?v=20261227-enes1';
await Promise.all([loadLanguage('es'),loadLanguage('uk')]);
export {translatePage,translateText} from './i18n-runtime.js?v=20261227-enes1';
