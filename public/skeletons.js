// Reusable route-specific loading shapes. No timers, simulated progress or private data.
const line=(size='medium')=>'<i class="sk-line sk-'+size+'"></i>';
const lines=(count=3)=>'<div class="sk-stack">'+Array.from({length:count},(_,i)=>line(i===count-1?'short':'full')).join('')+'</div>';
const tile=()=>'<div class="sk-tile"><i class="sk-media"></i>'+line('full')+line('short')+'<div class="sk-tile-actions">'+line('short')+'<i class="sk-square"></i></div></div>';
const rows=(n=4)=>'<div class="sk-rows">'+Array.from({length:n},()=>'<div class="sk-row"><i class="sk-square"></i>'+lines(2)+'</div>').join('')+'</div>';
const libraryRow=()=>'<div class="sk-library-row"><i class="sk-media"></i>'+lines(3)+'<i class="sk-library-chevron"></i></div>';
const libraryGroup=()=>'<div class="sk-library-group"><div class="sk-library-group-head"><i class="sk-media"></i>'+lines(3)+'</div><i class="sk-control sk-library-resume"></i><div class="sk-library-disclosure">'+line('short')+'<i class="sk-library-chevron"></i></div></div>';
const profileRow=(control=false,count=1)=>'<div class="sk-profile-row"><i class="sk-profile-icon"></i>'+lines(count)+'<i class="'+(control?'sk-profile-control':'sk-profile-chevron')+'"></i></div>';
const title=()=>'<i class="sk-title"></i>';
const form=()=>'<div class="sk-form">'+title()+line('short')+Array.from({length:3},()=>'<div class="sk-stack">'+line('short')+'<i class="sk-control"></i></div>').join('')+'<i class="sk-control sk-button"></i></div>';
const grid=()=>'<div class="sk-grid">'+Array.from({length:6},tile).join('')+'</div>';
const detail=()=>'<div class="sk-detail"><i class="sk-media"></i><div class="sk-stack">'+title()+line('medium')+lines(4)+'<i class="sk-control sk-button"></i></div></div>';
const dashboard=()=>title()+'<div class="sk-metrics">'+Array.from({length:4},()=>'<div class="sk-metric">'+line('short')+title()+'</div>').join('')+'</div><div class="sk-detail"><i class="sk-chart"></i>'+rows(3)+'</div>'+rows(3);
const shapes={
 home:()=>'<div class="sk-home"><i class="sk-hero"></i><div class="sk-home-copy">'+line('short')+title()+title()+lines(2)+'<i class="sk-control sk-button"></i>'+line('medium')+'</div></div>',
 catalog:()=>'<div class="sk-catalog-heading">'+title()+line('medium')+'</div><div class="sk-catalog-layout"><div class="sk-catalog-products"><div class="sk-toolbar"><i class="sk-control"></i><i class="sk-square"></i></div><div class="sk-catalog-categories">'+Array.from({length:3},()=>line('short')).join('')+'</div><div class="sk-catalog-sort">'+line('short')+line('short')+'</div><div class="sk-grid">'+Array.from({length:8},tile).join('')+'</div></div></div>',
 courses:()=>title()+grid(),
 course:()=>detail()+'<div class="sk-metrics">'+Array.from({length:2},()=>'<div class="sk-metric">'+title()+lines(3)+'<i class="sk-control"></i></div>').join('')+'</div>',
 product:detail,
 mentorship:()=>detail()+form(),
 auth:route=>{const fields=/^forgot-password(?:\/|$)/.test(route)?1:/^register(?:\?|$)/.test(route)?3:2;return '<div class="sk-form">'+title()+line('medium')+Array.from({length:fields},()=>'<div class="sk-stack">'+line('short')+'<i class="sk-control"></i></div>').join('')+'<i class="sk-control sk-button"></i></div>'},
 policy:()=>title()+lines(7)+lines(6),
 study:()=>'<div class="sk-study"><div><div class="sk-study-position">'+line('short')+'<div><i class="sk-square"></i><i class="sk-square"></i></div></div>'+title()+line('short')+'<i class="sk-media"></i><div class="sk-study-actions"><i class="sk-control"></i><i class="sk-square"></i></div><div class="sk-toolbar sk-study-tabs">'+line('short')+line('short')+line('short')+'</div>'+title()+lines(4)+'</div><aside>'+title()+line('short')+'<div class="sk-study-rail">'+Array.from({length:5},()=>'<div><i class="sk-study-dot"></i>'+lines(2)+'</div>').join('')+'</div></aside></div>',
 checkout:()=>'<div class="sk-checkout"><div class="sk-checkout-order"><div class="sk-checkout-block">'+title()+rows(1)+'</div><div class="sk-checkout-block sk-checkout-promo">'+line('medium')+'</div></div><div class="sk-checkout-decision"><div class="sk-checkout-block sk-checkout-method">'+title()+rows(1)+'</div><div class="sk-checkout-total">'+line('medium')+title()+'</div><i class="sk-control"></i></div></div>',
 status:()=>'<div class="sk-status"><i class="sk-square"></i>'+title()+lines(3)+'</div>',
 overview:dashboard,
 explore:()=>'<div class="sk-explore-head">'+title()+'<div class="sk-explore-icons"><i class="sk-square"></i><i class="sk-square"></i></div></div><div class="sk-explore-tabs">'+Array.from({length:3},()=>line('short')).join('')+'</div><div class="sk-explore-program"><i class="sk-media"></i>'+lines(2)+'<i class="sk-explore-chevron"></i></div><i class="sk-explore-section-title"></i><div class="sk-explore-grid">'+Array.from({length:4},()=>'<div class="sk-explore-row"><i class="sk-media"></i><div class="sk-explore-card-copy">'+lines(2)+line('short')+'<div class="sk-explore-card-footer">'+line('short')+'<i class="sk-square"></i></div></div></div>').join('')+'</div><i class="sk-explore-section-title"></i><div class="sk-explore-mentor"><i class="sk-square"></i>'+lines(2)+'<i class="sk-explore-chevron"></i></div>',
 lessons:()=>'<div class="sk-library-head">'+title()+'<div class="sk-library-icons"><i class="sk-square"></i><i class="sk-square"></i></div></div><div class="sk-library-tabs">'+Array.from({length:5},()=>line('short')).join('')+'</div><div class="sk-library-rows"><i class="sk-library-section-title"></i>'+libraryGroup()+'<i class="sk-library-section-title"></i>'+Array.from({length:3},()=>'<div class="sk-library-lesson-row">'+libraryRow()+'<i class="sk-library-save"></i></div>').join('')+'</div>',
 achievements:()=>title()+'<div class="sk-award-layout"><div class="sk-award-hero"><div class="sk-award-metric-row">'+Array.from({length:2},()=>'<div>'+line('medium')+'<i class="sk-award-number"></i></div>').join('')+'</div>'+line('short')+'<div class="sk-award-week">'+Array.from({length:7},()=>'<i></i>').join('')+'</div></div><div class="sk-award-earned">'+line('medium')+'<div class="sk-award-medals">'+Array.from({length:3},()=>'<div><i class="sk-medal"></i>'+line('medium')+'</div>').join('')+'</div></div><div class="sk-award-calendar">'+line('medium')+'<div class="sk-award-month"><i></i>'+line('medium')+'<i></i></div><div class="sk-award-calendar-grid">'+Array.from({length:35},()=>'<i></i>').join('')+'</div></div></div>',
 profile:()=>title()+'<div class="sk-profile-identity"><i class="sk-profile-avatar"></i>'+lines(3)+'<i class="sk-profile-chevron"></i></div><div class="sk-profile-group"><i class="sk-profile-group-title"></i>'+Array.from({length:4},()=>profileRow()).join('')+'</div><div class="sk-profile-group"><i class="sk-profile-group-title"></i>'+profileRow()+profileRow()+profileRow(true)+profileRow(true,3)+profileRow()+'</div><div class="sk-profile-signout"><i class="sk-profile-icon"></i>'+line('short')+'</div>',
 homework:()=>title()+'<div class="sk-homework-tabs">'+Array.from({length:3},()=>line('short')).join('')+'</div><div class="sk-homework-group-head">'+line('medium')+line('short')+'</div><div class="sk-homework-queue">'+Array.from({length:5},()=>'<div class="sk-homework-row"><i class="sk-homework-number"></i>'+lines(2)+'<i class="sk-homework-chevron"></i></div>').join('')+'</div>',
 reviews:()=>title()+rows(4),
 orders:()=>title()+'<div class="sk-purchase-tabs">'+Array.from({length:4},()=>line('short')).join('')+'</div><div class="sk-purchase-ledger"><div>'+title()+'<div class="sk-purchase-pending">'+line('medium')+lines(3)+'<i class="sk-control"></i></div></div><div>'+title()+Array.from({length:3},()=>'<div class="sk-purchase-row">'+lines(2)+'<div>'+line('short')+line('medium')+'</div></div>').join('')+'</div></div>',
 admin:dashboard,
 table:()=>title()+rows(6),
 panel:()=>rows(4)
};
export function skeletonKind(route,tab='overview'){
 const path=String(route||'').split(/[?#]/)[0];
 if(!path)return 'home';
 if(path==='shop')return 'catalog';
 if(path==='courses')return 'courses';
 if(/^course(?:\/|$)/.test(path))return 'course';
 if(/^(lesson|bundle)\//.test(path))return 'product';
 if(/^mentorship/.test(path))return 'mentorship';
 if(/^(login|register|forgot-password|reset-password)(?:\/|$)/.test(path))return 'auth';
 if(/^policy\//.test(path))return 'policy';
 if(/^study\//.test(path))return 'study';
 if(path==='checkout')return 'checkout';
 if(/^(payment|verify-email|verify-certificate|unsubscribe)\//.test(path))return 'status';
 if(/^admin(?:\/|$)/.test(path))return path.endsWith('/overview')||path==='admin'?'admin':'table';
 if(path==='account')return Object.hasOwn(shapes,tab)?tab:'overview';
 return 'panel';
}
const safe=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function skeletonMarkup(kind,label,route=''){
 const key=Object.hasOwn(shapes,kind)?kind:'panel';
 return '<section class="route-skeleton sk-layout-'+key+'" data-skeleton="'+key+'" role="status" aria-label="'+safe(label)+'"><div class="sk-content" aria-hidden="true">'+shapes[key](String(route))+'</div></section>';
}
