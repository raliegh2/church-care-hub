const fs=require('node:fs');
const path=require('node:path');
const {spawnSync}=require('node:child_process');
const targets=[{id:'ci-church-crm',name:'CI Church CRM',path:'/crm#crm',file:'CI-Church-CRM-1.0.0-Windows-x64.exe'},{id:'churchcarehub',name:'ChurchCareHub',path:'/#dashboard',file:'ChurchCareHub-1.0.0-Windows-x64.exe'}];
for(const target of targets){
  fs.writeFileSync(path.join(__dirname,'target.json'),JSON.stringify({name:target.name,path:target.path},null,2));
  const result=spawnSync(process.execPath,[require.resolve('electron-builder/out/cli/cli.js'),'--win','portable','--x64','--config.appId=com.cyventura.'+target.id,'--config.productName='+target.name,'--config.win.artifactName='+target.file,'--config.directories.output='+path.resolve(__dirname,'../releases',target.id)],{cwd:__dirname,stdio:'inherit'});
  if(result.status!==0)process.exit(result.status||1);
}
fs.writeFileSync(path.join(__dirname,'target.json'),JSON.stringify({name:targets[0].name,path:targets[0].path},null,2));
