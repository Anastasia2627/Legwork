// Stable message keys for shared components. Keep English as the fallback.
const messages={
 'trial.account':{
  en:'Free account required. No payment required.',
  es:'Necesitas una cuenta gratuita. No se requiere pago.',
  uk:'Потрібен безкоштовний акаунт. Без оплати.'
 },
 'bag.add':{en:'Add to bag',es:'Añadir a la cesta',uk:'Додати в кошик'},
 'bag.view':{en:'In bag · View bag',es:'En la cesta · Ver cesta',uk:'У кошику · Переглянути кошик'},
 'upload.type':{
  en:'Only PDF, JPEG, PNG or WebP up to 1 MiB.',
  es:'Solo PDF, JPEG, PNG o WebP de hasta 1 MiB.',
  uk:'Лише PDF, JPEG, PNG або WebP до 1 МіБ.'
 },
 'upload.unconfirmed':{
  en:'Upload could not be confirmed. Check your lesson before uploading again.',
  es:'No se pudo confirmar la subida. Comprueba tu clase antes de volver a subir el archivo.',
  uk:'Не вдалося підтвердити надсилання. Перевірте урок перед повторною спробою.'
 }
};

export function schoolMessage(key,lang){
 const entry=messages[key];
 return entry?.[lang]??entry?.en??'';
}
