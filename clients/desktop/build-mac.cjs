const fs = require('node:fs/promises');
const path = require('node:path');
const {spawnSync} = require('node:child_process');

async function build() {
  const {packager} = await import('@electron/packager');
  const output = path.resolve(__dirname, '../releases/ci-church-crm-mac');
  const source = path.join(output, 'source');
  await fs.mkdir(source, {recursive:true});
  for (const name of ['main.cjs','policy.cjs','offline.html']) {
    await fs.copyFile(path.join(__dirname,name),path.join(source,name));
  }
  await fs.writeFile(path.join(source,'target.json'),JSON.stringify({name:'CI Church CRM',path:'/crm#crm'}));
  await fs.writeFile(path.join(source,'package.json'),JSON.stringify({name:'ci-church-crm',version:'1.0.0',main:'main.cjs',author:'Cyventura',description:'CI Church CRM local test workspace'}));
  const ico = await fs.readFile(path.join(__dirname,'icon.ico'));
  const png = ico.subarray(ico.readUInt32LE(18));
  const head = Buffer.alloc(16);
  head.write('icns');head.writeUInt32BE(png.length+16,4);
  head.write('ic08',8);head.writeUInt32BE(png.length+8,12);
  const icon = path.join(output,'icon.icns');
  await fs.writeFile(icon,Buffer.concat([head,png]));
  for (const arch of ['arm64','x64']) {
    const paths = await packager({dir:source,name:'CI Church CRM',platform:'darwin',arch,
      electronVersion:require('./package.json').devDependencies.electron,
      appBundleId:'com.cyventura.ci-church-crm',appCategoryType:'public.app-category.productivity',
      out:output,overwrite:true,asar:true,prune:false,icon,
      osxSign:false,osxNotarize:false});
    const zip = path.join(output,`CI-Church-CRM-1.0.0-macOS-${arch}.zip`);
    const result=spawnSync('py',['-3',path.join(__dirname,'zip-mac.py'),path.join(paths[0],'CI Church CRM.app'),zip],{stdio:'inherit'});
    if(result.status!==0)throw new Error('Mac ZIP creation failed');
  }
}
build().catch(error=>{console.error(error);process.exitCode=1;});
