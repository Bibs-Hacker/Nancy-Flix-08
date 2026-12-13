/* Deterministic NANCYFLIX 8.11.0 build. */
const fs=require('fs');const path=require('path');
const ROOT=path.resolve(__dirname,'..');const OUTPUT=path.join(ROOT,'public');
const APP_VERSION='8.11.1';
const config=JSON.parse(fs.readFileSync(path.join(ROOT,'vercel.json'),'utf8'));
const version=JSON.parse(fs.readFileSync(path.join(ROOT,'version.json'),'utf8'));
const html=fs.readFileSync(path.join(ROOT,'index.html'),'utf8');
const pkg=JSON.parse(fs.readFileSync(path.join(ROOT,'package.json'),'utf8'));
const sw=fs.readFileSync(path.join(ROOT,'sw.js'),'utf8');
if(version.version!==APP_VERSION||pkg.version!==APP_VERSION||!html.includes("const APP_VERSION = '8.11.1';")||!sw.includes("const APP_VERSION = '8.11.1';"))throw Error('Version mismatch: package.json, version.json, index.html and sw.js must all match '+APP_VERSION+'.');

const apiDir=path.join(ROOT,'api');
if(!fs.existsSync(path.join(apiDir,'index.js')))throw Error('Missing api/index.js. Upload the repair ZIP to the repository root.');
const apiEntries=fs.readdirSync(apiDir,{withFileTypes:true}).map(e=>e.name).filter(n=>n!=='index.js');
if(apiEntries.length){
 throw Error('STALE VERCEL API FILES FOUND: '+apiEntries.join(', ')+'. Delete these old files/folders from GitHub repository api/; Vercel discovers API routes before npm run build, so build-time cleanup is too late. Keep ONLY api/index.js, then commit and redeploy.');
}
const required=['auth-code','discovery','entitlement','football','football-alt','kids','live','livecheck','mpesa','share','sportsrc','stripe-verify','tmdb','welcome','moviebox'];
for(const name of required)if(!fs.existsSync(path.join(ROOT,'lib','handlers',name+'.js')))throw Error('Missing lib/handlers/'+name+'.js');
if(!fs.existsSync(path.join(ROOT,'lib','security.js')))throw Error('Missing lib/security.js');
if(config.outputDirectory!=='public')throw Error('Vercel Output Directory must be public.');

fs.rmSync(OUTPUT,{recursive:true,force:true});fs.mkdirSync(OUTPUT,{recursive:true});
for(const name of ['index.html','version.json','sw.js','manifest.webmanifest','kids-catalogue.json','og-share.jpg'])fs.copyFileSync(path.join(ROOT,name),path.join(OUTPUT,name));
for(const name of ['assets','icons','audio'])fs.cpSync(path.join(ROOT,name),path.join(OUTPUT,name),{recursive:true});
fs.mkdirSync(path.join(OUTPUT,'lib'));fs.copyFileSync(path.join(ROOT,'lib','football-state.js'),path.join(OUTPUT,'lib','football-state.js'));
if(fs.existsSync(path.join(OUTPUT,'lib','security.js'))||fs.existsSync(path.join(OUTPUT,'lib','handlers')))throw Error('Private server code must never be published.');
console.log('NANCYFLIX '+APP_VERSION+' / '+version.deploymentRevision);
console.log('Public app copied to public. Server functions: 1. Original API routes retained: 17.');
console.log('Credentials remain host environment variables, not static assets.');
