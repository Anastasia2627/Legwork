import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

// Register teardown immediately so subsequent fixture setup failures cannot leak files.
export async function temporaryDirectory(t,prefix){
 const directory=await mkdtemp(join(tmpdir(),prefix));
 t.after(()=>rm(directory,{recursive:true,force:true}));
 return directory;
}
