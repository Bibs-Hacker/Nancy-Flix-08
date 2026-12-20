const assert=require('node:assert/strict');
const Module=require('node:module');
const original=Module._load;
let authCalls=0,commits=0;
const user={uid:'u1',email:'member@example.com',displayName:'Member One',photoURL:null,emailVerified:true,disabled:false,metadata:{creationTime:'2026-01-01T00:00:00Z',lastSignInTime:'2026-12-20T08:00:00Z'}};
const admin={apps:[],credential:{cert:x=>x},initializeApp:o=>{admin.apps.push({options:o});},app:()=>admin.apps[0],
 auth:()=>({verifyIdToken:async token=>{authCalls++;if(token==='bad')throw Error('bad');return{email:'devbriannova@gmail.com',email_verified:true};},listUsers:async()=>({users:[user],pageToken:undefined})}),
 firestore:()=>({collection:name=>({doc:id=>({get:async()=>({exists:false,data:()=>({})})})}),batch:()=>({set(){},commit:async()=>{commits++;}})})};
Module._load=function(name,parent,isMain){if(name==='firebase-admin'&&parent.filename.endsWith('/lib/handlers/admin-users.js'))return admin;return original.apply(this,arguments);};
process.env.FIREBASE_PROJECT_ID='test-project';process.env.FIREBASE_CLIENT_EMAIL='test@example.iam.gserviceaccount.com';process.env.FIREBASE_PRIVATE_KEY='test-key';
const handler=require('../lib/handlers/admin-users');
function response(){return{headers:{},setHeader(k,v){this.headers[k]=v;},end(v){this.body=JSON.parse(v);return this;}};}
(async()=>{
 let res=response();await handler({method:'GET',headers:{}},res);assert.equal(res.statusCode,401);
 res=response();await handler({method:'GET',headers:{authorization:'Bearer bad'}},res);assert.equal(res.statusCode,401);
 res=response();await handler({method:'GET',headers:{authorization:'Bearer valid'}},res);assert.equal(res.statusCode,200);assert.equal(res.body.total,1);assert.equal(res.body.reconciled,1);assert.equal(res.body.users[0].email,'member@example.com');assert.equal(commits,1);assert.equal(authCalls,2);
 console.log('Admin member endpoint passed: unauthenticated/invalid token rejected; verified allowlisted admin can enumerate and reconcile missing profiles.');
})().catch(e=>{Module._load=original;console.error(e);process.exit(1);}).finally(()=>{Module._load=original;});
