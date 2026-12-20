const assert=require('node:assert/strict');
const Module=require('node:module');
const original=Module._load;
let uploaded=false;
const match={home:'Arsenal',away:'Chelsea',comp:'Premier League',venue:'Emirates Stadium',when:'2026-12-20T17:30:00.000Z',matchId:'fixture-1',leagueId:'league-1'};
const store={
  upload:async(req,res)=>{uploaded=true;res.statusCode=200;res.end('uploaded');},
  readMetadata:async id=>id==='share123'?match:null,
  readImage:async id=>id==='share123'?{buf:Buffer.from('poster-bytes'),type:'image/jpeg'}:null,
  _cards:new Map()
};
Module._load=function(name,parent,isMain){if(name==='../share-card.js'&&parent.filename.endsWith('/lib/handlers/share.js'))return store;return original.apply(this,arguments);};
const handler=require('../lib/handlers/share');
function response(){return{headers:{},setHeader(k,v){this.headers[k]=v;},end(v){this.body=v;return this;}};}
(async()=>{
 let res=response();await handler({method:'POST',url:'/api/share?action=upload',query:{action:'upload'},headers:{}},res);assert.equal(uploaded,true);assert.equal(res.body,'uploaded');
 res=response();await handler({method:'GET',url:'/api/share?id=share123',headers:{host:'nancy-flix-08.vercel.app','x-forwarded-proto':'https'}},res);
 const html=String(res.body);assert.match(html,/<title>Arsenal vs Chelsea · Premier League · NANCYFLIX<\/title>/);assert.match(html,/property="og:image" content="https:\/\/nancy-flix-08\.vercel\.app\/api\/share\?img=1&amp;id=share123"/);assert.match(html,/property="og:image:type" content="image\/jpeg"/);assert.match(html,/Emirates Stadium/);assert.match(html,/fixture-1/);
 res=response();await handler({method:'GET',url:'/api/share?img=1&id=share123',headers:{}},res);assert.equal(res.headers['Content-Type'],'image/jpeg');assert.equal(String(res.body),'poster-bytes');
 console.log('Match sharing flow passed: upload route, durable metadata lookup, per-match OG tags and poster image response.');
})().catch(e=>{Module._load=original;console.error(e);process.exit(1);}).finally(()=>{Module._load=original;});
