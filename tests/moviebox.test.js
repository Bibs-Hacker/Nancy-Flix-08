const assert=require('node:assert/strict');
const handler=require('../lib/handlers/moviebox');
const response=()=>({headers:{},statusCode:200,setHeader(k,v){this.headers[k]=v;},status(c){this.statusCode=c;return this;},json(v){this.body=v;return this;}});
(async()=>{
 const oldFetch=global.fetch;let requested='';
 global.fetch=async url=>{requested=String(url);return {ok:true,status:200,json:async()=>({success:true,data:{title:'Test Film',download:{qualities:['480p','720p'],url:'https://cdn.example.test/file.mp4'}}})};};
 let res=response();await handler({method:'GET',query:{subjectId:'5608459269503862552',detailPath:'avengers-QExqQyMNiG6',se:'2',ep:'3'}},res);
 assert.equal(res.statusCode,200);assert.equal(res.body.data.title,'Test Film');const u=new URL(requested);assert.equal(u.searchParams.get('action'),'download');assert.equal(u.searchParams.get('se'),'2');assert.equal(u.searchParams.get('ep'),'3');
 res=response();await handler({method:'GET',query:{subjectId:'bad',detailPath:'x'}},res);assert.equal(res.statusCode,400);
 res=response();await handler({method:'POST',query:{}},res);assert.equal(res.statusCode,405);
 global.fetch=oldFetch;console.log('MovieBox adapter tests passed: validated references, movie/episode parameters and provider response forwarding.');
})().catch(e=>{global.fetch=oldFetch;console.error(e);process.exit(1);});
