const {app,BrowserWindow,Menu,dialog,shell,session} = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const {pathToFileURL} = require('node:url');
const {ORIGIN,isAppUrl,isExternalUrl} = require('./policy.cjs');
const target = require('./target.json');
// Test origin is available only in an unpackaged developer run, never a shipped EXE.
const testOrigin = !app.isPackaged && process.env.CI_CHURCH_TEST_ORIGIN;
const origin = testOrigin && /^http:\/\/127\.0\.0\.1:\d+$/.test(testOrigin) ? testOrigin : ORIGIN;
const entry = origin + target.path;
app.setName(target.name);
// Both launchers use the same Chromium profile and server sessions. No password is copied.
app.setPath('userData',testOrigin&&process.env.CI_CHURCH_TEST_PROFILE?process.env.CI_CHURCH_TEST_PROFILE:path.join(app.getPath('appData'),'CI Church Shared Workspace'));
app.enableSandbox();
const iconPath=path.join(__dirname,'icon.ico');
let main;
const ownsProfile=app.requestSingleInstanceLock({entryPath:target.path});
if(!ownsProfile)app.quit();
app.on('second-instance',(_event,_argv,_cwd,data)=>{
  if(!main)return;
  if(main.isMinimized())main.restore();main.show();main.focus();
  if(['/crm#crm','/#dashboard'].includes(data?.entryPath))openEntry(data.entryPath);
});
const offlineUrl=pathToFileURL(path.join(__dirname,'offline.html')).href;
async function external(url) {
  if(!isExternalUrl(url))return;
  const {response}=await dialog.showMessageBox(main,{type:'question',title:'Open external link',message:'Open this link in your default application?',detail:url,buttons:['Cancel','Open'],defaultId:0,cancelId:0});
  if(response===1)await shell.openExternal(url);
}
function openEntry(pathname=target.path){main.loadURL(origin+pathname).catch(()=>{});}
if(ownsProfile)app.whenReady().then(()=>{
  const store=session.defaultSession;
  store.setPermissionRequestHandler((_webContents,_permission,callback)=>callback(false));
  store.setPermissionCheckHandler(()=>false);
  store.on('will-download',(_event,item)=>{
    item.setSaveDialogOptions({title:'Save church workspace export',defaultPath:path.join(app.getPath('downloads'),path.basename(item.getFilename()))});
  });
  main=new BrowserWindow({title:target.name,width:1440,height:1000,minWidth:380,minHeight:600,show:false,backgroundColor:'#f3f4ef',...(fs.existsSync(iconPath)?{icon:iconPath}:{}),webPreferences:{nodeIntegration:false,contextIsolation:true,sandbox:true,webSecurity:true,allowRunningInsecureContent:false,spellcheck:true}});
  main.once('ready-to-show',()=>main.show());
  main.webContents.setWindowOpenHandler(({url})=>{if(isAppUrl(url,origin))openEntry(new URL(url).pathname+new URL(url).search+new URL(url).hash);else void external(url);return {action:'deny'};});
  main.webContents.on('will-attach-webview',event=>event.preventDefault());
  for(const eventName of ['will-navigate','will-redirect']) main.webContents.on(eventName,(event,url)=>{if(!isAppUrl(url,origin)){event.preventDefault();void external(url);}});
  main.webContents.on('did-fail-load',(_event,code,_description,url,isMainFrame)=>{
    if(isMainFrame&&code!==-3&&url!==offlineUrl)main.loadFile(path.join(__dirname,'offline.html')).catch(()=>{});
  });
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    {label:'Workspace',submenu:[{label:'CI Church CRM',click:()=>openEntry('/crm#crm')},{label:'ChurchCareHub',click:()=>openEntry('/#dashboard')},{type:'separator'},{label:'Reconnect',accelerator:'CmdOrCtrl+R',click:()=>openEntry()},{type:'separator'},{role:'quit'}]},
    {label:'Edit',submenu:[{role:'undo'},{role:'redo'},{type:'separator'},{role:'cut'},{role:'copy'},{role:'paste'},{role:'selectAll'}]},
    {label:'View',submenu:[{role:'resetZoom'},{role:'zoomIn'},{role:'zoomOut'},{type:'separator'},{role:'togglefullscreen'}]},
    {label:'Help',submenu:[{label:'About '+target.name,click:()=>dialog.showMessageBox(main,{type:'info',title:target.name,message:target.name+' 1.0.0',detail:'Central Islip SDA\nUses the same live interface, accounts, roles and shared records as the web application. Internet access is required.\n\nCRM and ChurchCareHub are available from the Workspace menu.'})}]}
  ]));
  main.on('page-title-updated',event=>{event.preventDefault();main.setTitle(target.name);});
  openEntry();
});
app.on('window-all-closed',()=>app.quit());
