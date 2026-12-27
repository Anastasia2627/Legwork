export function csvCell(value){
 const text=String(value??'');
 const safe=/^\s*[=+@-]/.test(text)?"'"+text:text;
 return '"'+safe.replaceAll('"','""')+'"';
}

export function downloadCsv(name,rows){
 const csv=rows.map(row=>row.map(csvCell).join(',')).join('\r\n');
 const blob=new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'});
 const url=URL.createObjectURL(blob);
 try{
  const link=document.createElement('a');
  link.href=url;
  link.download=name+'.csv';
  link.click();
 }finally{setTimeout(()=>URL.revokeObjectURL(url),1000)}
}
