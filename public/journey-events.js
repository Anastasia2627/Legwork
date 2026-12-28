// Only these coarse milestones can be reported. No route, query, product,
// buyer, price or order identifiers are included in the payload.
export const journeyEvents=[
 ['landing','Home','Inicio','Головна'],
 ['catalog','Catalog','Catálogo','Каталог'],
 ['course','Course','Curso','Курс'],
 ['lesson_view','Lesson details','Detalles de clase','Сторінка уроку'],
 ['bundle_view','Bundle details','Detalles del paquete','Сторінка комплекту'],
 ['mentorship','Mentorship','Mentoría','Менторство'],
 ['free_entry','Free lesson entry','Acceso a clase gratuita','Перехід до безкоштовного уроку'],
 ['add_to_bag','Added to bag','Añadido a la cesta','Додано в кошик'],
 ['bag_view','Bag opened','Cesta abierta','Кошик відкрито'],
 ['checkout','Checkout viewed','Página de pago','Оформлення замовлення'],
 ['payment_confirmed_view','Payment confirmation viewed','Confirmación de pago vista','Перегляд підтвердження оплати'],
 ['study','Study opened','Clase abierta','Перегляд уроку'],
 ['lesson_completed','Lesson marked completed','Clase completada','Урок завершено'],
 ['read_timeout','Loading timed out','Tiempo de espera agotado','Час завантаження вичерпано'],
 ['service_error','Server error','Error del servidor','Помилка сервера']
];
export const journeyKeys=journeyEvents.map(([key])=>key);

export function pageEvent(route,root){
 const page=route.replace(/^es(?:\/|$)/,'').replace(/\/$/,'');
 if(!page)return 'landing';
 if(page==='shop')return 'catalog';
 if(/^courses?(?:\/|$)/.test(page))return 'course';
 if(page==='mentorship')return 'mentorship';
 if(/^lesson\/\d+$/.test(page)&&root.querySelector('.lesson-landing'))return 'lesson_view';
 if(/^bundle\/\d+$/.test(page)&&root.querySelector('.bundle-detail'))return 'bundle_view';
 if(page==='checkout'&&root.querySelector('#continueCheckout'))return 'checkout';
 if(page.startsWith('study/')&&root.querySelector('.study-content'))return 'study';
 return null;
}
